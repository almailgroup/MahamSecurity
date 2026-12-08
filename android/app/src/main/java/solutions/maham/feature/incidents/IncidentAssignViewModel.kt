package solutions.maham.feature.incidents

import androidx.compose.foundation.text.input.TextFieldState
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
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.incident.IncidentAssignTarget
import solutions.maham.core.incident.IncidentAssignmentDraft
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.SiteOption
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** Which pick list of the assign form is open. */
enum class IncidentAssignPicker { TARGET, ROLE, SITE }

/**
 * @property missing the report is no longer known, for example after the app was restored.
 * @property showsAllErrors "Assign" was tapped before the form was finished: every missing
 *   choice says so.
 */
data class IncidentAssignUiState(
    val draft: IncidentAssignmentDraft,
    val missing: Boolean = false,
    val picker: IncidentAssignPicker? = null,
    val isSaving: Boolean = false,
    val showsAllErrors: Boolean = false,
) {
    val canSubmit: Boolean
        get() = draft.canSubmit && !isSaving

    /** The options of the chosen kind of assignee are still being read; the button waits. */
    val isLoadingOptions: Boolean
        get() = when (draft.target) {
            IncidentAssignTarget.SITE_MANAGEMENT -> draft.sitesLoading
            IncidentAssignTarget.ROLE -> draft.rolesLoading || draft.membersLoading
        }

    val siteMissing: Boolean
        get() = showsAllErrors && draft.target == IncidentAssignTarget.SITE_MANAGEMENT && !draft.hasKnownSite && draft.siteId.isEmpty()

    val roleMissing: Boolean
        get() = showsAllErrors && draft.target == IncidentAssignTarget.ROLE && draft.role == null

    /** A role is chosen, but none of its members. */
    val membersMissing: Boolean
        get() = showsAllErrors && draft.target == IncidentAssignTarget.ROLE && draft.role != null && draft.memberIds.isEmpty()
}

sealed interface IncidentAssignEvent {
    data object Done : IncidentAssignEvent
}

/** "Assign Incident Report": to members of a company role, or to the report's Site Management. */
@HiltViewModel(assistedFactory = IncidentAssignViewModel.Factory::class)
class IncidentAssignViewModel @AssistedInject constructor(
    @Assisted reportId: String,
    private val repository: IncidentReportRepository,
    private val records: IncidentReportRecords,
    private val pendingCounts: PendingCounts,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(reportId: String): IncidentAssignViewModel
    }

    private val report: IncidentReport? = records.report(reportId)

    /** The note of the assignment. */
    val notes = TextFieldState()

    private val form = MutableStateFlow(
        Local(draft = report?.let(IncidentAssignmentDraft::of) ?: IncidentAssignmentDraft(reportId, "", "", IncidentAssignTarget.ROLE)),
    )

    private val eventChannel = Channel<IncidentAssignEvent>(Channel.BUFFERED)

    val events: Flow<IncidentAssignEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<IncidentAssignUiState> = form.map(::describe).stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value))

    init {
        if (report != null) {
            loadRoles()
            if (form.value.draft.target == IncidentAssignTarget.SITE_MANAGEMENT) loadSites()
        }
    }

    private fun describe(local: Local) = IncidentAssignUiState(
        draft = local.draft,
        missing = report == null,
        picker = local.picker,
        isSaving = local.isSaving,
        showsAllErrors = local.showsAllErrors,
    )

    private fun edit(change: (IncidentAssignmentDraft) -> IncidentAssignmentDraft) = form.update { it.copy(draft = change(it.draft)) }

    private fun loadRoles() {
        val draft = form.value.draft
        if (draft.roles.isNotEmpty() || draft.rolesLoading) return
        edit { it.copy(rolesLoading = true) }
        viewModelScope.launch {
            val roles = attempt { repository.roles() }.orEmpty()
            edit { it.copy(roles = roles, rolesLoading = false) }
        }
    }

    private fun loadSites() {
        val draft = form.value.draft
        if (draft.hasKnownSite || draft.sites.isNotEmpty() || draft.sitesLoading) return
        edit { it.copy(sitesLoading = true) }
        viewModelScope.launch {
            val sites = attempt { repository.activeSites() }.orEmpty()
            edit { it.copy(sites = sites, sitesLoading = false) }
        }
    }

    private suspend fun <T> attempt(call: suspend () -> T): T? = try {
        call()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        null
    }

    fun openPicker(picker: IncidentAssignPicker) {
        val draft = form.value.draft
        if (picker == IncidentAssignPicker.ROLE && draft.rolesLoading) return
        form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    fun chooseTarget(target: IncidentAssignTarget) {
        closePicker()
        edit { it.withTarget(target) }
        if (target == IncidentAssignTarget.SITE_MANAGEMENT) loadSites() else loadRoles()
    }

    fun chooseRole(role: AssignableRole) {
        closePicker()
        edit { it.withRole(role) }
        val roleId = role.id.orEmpty()
        viewModelScope.launch {
            val members = attempt { repository.members(roleId) }.orEmpty()
            edit { draft -> if (draft.role?.id == role.id) draft.copy(members = members, membersLoading = false) else draft }
        }
    }

    fun toggleMember(memberId: String) = edit { it.toggleMember(memberId) }

    fun chooseSite(site: SiteOption) {
        closePicker()
        edit { it.copy(siteId = site.id.orEmpty()) }
    }

    /** A tap on "Assign" before the form is finished: every missing choice says so. */
    fun showAllErrors() = form.update { it.copy(showsAllErrors = true) }

    fun submit() {
        if (!state.value.canSubmit) return
        val body = form.value.draft.copy(notes = notes.text.toString()).request() ?: return
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.assign(body)
                records.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(uiText(R.string.assign_incident_report_success))
                eventChannel.trySend(IncidentAssignEvent.Done)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val draft: IncidentAssignmentDraft,
        val picker: IncidentAssignPicker? = null,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )
}
