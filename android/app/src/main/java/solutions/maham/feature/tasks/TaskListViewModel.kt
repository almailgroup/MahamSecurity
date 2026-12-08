package solutions.maham.feature.tasks

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.Task
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskActiveStatus
import solutions.maham.core.task.TaskCardRights
import solutions.maham.core.task.TaskFilter
import solutions.maham.core.task.TaskFormMode
import solutions.maham.core.task.TaskListFilter
import solutions.maham.core.task.TaskListQuery
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskScheduleLine
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskViewer
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.task.taskSearchTerm
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.saveExport
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.TaskListRoute

/**
 * The filter sheet of the list of tasks while it is open.
 *
 * @property showsSite for the company and its roles, unless the list was opened for one site.
 * @property showsEmployee hidden on the site supervisors' tab.
 */
data class TaskListFilterSheet(
    val draft: TaskListFilter,
    val sites: List<SiteOption>,
    val employees: List<EmployeeOption>,
    val showsSite: Boolean,
    val showsEmployee: Boolean,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

/**
 * @property canView false for a company role without `task_main_list`.
 * @property showsWorkforceTabs the company and its roles switch between employees and site supervisors.
 * @property isSiteSupervisor a site supervisor's list has the "Site" tab of their own days and
 *   the "Employee" tab of the tasks they manage, with the badges of [counts].
 * @property deleting the task whose deletion waits for confirmation.
 */
data class TaskListUiState(
    val canView: Boolean = true,
    val canAdd: Boolean = false,
    val list: PagedList<Task> = PagedList(),
    val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
    val showsWorkforceTabs: Boolean = false,
    val isSiteSupervisor: Boolean = false,
    val filter: TaskListFilter = TaskListFilter(),
    val filterSheet: TaskListFilterSheet? = null,
    val isExporting: Boolean = false,
    val deleting: Task? = null,
    val isWorking: Boolean = false,
    val viewer: TaskViewer = TaskViewer(null, null),
    val access: Access = Access.NONE,
    val zone: ZoneId = ZoneId.systemDefault(),
    val today: LocalDate = LocalDate.MIN,
    val counts: DashboardSummary? = null,
) {
    fun rightsOf(task: Task): TaskCardRights = TaskCardRights.of(task, viewer, access, today, zone)

    fun scheduleOf(task: Task): TaskScheduleLine? = TaskScheduleLine.of(task, zone)
}

sealed interface TaskListEvent {
    /** Opens the task form; [taskId] names the task being changed. */
    data class OpenForm(val mode: TaskFormMode, val workforce: TaskWorkforce, val taskId: String? = null) : TaskListEvent

    data class OpenDays(val taskId: String) : TaskListEvent
}

/**
 * The tasks a company, a company role or a site supervisor manages ("Task List"): page by page,
 * searched by title and person, narrowed by type, site, employee, on or off, approval and days,
 * exported as narrowed, and changed or deleted by their creator.
 */
@HiltViewModel(assistedFactory = TaskListViewModel.Factory::class)
class TaskListViewModel @AssistedInject constructor(
    @Assisted route: TaskListRoute,
    private val repository: TaskRepository,
    private val lookups: LookupRepository,
    private val records: TaskRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: TaskListRoute): TaskListViewModel
    }

    // A list opened for one site stays on that site: the filter cannot change it and "clear" keeps it.
    private val fixedSiteId: String? = route.siteId?.takeIf { it.isNotEmpty() }

    val search = TextFieldState()

    // A list opened for one site starts on that site; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(TaskListViewModel::class, TaskListFilter(), isUsed = fixedSiteId == null)

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.tasks(page, pageSize, query()) }

    private val eventChannel = Channel<TaskListEvent>(Channel.BUFFERED)

    val events: Flow<TaskListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<TaskListUiState> = combine(pager.state, sessionManager.state, local, pendingCounts.summary, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, pendingCounts.summary.value),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { canView(Access.of(it)) }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        if (sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR) {
            viewModelScope.launch { pendingCounts.refresh() }
        }
    }

    private fun canView(access: Access) = access.allows(Permission.TASK_MAIN_LIST)

    private fun query() = TaskListQuery(
        workforce = local.value.workforce,
        search = taskSearchTerm(search.text),
        filter = local.value.filter,
        fixedSiteId = fixedSiteId,
    )

    private fun describe(list: PagedList<Task>, session: SessionState, local: Local, counts: DashboardSummary?): TaskListUiState {
        val user = session.user
        val type = user?.accountType
        val zone = CompanyTime.zoneOf(user)
        val today = time.now().dayAt(zone)
        val access = Access.of(session)
        val showsSite = fixedSiteId == null && type?.showsSiteFilterInLists == true
        val showsEmployee = local.workforce == TaskWorkforce.EMPLOYEES
        return TaskListUiState(
            canView = canView(access),
            canAdd = access.allowsAll(Permission.TASK_MAIN_ADD, Permission.TASK_MAIN_LIST),
            list = list,
            workforce = local.workforce,
            showsWorkforceTabs = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE,
            isSiteSupervisor = type == AccountType.SITE_SUPERVISOR,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                TaskListFilterSheet(
                    draft = draft,
                    sites = if (showsSite) local.sites else emptyList(),
                    employees = draft.employeesOf(local.employees),
                    showsSite = showsSite,
                    showsEmployee = showsEmployee,
                    earliestDay = TaskFilter.earliestDay(user?.createdAt, today, zone),
                    latestDay = today.plusYears(TaskFilter.YEARS_AHEAD),
                    today = today,
                    canClear = local.filter.isApplied,
                )
            },
            isExporting = local.isExporting,
            deleting = local.deleting,
            isWorking = local.isWorking,
            viewer = TaskViewer(type, user?.id),
            access = access,
            zone = zone,
            today = today,
            counts = counts,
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

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    /** Switches between employees and site supervisors; a chosen employee does not carry over. */
    fun selectWorkforce(workforce: TaskWorkforce) {
        if (!state.value.showsWorkforceTabs || local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce, filter = it.filter.copy(employee = null)) }
        keepFilter()
        refresh()
    }

    fun add() {
        if (!state.value.canAdd) return
        eventChannel.trySend(TaskListEvent.OpenForm(TaskFormMode.ADD, local.value.workforce))
    }

    fun edit(task: Task) {
        val id = task.id ?: return
        if (!state.value.rightsOf(task).canEdit) return
        records.rememberTask(task)
        eventChannel.trySend(TaskListEvent.OpenForm(TaskFormMode.EDIT, local.value.workforce, id))
    }

    fun openDays(task: Task) {
        val id = task.id ?: return
        if (state.value.rightsOf(task).canOpenDays) eventChannel.trySend(TaskListEvent.OpenDays(id))
    }

    fun askToDelete(task: Task) {
        if (state.value.rightsOf(task).canDelete) local.update { it.copy(deleting = task) }
    }

    fun dismissDelete() {
        if (!local.value.isWorking) local.update { it.copy(deleting = null) }
    }

    fun confirmDelete() {
        val task = local.value.deleting ?: return
        val id = task.id ?: return
        if (local.value.isWorking) return
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                repository.deleteTask(id)
                pager.edit { tasks -> tasks.filterNot { it.id == id } }
                messenger.showSuccess(uiText(R.string.task_deleted_successfully))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false, deleting = null) }
            }
        }
    }

    fun export(format: ExportFormat) {
        if (!state.value.canView || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportTasks(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    /** Opens the sheet; the sites and employees it offers are loaded the first time. */
    fun openFilter() {
        local.update { it.copy(draft = it.filter) }
        if (!local.value.optionsLoaded) {
            local.update { it.copy(optionsLoaded = true) }
            viewModelScope.launch { loadOptions() }
        }
    }

    private suspend fun loadOptions() {
        if (fixedSiteId == null && sessionManager.state.value.user?.accountType?.showsSiteFilterInLists == true) {
            attempt { lookups.sites() }?.let { sites -> local.update { it.copy(sites = sites) } }
        }
        attempt { lookups.employees() }?.let { employees -> local.update { it.copy(employees = employees) } }
    }

    private suspend fun <T> attempt(call: suspend () -> T): T? = try {
        call()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        null
    }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseType(type: TaskType?) = editDraft { it.copy(type = type) }

    fun chooseSite(site: SiteOption?) = editDraft { it.withSite(site) }

    fun chooseEmployee(employee: EmployeeOption?) = editDraft { draft ->
        draft.withEmployee(employee, sites = state.value.filterSheet?.sites.orEmpty())
    }

    fun chooseActive(active: TaskActiveStatus?) = editDraft { it.copy(active = active) }

    fun chooseAwaitingApproval(awaiting: Boolean) = editDraft { it.copy(awaitingApproval = awaiting) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        keepFilter()
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = TaskListFilter(), draft = null) }
        keepFilter()
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = TaskListFilter(), draft = null) }
        keepFilter()
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // The list reopens on the employees' tab, so a site supervisor chosen on the other tab is not kept.
    private fun keepFilter() {
        val current = local.value
        remembered.keep(if (current.workforce == TaskWorkforce.EMPLOYEES) current.filter else current.filter.copy(employee = null))
    }

    private fun editDraft(change: (TaskListFilter) -> TaskListFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
        val filter: TaskListFilter = TaskListFilter(),
        val draft: TaskListFilter? = null,
        val sites: List<SiteOption> = emptyList(),
        val employees: List<EmployeeOption> = emptyList(),
        val optionsLoaded: Boolean = false,
        val isExporting: Boolean = false,
        val deleting: Task? = null,
        val isWorking: Boolean = false,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "task-summary"
    }
}
