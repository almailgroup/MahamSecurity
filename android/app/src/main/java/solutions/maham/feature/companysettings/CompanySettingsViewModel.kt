package solutions.maham.feature.companysettings

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import javax.inject.Inject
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
import solutions.maham.core.companysettings.CompanySettings
import solutions.maham.core.companysettings.CompanySettingsDraft
import solutions.maham.core.companysettings.CompanySettingsRules
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.profile.Nationality
import solutions.maham.core.repository.CompanySettingsRepository
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.task.LocalFile
import solutions.maham.core.validation.RequiredTextError
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.AddressPickers
import solutions.maham.feature.employees.PlaceLevel

/** The typed fields of "Company Settings". */
enum class CompanyField { NAME, ADDRESS, ZIP_CODE, TIMEZONE }

/** A refused field: the company name has its own rule, the others the default `ExtraInput.dirty` one. */
sealed interface CompanyFieldError {
    data class Name(val error: RequiredTextError) : CompanyFieldError

    data class Text(val error: PolicyTextError) : CompanyFieldError
}

sealed interface CompanySettingsEvent {
    data object Saved : CompanySettingsEvent
}

/**
 * @property timezone the company's zone, shown and sent back as it was read.
 * @property storedLogo the address of the stored logo, until it is taken off; [newLogo] a logo picked now.
 * @property place the country, state or city list that is open.
 * @property missingPlace the country, state or city still to pick, once a tap on the unfinished
 *   form asked for it.
 */
data class CompanySettingsUiState(
    val canView: Boolean = false,
    val canUpdate: Boolean = false,
    val isLoading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val address: EmployeeAddress = EmployeeAddress(),
    val countries: List<Nationality> = emptyList(),
    val timezone: String = "",
    val storedLogo: String? = null,
    val newLogo: LocalFile? = null,
    val errors: Map<CompanyField, CompanyFieldError> = emptyMap(),
    val missingPlace: EmployeeChoice? = null,
    val place: PlaceLevel? = null,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
) {
    val hasLogo: Boolean
        get() = storedLogo != null || newLogo != null
}

/**
 * "Company Settings" (Flutter `CompanySettingsView` and `CompanySettingsCubit`): the company's
 * name, address, zip code, time zone and logo. The country, state and city come from the
 * server's lists; the time zone is shown, not chosen. Without the update key the form is read
 * only. The stored logo is kept unless the user removes or replaces it.
 */
