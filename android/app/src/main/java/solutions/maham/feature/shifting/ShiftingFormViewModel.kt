package solutions.maham.feature.shifting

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
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingChanges
import solutions.maham.core.shifting.ShiftingDraft
import solutions.maham.core.shifting.ShiftingPrerequisite
import solutions.maham.core.shifting.ShiftingRules
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The pickers of the shift form. */
enum class ShiftingFormPicker { NAME, SITE }

/** A required choice of the shift form. */
enum class ShiftingFormField { NAME, SITE, FROM_TIME, TO_TIME }

/** The two time fields of the shift form. */
enum class ShiftTimeField { FROM, TO }

/**
 * @property keptName the name of a shift with hours of its own, which an edit keeps as it is.
 * @property missing what has to exist first; null until the sites were read.
 * @property missingFields the choices still empty, once a tap on the unfinished form asked for them.
 */
data class ShiftingFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val sites: List<EmployeeSite> = emptyList(),
    val siteId: String? = null,
    val siteTitle: String? = null,
    val shiftName: ShiftName? = null,
    val keptName: String? = null,
    val fromTime: ShiftTime? = null,
    val toTime: ShiftTime? = null,
    val picker: ShiftingFormPicker? = null,
    val pickingTime: ShiftTimeField? = null,
    val isSaving: Boolean = false,
    val missing: ShiftingPrerequisite? = null,
    val missingFields: Set<ShiftingFormField> = emptySet(),
    val canSave: Boolean = false,
) {
    /** The form is read and idle, so a tap on its unfinished button can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && isLoaded && !isSaving

    /** Only an active site can take a new shift. */
    val activeSites: List<EmployeeSite>
        get() = sites.filter { it.isActiveSite }

    /** A shift may run past midnight, but cannot start and end at the same minute. */
    val hasTimeError: Boolean
        get() = fromTime != null && fromTime == toTime

    val canChooseSite: Boolean
        get() = !isEditing
}

sealed interface ShiftingFormEvent {
    data object Saved : ShiftingFormEvent
}

/**
 * "Add Shifting" and "Edit Shifting" (Flutter `CreateShiftingScreen`): the name of the shift, its
 * site and its hours. A change keeps the site; a shift with hours of its own keeps the name the
 * server gave it, which the server would keep anyway.
 */
