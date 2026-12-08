package solutions.maham.feature.sites

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.homeCountry
import solutions.maham.core.profile.named
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.SiteRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteFormField
import solutions.maham.core.site.SiteFormValues
import solutions.maham.core.site.SitePlace
import solutions.maham.core.site.SiteRules
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.AddressPickers
import solutions.maham.feature.employees.PlaceLevel

/** A list the site form chooses from, open in a sheet. */
sealed interface SiteFormSheet {
    data object MobileCountry : SiteFormSheet

    data class Place(val level: PlaceLevel) : SiteFormSheet
}

sealed interface SiteFormEvent {
    /** The site was saved; the form closes. */
    data object Saved : SiteFormEvent

    /** The location picker, opened on the point the form holds. */
    data class PickLocation(val place: SitePlace?) : SiteFormEvent
}

/**
 * @property values what the form holds, the typed fields included.
 * @property errors the messages under the fields the user has changed, or under every field
 *   once a tap on the unfinished form asked for them.
 * @property missingPlace the address's first empty level, and [locationMissing] the map point,
 *   once that tap asked for them.
 */
data class SiteFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val isRefreshing: Boolean = false,
    val values: SiteFormValues = SiteFormValues(),
    val errors: Map<SiteFormField, EmployeeFieldError> = emptyMap(),
    val missingPlace: EmployeeChoice? = null,
    val locationMissing: Boolean = false,
    val countries: List<Nationality> = emptyList(),
    val isSaving: Boolean = false,
    val sheet: SiteFormSheet? = null,
    val canSave: Boolean = false,
) {
    /** The form is read and idle, so a tap on its unfinished button can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && isLoaded && !isSaving
}

/**
 * "Add Site" and "Edit Site" (Flutter `AddSiteView`): the site's name and contact, its sign-in
 * password for a new site, its address, its point on the map and the radius guards check in
 * within. A change reads the site again with `GET /site/get-site`. Field rules are the server's;
 * a field shows its message once the user changed it. Until every rule passes, a tap on "Create"
 * or "Update" shows every field's message instead of sending.
 */
@HiltViewModel(assistedFactory = SiteFormViewModel.Factory::class)
class SiteFormViewModel @AssistedInject constructor(
    @Assisted private val siteId: String?,
    private val repository: SiteRepository,
    private val employees: EmployeeRepository,
    private val profiles: ProfileRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(siteId: String?): SiteFormViewModel
    }

    private val isEditing = siteId != null

    /** The typed fields; the password is asked of a new site only. */
    private val inputs: Map<SiteFormField, TextFieldState> = SiteFormField.entries.associateWith { TextFieldState() }

    fun input(field: SiteFormField): TextFieldState = inputs.getValue(field)

    /** What each field was filled with from the site; a field differing from it was changed by the user. */
    private val filledWith = mutableMapOf<SiteFormField, String>()

    private val texts = snapshotFlow { inputs.mapValues { it.value.text.toString() } }

    private val local = MutableStateFlow(Local())
    private val eventChannel = Channel<SiteFormEvent>(Channel.BUFFERED)
    val events: Flow<SiteFormEvent> = eventChannel.receiveAsFlow()

    // The form has one address; the pickers' present address stays empty.
    private val places = AddressPickers(
        scope = viewModelScope,
        repository = employees,
        messenger = messenger,
        read = { kind -> if (kind == EmployeeAddressKind.PERMANENT) local.value.choices.address else EmployeeAddress() },
        write = { kind, block -> if (kind == EmployeeAddressKind.PERMANENT) choose { it.copy(address = block) } },
        isPresentLocked = { false },
    )

    val state: StateFlow<SiteFormUiState> = combine(sessionManager.state, local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, emptyMap()))

    init {
        viewModelScope.launch {
            texts.collect { current ->
                val changed = current.filter { (field, text) -> text != filledWith[field].orEmpty() }.keys
                if (!local.value.touched.containsAll(changed)) local.update { it.copy(touched = it.touched + changed) }
            }
        }
        if (state.value.canUse) load()
    }

    private fun describe(session: SessionState, local: Local, texts: Map<SiteFormField, String>): SiteFormUiState {
        val values = local.choices.withTexts(texts)
        val canUse = Access.of(session).allows(if (isEditing) SiteRules.UPDATE else SiteRules.ADD_FORM)
        return SiteFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            isRefreshing = local.isRefreshing,
            values = values,
            errors = (if (local.showsAllErrors) SiteFormField.entries else local.touched)
                .mapNotNull { field -> values.failure(field, isEditing)?.let { field to it } }.toMap(),
            missingPlace = if (local.showsAllErrors) missingPlace(values.address) else null,
            locationMissing = local.showsAllErrors && values.place == null,
            countries = local.countries,
            isSaving = local.isSaving,
            sheet = local.sheet,
            canSave = canUse && local.isLoaded && !local.isSaving && values.isValid(isEditing),
        )
    }

    /** A country known by its name only is not one the server can take: it is asked for again. */
    private fun missingPlace(address: EmployeeAddress): EmployeeChoice? =
        address.missingPlace ?: EmployeeChoice.COUNTRY.takeIf { address.countryId == null }

    // Loading

    /** The first load, and the retry of a change whose site could not be read. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            readCountries()
            if (siteId != null) {
                try {
                    fill(repository.site(siteId))
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (failure: Exception) {
                    local.update { it.copy(loading = false, loadError = failure) }
                    return@launch
                }
            }
            local.update { it.copy(loading = false, isLoaded = true) }
            places.resolveStored(local.value.countries)
            if (siteId == null) prefillCountry()
        }
    }

    // A new site is most often in Kuwait; the country stays changeable. The radius stays empty.
    private fun prefillCountry() {
        if (local.value.choices.address.countryId != null) return
        local.value.countries.homeCountry()?.let { places.chooseCountry(EmployeeAddressKind.PERMANENT, it) }
    }

    /** Pull to refresh: the countries are read again. */
    fun refresh() {
        if (!local.value.isLoaded || local.value.isRefreshing) return
        local.update { it.copy(isRefreshing = true) }
        viewModelScope.launch {
            try {
                readCountries()
            } finally {
                local.update { it.copy(isRefreshing = false) }
            }
        }
    }

    /** Without the countries the picker is empty; a pull reads them again. */
    private suspend fun readCountries() {
        try {
            val countries = profiles.nationalities()
            local.update { it.copy(countries = countries) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    private fun fill(site: Site) {
        val values = SiteFormValues.of(site)
        val typed = mapOf(
            SiteFormField.NAME to values.name,
            SiteFormField.EMAIL to values.email,
            SiteFormField.MOBILE to values.mobile.number,
            SiteFormField.ADDRESS to values.address.line,
            SiteFormField.RADIUS to values.radius,
        )
        typed.forEach { (field, text) ->
            filledWith[field] = text
            input(field).setTextAndPlaceCursorAtEnd(text)
        }
        local.update { it.copy(choices = values) }
    }

    // Choices

    fun openSheet(sheet: SiteFormSheet) {
        if (local.value.isSaving) return
        local.update { it.copy(sheet = sheet) }
    }

    fun dismissSheet() = local.update { it.copy(sheet = null) }

    fun chooseMobileCountry(country: Country) {
        local.update { current ->
            val touched = if (input(SiteFormField.MOBILE).text.isNotEmpty()) current.touched + SiteFormField.MOBILE else current.touched
            current.copy(choices = current.choices.copy(mobile = current.choices.mobile.copy(country = country)), touched = touched, sheet = null)
        }
    }

    fun chooseCountry(country: Nationality) {
        dismissSheet()
        places.chooseCountry(EmployeeAddressKind.PERMANENT, country)
    }

    fun chooseState(id: String) {
        dismissSheet()
        places.chooseState(EmployeeAddressKind.PERMANENT, id)
    }

    fun chooseCity(id: String) {
        dismissSheet()
        places.chooseCity(EmployeeAddressKind.PERMANENT, id)
    }

    /** "Please select country first" and "Please select state first", for a field that cannot open yet. */
    fun explainPlace(level: PlaceLevel) = places.explain(level)

    /** Opens the location picker on the point the form holds. */
    fun pickLocation() {
        if (local.value.isSaving || !local.value.isLoaded) return
        eventChannel.trySend(SiteFormEvent.PickLocation(local.value.choices.place))
    }

    /**
     * The point and address the location picker handed back. They fill what is still empty: the
     * address line with the point's address, and the country with the point's country.
     */
    fun setPlace(place: SitePlace) {
        choose { it.copy(place = place) }
        val line = input(SiteFormField.ADDRESS)
        place.addressLine?.let { address -> if (line.text.isBlank()) line.setTextAndPlaceCursorAtEnd(address) }
        if (local.value.choices.address.countryId == null) {
            local.value.countries.named(place.country)?.let { places.chooseCountry(EmployeeAddressKind.PERMANENT, it) }
        }
    }

    private fun choose(change: (SiteFormValues) -> SiteFormValues) = local.update { it.copy(choices = change(it.choices)) }

    // Saving

    /** A tap on the button of an unfinished form: every field and picker that keeps it from being saved says so. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    fun save() {
        val snapshot = state.value
        if (!snapshot.canSave) return
        val draft = snapshot.values.draft(isEditing)
        local.update { it.copy(isSaving = true, sheet = null) }
        viewModelScope.launch {
            try {
                if (siteId != null) {
                    repository.update(siteId, draft)
                    messenger.showSuccess(uiText(R.string.site_edited_successfully))
                } else {
                    repository.create(draft)
                    messenger.showSuccess(uiText(R.string.site_created_successfully))
                }
                changes.markChanged()
                eventChannel.trySend(SiteFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private fun SiteFormValues.withTexts(texts: Map<SiteFormField, String>): SiteFormValues {
        fun text(field: SiteFormField) = texts[field].orEmpty()
        return copy(
            name = text(SiteFormField.NAME),
            email = text(SiteFormField.EMAIL),
            mobile = mobile.copy(number = text(SiteFormField.MOBILE)),
            password = text(SiteFormField.PASSWORD),
            address = address.copy(line = text(SiteFormField.ADDRESS)),
            radius = text(SiteFormField.RADIUS),
        )
    }

    /** @property choices what is chosen rather than typed; its typed members are read from the fields. */
    private data class Local(
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val isRefreshing: Boolean = false,
        val choices: SiteFormValues = SiteFormValues(),
        val touched: Set<SiteFormField> = emptySet(),
        val showsAllErrors: Boolean = false,
        val countries: List<Nationality> = emptyList(),
        val isSaving: Boolean = false,
        val sheet: SiteFormSheet? = null,
    )
}
