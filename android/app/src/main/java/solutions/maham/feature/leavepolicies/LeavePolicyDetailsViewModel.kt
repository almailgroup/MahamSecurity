package solutions.maham.feature.leavepolicies

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import solutions.maham.R
import solutions.maham.core.leavepolicy.CompanyLeavePolicy
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyChanges
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.core.leavepolicy.LeaveTypeFilter
import solutions.maham.core.leavepolicy.LeaveTypePayFilter
import solutions.maham.core.leavepolicy.LeaveTypeStatusFilter
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.repository.CompanyLeavePolicyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * "Leave Policy Details" of one policy. The server has no call for a single policy, so the
 * route carries what the list read.
 *
 * @property yearType the leave year's number; null when the server sent one the app does not know.
 * @property startDay the financial year's first day, as `2026-04-01`.
 */
@Serializable
data class LeavePolicyDetailsRoute(
    val policyId: String,
    val name: String,
    val yearType: Int? = null,
    val audience: Int = LeavePolicyAudience.EMPLOYEE.code,
    val startDay: String? = null,
    val totalDays: Int = 0,
) {
    companion object {
        fun of(policy: CompanyLeavePolicy) = LeavePolicyDetailsRoute(
            policyId = policy.id.orEmpty(),
            name = policy.policyName.orEmpty(),
            yearType = policy.yearType?.code,
            audience = policy.audience.code,
            startDay = policy.startDay?.toString(),
            totalDays = policy.totalDays,
        )
    }
}

/** The policy's facts at the top of its details. */
data class LeavePolicyFacts(
    val name: String,
    val audience: LeavePolicyAudience,
    val yearType: LeaveYearType?,
    val startDay: LocalDate?,
    val totalDays: Int,
)

/**
 * @property types every type of the policy; [visibleTypes] those the search and filters let through.
 * @property filterDraft the filter sheet's choices while it is open.
 * @property switching the types whose status is being changed.
 */
data class LeavePolicyDetailsUiState(
    val canView: Boolean = false,
    val canManage: Boolean = false,
    val facts: LeavePolicyFacts,
    val isLoading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val types: List<CompanyLeaveType> = emptyList(),
    val visibleTypes: List<CompanyLeaveType> = emptyList(),
    val filter: LeaveTypeFilter = LeaveTypeFilter(),
    val filterDraft: LeaveTypeFilter? = null,
    val switching: Set<String> = emptySet(),
    val editor: LeaveTypeEditor? = null,
    val isSaving: Boolean = false,
)

/**
 * "Leave Policy Details" (Flutter `LeavePolicyDetailsView`): the policy's details and its leave
 * types, searched and filtered on the phone. Those who may change policies add types, change
 * them and turn them on or off; a policy's own details never change.
 */