@HiltViewModel(assistedFactory = ShiftingFormViewModel.Factory::class)
class ShiftingFormViewModel @AssistedInject constructor(
    @Assisted private val edited: Shifting?,
    private val repository: ShiftingRepository,
    private val employees: EmployeeRepository,
    private val changes: ShiftingChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(edited: Shifting?): ShiftingFormViewModel
    }

    private val isEditing = edited != null

    private val local = MutableStateFlow(
        Local(
            siteId = edited?.siteId,
            shiftName = ShiftName.of(edited?.shiftName),
            fromTime = ShiftTime.parse(edited?.startTime),
            toTime = ShiftTime.parse(edited?.endTime),
        ),
    )

    private val eventChannel = Channel<ShiftingFormEvent>(Channel.BUFFERED)

    val events: Flow<ShiftingFormEvent> = eventChannel.receiveAsFlow()

    private val keptName: String? = edited?.takeUnless { it.hasStandardName }?.shiftName?.trim()?.takeIf { it.isNotEmpty() }

    val state: StateFlow<ShiftingFormUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.canUse) load()
    }

    private fun describe(session: SessionState, local: Local): ShiftingFormUiState {
        val canUse = Access.of(session).allows(if (isEditing) ShiftingRules.UPDATE else ShiftingRules.ADD_FORM)
        val sites = local.sites
        val siteTitle = local.siteId?.let { id ->
            sites.firstOrNull { it.id == id }?.label?.ifEmpty { null } ?: edited?.site?.name?.trim()?.takeIf { it.isNotEmpty() }
        }
        val missing = if (local.isLoaded) {
            ShiftingRules.missingPrerequisite(
                hasActiveSite = sites.any { it.isActiveSite },
                isEditing = isEditing,
                siteIsActive = sites.firstOrNull { it.id == local.siteId }?.isActiveSite == true,
            )
        } else {
            null
        }
        val base = ShiftingFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            sites = sites,
            siteId = local.siteId,
            siteTitle = siteTitle,
            shiftName = local.shiftName,
            keptName = keptName,
            fromTime = local.fromTime,
            toTime = local.toTime,
            picker = local.picker,
            pickingTime = local.pickingTime,
            isSaving = local.isSaving,
            missing = missing,
            missingFields = if (local.showsAllErrors) missingFields(local) else emptySet(),
        )
        val canSave = canUse && local.isLoaded && !local.isSaving && missing == null && draft(local) != null && !base.hasTimeError
        return base.copy(canSave = canSave)
    }

    /** The end is asked for only once the start is chosen, as only then can it be picked. */
    private fun missingFields(local: Local): Set<ShiftingFormField> = buildSet {
        if (keptName == null && local.shiftName == null) add(ShiftingFormField.NAME)
        if (local.siteId.isNullOrEmpty()) add(ShiftingFormField.SITE)
        if (local.fromTime == null) add(ShiftingFormField.FROM_TIME) else if (local.toTime == null) add(ShiftingFormField.TO_TIME)
    }

    private fun draft(local: Local): ShiftingDraft? {
        val siteId = local.siteId?.takeIf { it.isNotEmpty() } ?: return null
        val name = keptName ?: local.shiftName?.stored ?: return null
        val from = local.fromTime ?: return null
        val to = local.toTime ?: return null
        return ShiftingDraft(siteId = siteId, shiftName = name, startTime = from.text, endTime = to.text)
    }

    /** Reads the sites the shift can be for. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val sites = employees.sites()
                local.update { it.copy(loading = false, isLoaded = true, sites = sites) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loading = false, loadError = failure) }
            }
        }
    }

    // Pickers

    fun openPicker(picker: ShiftingFormPicker) {
        val current = state.value
        val allowed = when (picker) {
            ShiftingFormPicker.NAME -> current.keptName == null
            ShiftingFormPicker.SITE -> current.canChooseSite
        }
        if (allowed && !current.isSaving) local.update { it.copy(picker = picker) }
    }

    fun closePicker() = local.update { it.copy(picker = null) }

    fun chooseName(name: ShiftName) {
        if (keptName != null) return
        local.update { it.copy(shiftName = name, picker = null) }
    }

    fun chooseSite(site: EmployeeSite) {
        val id = site.id ?: return
        if (isEditing || !site.isActiveSite) return
        local.update { it.copy(siteId = id, picker = null) }
    }

    /** The end is chosen after the start. */
    fun openTime(field: ShiftTimeField) {
        if (field == ShiftTimeField.TO && local.value.fromTime == null) return
        if (!local.value.isSaving) local.update { it.copy(pickingTime = field) }
    }

    fun closeTime() = local.update { it.copy(pickingTime = null) }

    /** A new start clears the end, which is chosen after it. */
    fun chooseTime(time: ShiftTime) {
        val field = local.value.pickingTime ?: return
        local.update {
            when (field) {
                ShiftTimeField.FROM -> if (time == it.fromTime) it.copy(pickingTime = null) else it.copy(fromTime = time, toTime = null, pickingTime = null)
                ShiftTimeField.TO -> it.copy(toTime = time, pickingTime = null)
            }
        }
    }

    // Saving

    /** A tap on the button of an unfinished form: every empty choice says so, and nothing is sent. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Sends the shift. On success the screen goes back to the list, which loads again. */
    fun save() {
        if (!state.value.canSave) return
        val draft = draft(local.value) ?: return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val id = edited?.id
                if (id != null) {
                    repository.update(id, draft)
                    messenger.showSuccess(uiText(R.string.shifting_update_successfully))
                } else {
                    repository.create(draft)
                    messenger.showSuccess(uiText(R.string.shifting_created_successfully))
                }
                changes.markChanged()
                eventChannel.send(ShiftingFormEvent.Saved)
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
        val siteId: String? = null,
        val shiftName: ShiftName? = null,
        val fromTime: ShiftTime? = null,
        val toTime: ShiftTime? = null,
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val sites: List<EmployeeSite> = emptyList(),
        val picker: ShiftingFormPicker? = null,
        val pickingTime: ShiftTimeField? = null,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )
}
