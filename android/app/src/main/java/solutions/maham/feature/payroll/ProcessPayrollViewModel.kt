package solutions.maham.feature.payroll

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.IncompleteTaskPenalty
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.payroll.IncompleteTaskChoice
import solutions.maham.core.payroll.IncompleteTaskDecision
import solutions.maham.core.payroll.IncompleteTaskRules
import solutions.maham.core.payroll.MonthlyPayrollQuery
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.payroll.PayrollRelease
import solutions.maham.core.payroll.PayrollReleaseFailure
import solutions.maham.core.payroll.PayrollReleaseOutcome
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger

/** The question or notice "Process payroll" shows over its list. */
sealed interface ProcessPayrollPrompt {
    data object ConfirmRelease : ProcessPayrollPrompt

    /** The month changed since its salaries were worked out; "Calculate" works them out again. */
    data object RecalculationRequired : ProcessPayrollPrompt

    data class MissingNetWage(val names: List<String>) : ProcessPayrollPrompt

    data class PartiallyReleased(val failures: List<PayrollReleaseFailure>) : ProcessPayrollPrompt

    /** The sheet that asks a decision on each incomplete task day before the release. */
    data class IncompleteTasks(val form: IncompleteTaskForm) : ProcessPayrollPrompt
}

/** What the list is busy with; its button shows the spinner. */
enum class ProcessPayrollWork { RELEASE, EMAIL }

/** The employee type filter while its sheet is open. */
data class EmployeeTypeSheet(val types: List<EmployeeType> = emptyList(), val isLoading: Boolean = true)

data class ProcessPayrollUiState(
    val canUse: Boolean = false,
    val period: PayrollMonth,
    val list: PagedList<MonthlyPayrollSummary> = PagedList(),
    val selectedIds: Set<String> = emptySet(),
    val employeeType: EmployeeType? = null,
    val typeSheet: EmployeeTypeSheet? = null,
    val work: ProcessPayrollWork? = null,
    val isCalculating: Boolean = false,
    val prompt: ProcessPayrollPrompt? = null,
) {
    val isBusy: Boolean
        get() = work != null

    private val selectableIds: List<String>
        get() = list.items.filter(PayrollRelease::isSelectable).mapNotNull { it.id }

    val canSelectAll: Boolean
        get() = selectableIds.isNotEmpty()

    val isAllSelected: Boolean
        get() = selectableIds.let { ids -> ids.isNotEmpty() && ids.all { it in selectedIds } }

    private val chosen: List<MonthlyPayrollSummary>
        get() = list.items.filter { it.id in selectedIds }

    val releasableIds: List<String>
        get() = PayrollRelease.releasable(chosen)

    val emailableIds: List<String>
        get() = PayrollRelease.emailable(chosen)

    val canRelease: Boolean
        get() = canUse && !isBusy && !isCalculating && releasableIds.isNotEmpty()

    val canEmail: Boolean
        get() = canUse && !isBusy && !isCalculating && emailableIds.isNotEmpty()
}

/**
 * The decisions on the incomplete task days asked before a release: apply a penalty, with an
 * amount and a comment, or not. Every day needs one; the mistakes show after the first try.
 */
class IncompleteTaskForm internal constructor(val tasks: List<IncompleteTaskPenalty>, val zone: ZoneId) {

    private val current = MutableStateFlow(Choices())

    val state: StateFlow<Choices> = current.asStateFlow()

    private val amounts = HashMap<String, TextFieldState>()
    private val comments = HashMap<String, TextFieldState>()

    fun amount(task: IncompleteTaskPenalty): TextFieldState = amounts.getOrPut(task.id.orEmpty()) { TextFieldState() }

    fun comment(task: IncompleteTaskPenalty): TextFieldState = comments.getOrPut(task.id.orEmpty()) { TextFieldState() }

    fun choose(task: IncompleteTaskPenalty, choice: IncompleteTaskChoice) {
        val id = task.id ?: return
        current.update { it.copy(choices = it.choices + (id to choice)) }
    }

    /** How many days still wait for a choice. */
    fun pendingCount(choices: Choices): Int = tasks.count { it.id !in choices.choices }

    /** The first day whose decision is missing or not valid, to scroll to after a try. */
    fun firstInvalidIndex(): Int? = tasks.indexOfFirst { !isValid(it) }.takeIf { it >= 0 }

    private fun isValid(task: IncompleteTaskPenalty): Boolean = when (current.value.choices[task.id]) {
        null -> false
        IncompleteTaskChoice.SKIP -> true
        IncompleteTaskChoice.APPLY ->
            IncompleteTaskRules.amountError(amount(task).text.toString()) == null &&
                IncompleteTaskRules.commentError(comment(task).text.toString()) == null
    }

    internal fun markTried() = current.update { it.copy(hasTried = true) }

    internal fun setSubmitting(submitting: Boolean) = current.update { it.copy(isSubmitting = submitting) }