@HiltViewModel(assistedFactory = LeavePolicyDetailsViewModel.Factory::class)
class LeavePolicyDetailsViewModel @AssistedInject constructor(
    @Assisted private val route: LeavePolicyDetailsRoute,
    private val repository: CompanyLeavePolicyRepository,
    private val changes: LeavePolicyChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: LeavePolicyDetailsRoute): LeavePolicyDetailsViewModel
    }

    val search = TextFieldState()

    private val facts = LeavePolicyFacts(
        name = route.name,
        audience = LeavePolicyAudience.of(route.audience),
        yearType = LeaveYearType.of(route.yearType),
        startDay = route.startDay?.let { runCatching { LocalDate.parse(it) }.getOrNull() },
        totalDays = route.totalDays,
    )

    private val local = MutableStateFlow(Local())

    private val searchText = snapshotFlow { search.text.toString() }

    val state: StateFlow<LeavePolicyDetailsUiState> = combine(sessionManager.state, local, searchText, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, ""))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local, search: String): LeavePolicyDetailsUiState {
        val access = Access.of(session)
        return LeavePolicyDetailsUiState(
            canView = access.allows(LeavePolicyRules.VIEW),
            canManage = access.allows(LeavePolicyRules.MANAGE),
            facts = facts,
            isLoading = local.isLoading,
            loadError = local.loadError,
            isLoaded = local.types != null,
            types = local.types.orEmpty(),
            visibleTypes = local.filter.apply(local.types.orEmpty(), search),
            filter = local.filter,
            filterDraft = local.filterDraft,
            switching = local.switching,
            editor = local.editor,
            isSaving = local.isSaving,
        )
    }

    /** Reads the policy's types; also the retry after a failure. */
    fun load() {
        if (!state.value.canView || local.value.isLoading || route.policyId.isEmpty()) return
        local.update { it.copy(isLoading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val types = repository.leaveTypes(route.policyId)
                local.update { it.copy(isLoading = false, types = types) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, loadError = failure) }
            }
        }
    }

    // Filter

    fun openFilter() = local.update { it.copy(filterDraft = it.filter) }

    fun dismissFilter() = local.update { it.copy(filterDraft = null) }

    fun chooseStatus(status: LeaveTypeStatusFilter) = local.update { it.copy(filterDraft = it.filterDraft?.copy(status = status)) }

    fun choosePay(pay: LeaveTypePayFilter) = local.update { it.copy(filterDraft = it.filterDraft?.copy(pay = pay)) }

    fun applyFilter() = local.update { it.copy(filter = it.filterDraft ?: it.filter, filterDraft = null) }

    fun clearFilter() = local.update { it.copy(filter = LeaveTypeFilter(), filterDraft = null) }

    /** "Clear" on types that nothing matches: the filter and the search come out. */
    fun clearFilterAndSearch() {
        clearFilter()
        search.clearText()
    }

    // Changing types

    /** Turns a type on or off; the card changes once the server agrees. */
    fun toggleStatus(type: CompanyLeaveType) {
        val id = type.id
        if (!state.value.canManage || id in local.value.switching || local.value.types.orEmpty().none { it.id == id }) return
        local.update { it.copy(switching = it.switching + id) }
        viewModelScope.launch {
            try {
                repository.toggleLeaveTypeStatus(id)
                local.update { now ->
                    now.copy(types = now.types?.map { if (it.id == id) it.copy(isActive = !it.isActive) else it })
                }
                changes.markChanged()
                messenger.showSuccess(uiText(R.string.leave_type_status_updated))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(switching = it.switching - id) }
            }
        }
    }

    fun openAdd() {
        if (state.value.canManage) local.update { it.copy(editor = LeaveTypeEditor()) }
    }

    fun openEdit(type: CompanyLeaveType) {
        if (state.value.canManage) local.update { it.copy(editor = LeaveTypeEditor(type)) }
    }

    fun dismissEditor() {
        if (!local.value.isSaving) local.update { it.copy(editor = null) }
    }

    /**
     * Saves the type the editor finished, then reads the types again. An edit that changed
     * nothing sends nothing, though the screen still says the type was saved, as the Flutter
     * screen does.
     */
    fun submitType() {
        val now = local.value
        val editor = now.editor ?: return
        if (!state.value.canManage || now.isSaving) return
        val type = editor.submit() ?: return
        val original = editor.original
        if (original != null && original.hasSameDetails(type)) {
            local.update { it.copy(editor = null) }
            messenger.showSuccess(uiText(R.string.leave_type_status_updated))
            return
        }
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                if (original == null) {
                    repository.addLeaveType(type.draft(), route.policyId)
                } else {
                    repository.updateLeaveType(type.draft(storedId = original.id), original.id)
                }
                changes.markChanged()
                local.update { it.copy(editor = null) }
                messenger.showSuccess(uiText(R.string.leave_type_status_updated))
                reload()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    /** Reads the types again after a save, keeping the ones shown if that fails. */
    private suspend fun reload() {
        try {
            val types = repository.leaveTypes(route.policyId)
            local.update { it.copy(types = types) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    private data class Local(
        val isLoading: Boolean = false,
        val loadError: Throwable? = null,
        val types: List<CompanyLeaveType>? = null,
        val filter: LeaveTypeFilter = LeaveTypeFilter(),
        val filterDraft: LeaveTypeFilter? = null,
        val switching: Set<String> = emptySet(),
        val editor: LeaveTypeEditor? = null,
        val isSaving: Boolean = false,
    )
}
