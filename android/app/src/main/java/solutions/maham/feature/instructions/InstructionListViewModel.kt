package solutions.maham.feature.instructions

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionAction
import solutions.maham.core.instruction.InstructionChanges
import solutions.maham.core.instruction.InstructionQuery
import solutions.maham.core.instruction.InstructionRules
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.InstructionRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * The open filter sheet: the site, with the sites to choose from.
 *
 * @property loading the sites are being read; they are read once, when the sheet first opens.
 */
data class InstructionFilterSheet(
    val siteId: String?,
    val canClear: Boolean,
    val sites: List<EmployeeSite> = emptyList(),
    val loading: Boolean = false,
    val choosingSite: Boolean = false,
) {
    val siteLabel: String?
        get() = siteId?.let { id -> sites.firstOrNull { it.id == id }?.label?.ifEmpty { null } }
}

sealed interface InstructionListEvent {
    /** The form, for a new instruction or for [instruction]. */
    data class OpenForm(val instruction: Instruction?) : InstructionListEvent
}

/**
 * @property access what the role may do; the buttons of a card follow from it and the instruction.
 * @property showsFilter only the company's own accounts choose a site; a site supervisor's list is always their sites'.
 * @property deleting the instruction the delete question is about.
 */
data class InstructionListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val showsFilter: Boolean = false,
    val access: Access = Access(null, emptySet()),
    val list: PagedList<Instruction> = PagedList(),
    val siteId: String? = null,
    val filterSheet: InstructionFilterSheet? = null,
    val deleting: Instruction? = null,
    val busyInstructionId: String? = null,
) {
    val isFilterApplied: Boolean
        get() = siteId != null

    fun actions(instruction: Instruction): List<InstructionAction> = InstructionRules.actions(access, instruction)
}

/**
 * "Instruction" (Flutter `CompanyInstructionView`): the standing instructions of the company's
 * sites, searched and filtered by site. The bottom bar's "Instruction" tab of the company's
 * accounts; a site supervisor reads their sites' from the profile menu.
 */
@HiltViewModel
class InstructionListViewModel @Inject constructor(
    private val repository: InstructionRepository,
    private val employees: EmployeeRepository,
    private val changes: InstructionChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    // The site chosen last in this session; "" for every site.
    private val remembered = sessionManager.filterMemory.forList(InstructionListViewModel::class, "")

    private val local = MutableStateFlow(Local(siteId = remembered.initial.ifEmpty { null }))

    private val eventChannel = Channel<InstructionListEvent>(Channel.BUFFERED)

    val events: Flow<InstructionListEvent> = eventChannel.receiveAsFlow()

    private var sites: List<EmployeeSite>? = null

    private val pager = Pager { page, pageSize ->
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        val siteId = if (showsFilter(sessionManager.state.value)) local.value.siteId else null
        repository.instructions(page, pageSize, InstructionQuery(search = text, siteId = siteId))
    }

    val state: StateFlow<InstructionListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(InstructionRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // An instruction saved on the form shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun showsFilter(session: SessionState): Boolean = session.user?.accountType?.showsSiteFilterInLists == true

    private fun describe(list: PagedList<Instruction>, session: SessionState, local: Local): InstructionListUiState {
        val access = Access.of(session)
        return InstructionListUiState(
            canView = access.allows(InstructionRules.LIST),
            canAdd = access.allows(InstructionRules.ADD),
            showsFilter = showsFilter(session),
            access = access,
            list = list,
            siteId = local.siteId,
            filterSheet = local.filterSheet,
            deleting = local.deleting,
            busyInstructionId = local.busyInstructionId,
        )
    }

    fun refresh() {
        if (!state.value.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    // Filter

    fun openFilter() {
        val current = state.value
        if (!current.canView || !current.showsFilter) return
        val known = sites
        local.update {
            it.copy(filterSheet = InstructionFilterSheet(siteId = it.siteId, canClear = current.isFilterApplied, sites = known.orEmpty(), loading = known == null))
        }
        if (known != null) return
        viewModelScope.launch {
            val loaded = try {
                employees.sites()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // The sheet shows no sites; they are read again next time.
                null
            }
            sites = loaded
            local.update { state -> state.copy(filterSheet = state.filterSheet?.copy(sites = loaded.orEmpty(), loading = false)) }
        }
    }

    fun showSites(show: Boolean) = local.update { it.copy(filterSheet = it.filterSheet?.copy(choosingSite = show)) }

    fun chooseSite(site: EmployeeSite?) =
        local.update { it.copy(filterSheet = it.filterSheet?.copy(siteId = site?.id, choosingSite = false)) }

    fun dismissFilter() = local.update { it.copy(filterSheet = null) }

    fun applyFilter() {
        val sheet = local.value.filterSheet ?: return
        local.update { it.copy(siteId = sheet.siteId, filterSheet = null) }
        remembered.keep(sheet.siteId.orEmpty())
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(siteId = null, filterSheet = null) }
        remembered.keep("")
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(siteId = null, filterSheet = null) }
        remembered.keep("")
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Cards

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(InstructionListEvent.OpenForm(null))
    }

    fun act(instruction: Instruction, action: InstructionAction) {
        if (instruction.id.isNullOrEmpty() || action !in state.value.actions(instruction) || local.value.busyInstructionId != null) return
        when (action) {
            InstructionAction.EDIT -> eventChannel.trySend(InstructionListEvent.OpenForm(instruction))
            InstructionAction.DELETE -> local.update { it.copy(deleting = instruction) }
        }
    }

    fun dismissDelete() {
        if (local.value.busyInstructionId == null) local.update { it.copy(deleting = null) }
    }

    fun confirmDelete() {
        val instruction = local.value.deleting ?: return
        val id = instruction.id ?: return
        if (local.value.busyInstructionId != null) return
        local.update { it.copy(busyInstructionId = id) }
        viewModelScope.launch {
            try {
                repository.delete(id)
                pager.edit { rows -> rows.filterNot { it.id == id } }
                messenger.showSuccess(uiText(R.string.instruction_deleted_successfully))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyInstructionId = null, deleting = null) }
            }
        }
    }

    private data class Local(
        val siteId: String? = null,
        val filterSheet: InstructionFilterSheet? = null,
        val deleting: Instruction? = null,
        val busyInstructionId: String? = null,
    )
}