@HiltViewModel
class CompanySettingsViewModel @Inject constructor(
    private val repository: CompanySettingsRepository,
    private val places: EmployeeRepository,
    private val profiles: ProfileRepository,
    private val uploads: UploadRepository,
    private val mediaUrls: MediaUrls,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val name = TextFieldState()
    val addressLine = TextFieldState()
    val zipCode = TextFieldState()

    private val inputs = mapOf(CompanyField.NAME to name, CompanyField.ADDRESS to addressLine, CompanyField.ZIP_CODE to zipCode)

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<CompanySettingsEvent>(Channel.BUFFERED)

    val events: Flow<CompanySettingsEvent> = eventChannel.receiveAsFlow()

    private val texts = snapshotFlow { inputs.mapValues { it.value.text.toString() } }

    private val pickers = AddressPickers(
        scope = viewModelScope,
        repository = places,
        messenger = messenger,
        // The company has one address, so only the permanent block is read and written.
        read = { kind -> if (kind == EmployeeAddressKind.PERMANENT) local.value.address else EmployeeAddress() },
        write = { kind, address -> if (kind == EmployeeAddressKind.PERMANENT) local.update { it.copy(address = address) } },
        isPresentLocked = { false },
    )

    val state: StateFlow<CompanySettingsUiState> = combine(sessionManager.state, local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, emptyMap()))

    init {
        viewModelScope.launch {
            texts.collect { now ->
                val typed = now.filter { (field, text) -> local.value.isLoaded && text != local.value.populated[field] }.keys
                if (typed.isNotEmpty()) local.update { it.copy(touched = it.touched + typed) }
            }
        }
        load()
    }

    private fun describe(session: SessionState, local: Local, texts: Map<CompanyField, String>): CompanySettingsUiState {
        val access = Access.of(session)
        val canUpdate = access.allows(CompanySettingsRules.COMPANY_UPDATE)
        val failures = CompanyField.entries.mapNotNull { field -> failure(field, texts, local)?.let { field to it } }.toMap()
        return CompanySettingsUiState(
            canView = access.allows(CompanySettingsRules.COMPANY_VIEW),
            canUpdate = canUpdate,
            isLoading = local.isLoading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            address = local.address,
            countries = local.countries,
            timezone = local.timezone,
            storedLogo = local.storedLogo?.let(mediaUrls::fileUrl),
            newLogo = local.newLogo,
            // The Flutter form ignores input without the update key, so it never shows a message then.
            errors = when {
                !canUpdate -> emptyMap()
                local.showsAllErrors -> failures
                else -> failures.filterKeys { it in local.touched }
            },
            missingPlace = local.address.missingPlace?.takeIf { canUpdate && local.showsAllErrors },
            place = local.place,
            isSaving = local.isSaving,
            canSave = canUpdate && local.isLoaded && !local.isSaving && local.address.isComplete && failures.isEmpty(),
        )
    }

    private fun failure(field: CompanyField, texts: Map<CompanyField, String>, local: Local): CompanyFieldError? = when (field) {
        CompanyField.NAME -> Validators.requiredText(texts[field].orEmpty())?.let(CompanyFieldError::Name)
        CompanyField.TIMEZONE -> FIELD_RULE.check(local.timezone)?.let(CompanyFieldError::Text)
        else -> FIELD_RULE.check(texts[field].orEmpty())?.let(CompanyFieldError::Text)
    }

    /** Reads the settings, then the countries and the states and cities of the stored address; also the retry after a failure. */
    fun load() {
        if (!state.value.canView || local.value.isLoading) return
        local.update { it.copy(isLoading = true, loadError = null) }
        viewModelScope.launch {
            val loaded = try {
                repository.companySettings()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, loadError = failure) }
                return@launch
            }
            populate(loaded)
            try {
                val countries = profiles.nationalities()
                local.update { it.copy(countries = countries) }
                pickers.resolveStored(countries)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            }
        }
    }

    private fun populate(loaded: CompanySettings) {
        val stored = loaded.address
        val values = mapOf(
            CompanyField.NAME to loaded.companyName.orEmpty(),
            CompanyField.ADDRESS to stored?.fullAddress.orEmpty(),
            CompanyField.ZIP_CODE to stored?.zipCode.orEmpty(),
        )
        values.forEach { (field, text) -> inputs.getValue(field).setTextAndPlaceCursorAtEnd(text) }
        local.update {
            it.copy(
                isLoading = false,
                isLoaded = true,
                populated = values,
                address = EmployeeAddress(
                    line = stored?.fullAddress.orEmpty(),
                    countryId = loaded.countryId,
                    countryName = stored?.country.orEmpty(),
                    stateId = loaded.stateId,
                    stateName = stored?.state.orEmpty(),
                    cityId = loaded.cityId,
                    cityName = stored?.city.orEmpty(),
                ),
                timezone = loaded.attendanceTimezone.orEmpty(),
                storedLogo = loaded.logo?.trim()?.takeIf { logo -> logo.isNotEmpty() },
                newLogo = null,
                // A saved record shows its messages at once, as the Flutter form fills it as typed values.
                touched = if (loaded.isRecord) CompanyField.entries.toSet() else emptySet(),
            )
        }
    }

    // Country, state and city

    fun openPlace(level: PlaceLevel) {
        if (state.value.canUpdate) local.update { it.copy(place = level) }
    }

    fun dismissPlace() = local.update { it.copy(place = null) }

    fun explainPlace(level: PlaceLevel) = pickers.explain(level)

    fun chooseCountry(country: Nationality) {
        if (!state.value.canUpdate) return
        local.update { it.copy(place = null) }
        pickers.chooseCountry(EmployeeAddressKind.PERMANENT, country)
    }

    fun chooseState(id: String) {
        if (!state.value.canUpdate) return
        local.update { it.copy(place = null) }
        pickers.chooseState(EmployeeAddressKind.PERMANENT, id)
    }

    fun chooseCity(id: String) {
        if (!state.value.canUpdate) return
        local.update { it.copy(place = null) }
        pickers.chooseCity(EmployeeAddressKind.PERMANENT, id)
    }

    // Logo

    fun onLogoPicked(picked: List<LocalFile>) {
        if (!state.value.canUpdate || state.value.hasLogo) return
        val result = CompanySettingsRules.LOGO_FILE_RULES.check(picked, 0)
        reportPick(messenger, result, CompanySettingsRules.LOGO_FILE_RULES)
        result.accepted.firstOrNull()?.let { logo -> local.update { it.copy(newLogo = logo) } }
    }

    fun removeStoredLogo() {
        if (state.value.canUpdate) local.update { it.copy(storedLogo = null) }
    }

    fun removeNewLogo() {
        if (state.value.canUpdate) local.update { it.copy(newLogo = null) }
    }

    fun fileUnavailable() = messenger.reportFileUnavailable()

    // Saving

    /** A tap on "Update" while the form is unfinished: every refused field and the missing place say so. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Stores a new logo, then saves. A state or city the lists do not have is left out. */
    fun save() {
        val now = state.value
        if (!now.canSave) return
        val current = local.value
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val logo = current.newLogo?.let { file ->
                    uploads.uploadFile(File(file.path), file.mimeType, CompanySettingsRules.LOGO_FOLDER)
                } ?: current.storedLogo.orEmpty()
                val address = current.address
                repository.saveCompanySettings(
                    CompanySettingsDraft(
                        companyName = name.text.toString().trim(),
                        address = addressLine.text.toString().trim(),
                        country = address.countryName,
                        countryId = address.countryId.orEmpty(),
                        state = address.stateName.ifEmpty { null },
                        stateId = address.resolvedStateId,
                        city = address.cityName.ifEmpty { null },
                        cityId = address.resolvedCityId,
                        zipCode = zipCode.text.toString().trim(),
                        attendanceTimezone = current.timezone,
                        logo = logo,
                    ),
                )
                messenger.showSuccess(uiText(R.string.company_settings_updated_successfully))
                eventChannel.trySend(CompanySettingsEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val isLoading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val populated: Map<CompanyField, String> = emptyMap(),
        val address: EmployeeAddress = EmployeeAddress(),
        val countries: List<Nationality> = emptyList(),
        val timezone: String = "",
        val storedLogo: String? = null,
        val newLogo: LocalFile? = null,
        val touched: Set<CompanyField> = emptySet(),
        val showsAllErrors: Boolean = false,
        val place: PlaceLevel? = null,
        val isSaving: Boolean = false,
    )

    private companion object {
        /** `ExtraInput.dirty` with its defaults. */
        val FIELD_RULE = PolicyTextRule(minLength = 2, maxLength = 500, needsLetter = false)
    }
}