    /** The decisions to send, or null while one is missing or not valid. */
    internal fun decisions(): List<IncompleteTaskDecision>? = IncompleteTaskRules.decisions(
        taskIds = tasks.mapNotNull { it.id },
        choices = current.value.choices,
        amounts = amounts.mapValues { it.value.text.toString() },
        comments = comments.mapValues { it.value.text.toString() },
    )

    data class Choices(
        val choices: Map<String, IncompleteTaskChoice> = emptyMap(),
        val hasTried: Boolean = false,
        val isSubmitting: Boolean = false,
    )
}

/**
 * "Process Payroll" (Flutter `ProcessPayrollScreen`): the people of a month with their net
 * salary, searched and filtered by employee type. Chosen people's payslips are released, after
 * a decision on each of their incomplete task days, and released payslips are emailed. A month
 * that must be worked out again first offers to do so; people the server would not release are
 * listed.
 */
@HiltViewModel(assistedFactory = ProcessPayrollViewModel.Factory::class)
class ProcessPayrollViewModel @AssistedInject constructor(
    @Assisted route: ProcessPayrollRoute,
    private val repository: PayrollRepository,
    private val employees: EmployeeRepository,
    private val records: PayrollRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ProcessPayrollRoute): ProcessPayrollViewModel
    }

    private val period = payrollMonth(route.month, route.year, route.userType)

    val search = TextFieldState()

    // Employees and site supervisors each keep the type chosen last in this session.
    private val memory = sessionManager.filterMemory

    private val memoryContext = period.workforce.name

    private val local = MutableStateFlow(Local(employeeType = memory.recall(ProcessPayrollViewModel::class, EmployeeType::class, memoryContext)))

    private val pager = Pager { page, size ->
        repository.monthlySummaries(
            page,
            size,
            MonthlyPayrollQuery(
                month = period.month,
                year = period.year,
                workforce = period.workforce,
                search = search.text.toString().trim().takeIf { it.isNotEmpty() },
                employeeTypeId = local.value.employeeType?.id,
            ),
        )
    }

    val state: StateFlow<ProcessPayrollUiState> = combine(pager.state, sessionManager.state, local) { list, session, local ->
        ProcessPayrollUiState(
            canUse = Access.of(session).allows(PayrollAccess.MANAGE),
            period = period,
            list = list,
            selectedIds = local.selectedIds,
            employeeType = local.employeeType,
            typeSheet = local.typeSheet,
            work = local.work,
            isCalculating = local.isCalculating,
            prompt = local.prompt,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, ProcessPayrollUiState(period = period))

    private var pendingReleaseIds: List<String> = emptyList()
    private var hasDecidedTasks = false
    private var employeeTypes: List<EmployeeType> = emptyList()

    init {
        refresh()
        viewModelScope.launch { search.onSearchSettled { refresh() } }
    }

    private fun canUse() = Access.of(sessionManager.state.value).allows(PayrollAccess.MANAGE)

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun zone(): ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)

    fun refresh() {
        if (!canUse()) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    // Filter

    /** The employee types are read once, when the filter is first opened. */
    fun openTypeFilter() {
        if (employeeTypes.isNotEmpty()) {
            local.update { it.copy(typeSheet = EmployeeTypeSheet(employeeTypes, isLoading = false)) }
            return
        }
        local.update { it.copy(typeSheet = EmployeeTypeSheet()) }
        viewModelScope.launch {
            val types = try {
                employees.allTypes(isActive = null).filter { !it.id.isNullOrEmpty() }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                emptyList()
            }
            employeeTypes = types
            local.update { now -> now.copy(typeSheet = now.typeSheet?.let { EmployeeTypeSheet(types, isLoading = false) }) }
        }
    }

    fun dismissTypeFilter() = local.update { it.copy(typeSheet = null) }

    /** Null shows every type. */
    fun chooseType(type: EmployeeType?) {
        val changed = local.value.employeeType?.id != type?.id
        local.update { it.copy(employeeType = type, typeSheet = null) }
        memory.remember(ProcessPayrollViewModel::class, EmployeeType::class, type, unfiltered = null, context = memoryContext)
        if (changed) refresh()
    }

    /** "Clear" on a list that nothing matches: every type again, the search out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(employeeType = null, typeSheet = null) }
        memory.remember(ProcessPayrollViewModel::class, EmployeeType::class, null, unfiltered = null, context = memoryContext)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Selection

    fun toggle(summary: MonthlyPayrollSummary) {
        val id = summary.id ?: return
        if (!PayrollRelease.isSelectable(summary)) return
        local.update { it.copy(selectedIds = if (id in it.selectedIds) it.selectedIds - id else it.selectedIds + id) }
    }

    fun toggleAll() {
        val state = state.value
        val ids = state.list.items.filter(PayrollRelease::isSelectable).mapNotNull { it.id }.toSet()
        local.update { it.copy(selectedIds = if (state.isAllSelected) it.selectedIds - ids else it.selectedIds + ids) }
    }

    // Release

    /** Asks for the incomplete task days of the chosen people first, then for the release itself. */
    fun startRelease() {
        val state = state.value
        if (!state.canRelease) return
        val ids = state.releasableIds
        local.update { it.copy(work = ProcessPayrollWork.RELEASE) }
        viewModelScope.launch {
            try {
                val tasks = repository.incompleteTaskPenalties(period.month, period.year, ids)
                pendingReleaseIds = ids
                hasDecidedTasks = false
                val prompt = if (tasks.isEmpty()) ProcessPayrollPrompt.ConfirmRelease else ProcessPayrollPrompt.IncompleteTasks(IncompleteTaskForm(tasks, zone()))
                local.update { it.copy(prompt = prompt) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(work = null) }
            }
        }
    }

    /** Sends the decisions; the sheet closes once they are saved. */
    fun submitDecisions(form: IncompleteTaskForm) {
        if (form.state.value.isSubmitting) return
        form.markTried()
        val decisions = form.decisions() ?: return
        form.setSubmitting(true)
        viewModelScope.launch {
            try {
                repository.decideIncompleteTaskPenalties(period.month, period.year, decisions)
                hasDecidedTasks = true
                local.update { it.copy(prompt = null) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.setSubmitting(false)
            }
        }
    }

    /**
     * The decision sheet has left the screen. After saved decisions the release is asked for;
     * a sheet closed without them gives up the release.
     */
    fun decisionsClosed() {
        if (local.value.prompt != null) return
        val decided = hasDecidedTasks
        hasDecidedTasks = false
        if (decided && pendingReleaseIds.isNotEmpty()) {
            local.update { it.copy(prompt = ProcessPayrollPrompt.ConfirmRelease) }
        } else {
            pendingReleaseIds = emptyList()
        }
    }

    fun confirmRelease() {
        val ids = pendingReleaseIds
        local.update { it.copy(prompt = null) }
        if (!canUse() || ids.isEmpty() || local.value.work != null) return
        local.update { it.copy(work = ProcessPayrollWork.RELEASE) }
        viewModelScope.launch {
            try {
                when (val outcome = repository.release(period.month, period.year, ids, period.workforce)) {
                    PayrollReleaseOutcome.Released -> {
                        pendingReleaseIds = emptyList()
                        local.update { it.copy(selectedIds = emptySet()) }
                        records.markChanged()
                        pager.refresh()
                    }
                    PayrollReleaseOutcome.RecalculationRequired -> local.update { it.copy(prompt = ProcessPayrollPrompt.RecalculationRequired) }
                    is PayrollReleaseOutcome.PartiallyReleased -> {
                        pendingReleaseIds = emptyList()
                        records.markChanged()
                        pager.refresh()
                        local.update { it.copy(prompt = ProcessPayrollPrompt.PartiallyReleased(outcome.failures)) }
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(work = null) }
            }
        }
    }

    /**
     * Works the month's salaries out again while the warning stays open, then asks for the
     * release again or names those without a net wage. A failure leaves the warning open to try
     * again, as in Flutter.
     */
    fun calculateAndRetry() {
        if (!canUse() || local.value.isCalculating) return
        local.update { it.copy(isCalculating = true) }
        viewModelScope.launch {
            try {
                val missing = repository.calculateSalaries(period.month, period.year, period.workforce)
                records.markChanged()
                val next = when {
                    missing.isNotEmpty() -> ProcessPayrollPrompt.MissingNetWage(missing)
                    pendingReleaseIds.isNotEmpty() -> ProcessPayrollPrompt.ConfirmRelease
                    else -> null
                }
                if (next != ProcessPayrollPrompt.ConfirmRelease) pendingReleaseIds = emptyList()
                local.update { it.copy(prompt = next) }
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isCalculating = false) }
            }
        }
    }

    /** Closes the prompt; a release that was being confirmed is given up. */
    fun dismissPrompt() {
        if (local.value.isCalculating) return
        when (local.value.prompt) {
            ProcessPayrollPrompt.ConfirmRelease, ProcessPayrollPrompt.RecalculationRequired -> pendingReleaseIds = emptyList()
            else -> Unit
        }
        local.update { it.copy(prompt = null) }
    }

    // Email

    /** Emails the chosen released payslips. The Flutter screen says nothing on success, and neither does this one. */
    fun emailPayslips() {
        val state = state.value
        if (!state.canEmail) return
        val ids = state.emailableIds
        local.update { it.copy(work = ProcessPayrollWork.EMAIL) }
        viewModelScope.launch {
            try {
                repository.emailPayslips(period.month, period.year, ids, period.workforce)
                local.update { it.copy(selectedIds = emptySet()) }
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(work = null) }
            }
        }
    }

    private data class Local(
        val selectedIds: Set<String> = emptySet(),
        val employeeType: EmployeeType? = null,
        val typeSheet: EmployeeTypeSheet? = null,
        val work: ProcessPayrollWork? = null,
        val isCalculating: Boolean = false,
        val prompt: ProcessPayrollPrompt? = null,
    )
}
