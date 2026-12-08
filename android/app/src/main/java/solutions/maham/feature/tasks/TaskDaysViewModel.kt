package solutions.maham.feature.tasks

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Instant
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
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.TaskDay
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.RescheduleError
import solutions.maham.core.task.TaskApprovalFilter
import solutions.maham.core.task.TaskApprovalView
import solutions.maham.core.task.TaskDayAction
import solutions.maham.core.task.TaskDayActions
import solutions.maham.core.task.TaskDayFilter
import solutions.maham.core.task.TaskDayStatusFilter
import solutions.maham.core.task.TaskDayStatusView
import solutions.maham.core.task.TaskPenaltyRequest
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskReschedule
import solutions.maham.core.task.TaskViewer
import solutions.maham.core.task.latestAttemptIndex
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.saveExport
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.TaskDetailsRoute

/** A change to one day that waits for the user to confirm it. */
sealed interface TaskDayConfirmation {
    val day: TaskDay

    data class Approve(override val day: TaskDay) : TaskDayConfirmation

    data class CancelDay(override val day: TaskDay) : TaskDayConfirmation

    data class Delete(override val day: TaskDay) : TaskDayConfirmation
}

/**
 * The reschedule dialog: a reason and the new day, from today to [latestDay].
 *
 * @property showsErrors true once "Reschedule" was pressed.
 */
data class RescheduleDialogState(
    val day: TaskDay,
    val date: LocalDate? = null,
    val today: LocalDate,
    val latestDay: LocalDate,
    val showsErrors: Boolean = false,
    val reasonError: RescheduleError? = null,
) {
    val dateMissing: Boolean
        get() = showsErrors && date == null
}

/** Where the reviewer is, which a penalty records for anyone but the company itself. */
enum class LocationPhase { NOT_NEEDED, NEEDS_PERMISSION, LOCATING, FOUND, DENIED, UNAVAILABLE }

/**
 * The penalty sheet of an incomplete employee's day.
 *
 * @property address where the reviewer is, as the phone names it.
 * @property showsErrors true once "Submit" was pressed.
 */
data class TaskPenaltySheetState(
    val day: TaskDay,
    val employeeId: String,
    val employeeName: String,
    val options: List<PenaltyOption> = emptyList(),
    val optionsLoading: Boolean = true,
    val option: PenaltyOption? = null,
    val location: LocationPhase = LocationPhase.NOT_NEEDED,
    val address: String? = null,
    val showsErrors: Boolean = false,
    val isSaving: Boolean = false,
)

/** The filter sheet of a task's days while it is open. */
data class TaskDayFilterSheet(val draft: TaskDayFilter, val today: LocalDate, val canClear: Boolean)

/**
 * @property canView false for a company role without the permissions to see a task's days.
 * @property attempts the attempt shown per day id, where the user picked another than the newest.
 */
data class TaskDaysUiState(
    val canView: Boolean = true,
    val list: PagedList<TaskDay> = PagedList(),
    val filter: TaskDayFilter = TaskDayFilter(),
    val filterSheet: TaskDayFilterSheet? = null,
    val attempts: Map<String, Int> = emptyMap(),
    val viewer: TaskViewer = TaskViewer(null, null),
    val access: Access = Access.NONE,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
    val isExporting: Boolean = false,
    val confirmation: TaskDayConfirmation? = null,
    val isWorking: Boolean = false,
    val reschedule: RescheduleDialogState? = null,
    val penalty: TaskPenaltySheetState? = null,
) {
    fun attemptOf(day: TaskDay): Int = attempts[day.id] ?: day.latestAttemptIndex

    fun statusOf(day: TaskDay): TaskDayStatusView = TaskDayStatusView.of(day, attemptOf(day), viewer, now, zone)

    fun approvalOf(day: TaskDay): TaskApprovalView = TaskApprovalView.of(day, attemptOf(day))

    fun actionsOf(day: TaskDay): List<TaskDayAction> = TaskDayActions.of(day, attemptOf(day), viewer, access, now)
}

sealed interface TaskDaysEvent {
    /** "Add Task" on a day: a new task for its assignee. The day is kept in the task records. */
    data class AddTask(val dayId: String) : TaskDaysEvent

    /** The location permission is to be asked for the penalty. */
    data object AskLocationPermission : TaskDaysEvent
}

/**
 * "Task Details": every day of one task with its status, approval and history, and what the
 * reviewer may do with each day: approve, reschedule, cancel a skipped day, apply a penalty,
 * add a task for the same person, or delete a pending day.
 */
@HiltViewModel(assistedFactory = TaskDaysViewModel.Factory::class)
class TaskDaysViewModel @AssistedInject constructor(
    @Assisted private val route: TaskDetailsRoute,
    private val repository: TaskRepository,
    private val records: TaskRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val locator: DeviceLocator,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: TaskDetailsRoute): TaskDaysViewModel
    }

    private val taskId = route.taskId

    /** The reason field of the reschedule dialog. */
    val rescheduleReason = TextFieldState()

    /** The amount and comment fields of the penalty sheet. */
    val penaltyAmount = TextFieldState()
    val penaltyComments = TextFieldState()

    // Each task's days keep the filter used last in this session.
    private val remembered = sessionManager.filterMemory.forList(TaskDaysViewModel::class, TaskDayFilter(), context = taskId)

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    // Where the reviewer was found for the open penalty sheet.
    private var position: DevicePosition? = null

    private val pager = Pager { page, pageSize -> repository.taskDays(taskId, page, pageSize, local.value.filter) }

    private val eventChannel = Channel<TaskDaysEvent>(Channel.BUFFERED)

    val events: Flow<TaskDaysEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<TaskDaysUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { canView(Access.of(it)) }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
    }

    // The server needs both keys of a company role; the Flutter list shows the way in only with the second.
    private fun canView(access: Access): Boolean = access.allowsAll(Permission.TASK_MAIN_LIST, Permission.TASK_SCHEDULED_LIST)

    private fun describe(list: PagedList<TaskDay>, session: SessionState, local: Local): TaskDaysUiState {
        val user = session.user
        val zone = CompanyTime.zoneOf(user)
        val now = time.now()
        val access = Access.of(session)
        return TaskDaysUiState(
            canView = canView(access),
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { TaskDayFilterSheet(it, now.dayAt(zone), local.filter.isApplied) },
            attempts = local.attempts,
            viewer = TaskViewer(user?.accountType, user?.id),
            access = access,
            zone = zone,
            now = now,
            isExporting = local.isExporting,
            confirmation = local.confirmation,
            isWorking = local.isWorking,
            reschedule = local.reschedule,
            penalty = local.penalty,
        )
    }

    /** Loads the first page again; the attempts shown go back to the newest, as in the Flutter screen. */
    fun refresh() {
        if (!state.value.canView) return
        local.update { it.copy(attempts = emptyMap()) }
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun selectAttempt(day: TaskDay, index: Int) {
        val id = day.id ?: return
        local.update { it.copy(attempts = it.attempts + (id to index)) }
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: TaskDayStatusFilter) = editDraft { it.copy(status = status) }

    fun chooseApproval(approval: TaskApprovalFilter) = editDraft { it.copy(approval = approval) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = TaskDayFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    private fun editDraft(change: (TaskDayFilter) -> TaskDayFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    // Export

    /** The task's days as an Excel or PDF file; the server exports every day, whatever the filter. */
    fun export(format: ExportFormat) {
        if (local.value.isExporting) return
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportTaskDays(taskId, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Actions

    fun perform(action: TaskDayAction, day: TaskDay) {
        if (action !in state.value.actionsOf(day)) return
        when (action) {
            TaskDayAction.APPROVE -> local.update { it.copy(confirmation = TaskDayConfirmation.Approve(day)) }
            TaskDayAction.CANCEL_DAY -> local.update { it.copy(confirmation = TaskDayConfirmation.CancelDay(day)) }
            TaskDayAction.DELETE -> local.update { it.copy(confirmation = TaskDayConfirmation.Delete(day)) }
            TaskDayAction.RESCHEDULE -> openReschedule(day)
            TaskDayAction.APPLY_PENALTY -> openPenalty(day)
            TaskDayAction.ADD_TASK -> {
                val id = day.id ?: return
                records.rememberDay(day)
                eventChannel.trySend(TaskDaysEvent.AddTask(id))
            }
        }
    }

    fun dismissConfirmation() {
        if (!local.value.isWorking) local.update { it.copy(confirmation = null) }
    }

    fun confirm() {
        val confirmation = local.value.confirmation ?: return
        val id = confirmation.day.id ?: return
        work(onDone = { local.update { it.copy(confirmation = null) } }) {
            when (confirmation) {
                is TaskDayConfirmation.Approve -> {
                    repository.approveDay(id)
                    // The day no longer waits for approval: the badges count one less.
                    viewModelScope.launch { pendingCounts.refresh() }
                    refresh()
                }
                is TaskDayConfirmation.CancelDay -> {
                    repository.cancelSkippedDay(id)
                    messenger.showSuccess(uiText(R.string.task_scheduled_canceled))
                    refresh()
                }
                is TaskDayConfirmation.Delete -> {
                    repository.deleteDay(id)
                    pager.edit { days -> days.filterNot { it.id == id } }
                    messenger.showSuccess(uiText(R.string.task_detail_delete_successfully))
                }
            }
        }
    }

    // Reschedule

    private fun openReschedule(day: TaskDay) {
        val zone = state.value.zone
        val today = time.now().dayAt(zone)
        rescheduleReason.clearText()
        local.update { it.copy(reschedule = RescheduleDialogState(day = day, today = today, latestDay = TaskReschedule.latestDay(day, today, zone))) }
    }

    fun chooseRescheduleDate(date: LocalDate) = local.update { it.copy(reschedule = it.reschedule?.copy(date = date)) }

    fun dismissReschedule() {
        if (!local.value.isWorking) local.update { it.copy(reschedule = null) }
    }

    fun submitReschedule() {
        val dialog = local.value.reschedule ?: return
        val reasonError = TaskReschedule.reasonError(rescheduleReason.text.toString())
        local.update { it.copy(reschedule = dialog.copy(showsErrors = true, reasonError = reasonError)) }
        val date = dialog.date
        val id = dialog.day.id
        if (reasonError != null || date == null || id == null) return
        work(onDone = { local.update { it.copy(reschedule = null) } }) {
            repository.rescheduleDay(id, rescheduleReason.text.toString().trim(), date.toString())
            refresh()
        }
    }

    // Penalty

    private fun openPenalty(day: TaskDay) {
        val employeeId = (day.guard?.id ?: day.task?.guard?.id)?.takeIf { it.isNotEmpty() } ?: return
        val employeeName = day.guard?.name ?: day.task?.guard?.name.orEmpty()
        // The company itself is not asked where it is.
        val needsLocation = sessionManager.state.value.user?.accountType != AccountType.COMPANY
        penaltyAmount.clearText()
        penaltyComments.clearText()
        val phase = when {
            !needsLocation -> LocationPhase.NOT_NEEDED
            locator.hasPermission() -> LocationPhase.LOCATING
            else -> LocationPhase.NEEDS_PERMISSION
        }
        local.update { it.copy(penalty = TaskPenaltySheetState(day = day, employeeId = employeeId, employeeName = employeeName, location = phase)) }
        when (phase) {
            LocationPhase.LOCATING -> locate()
            LocationPhase.NEEDS_PERMISSION -> eventChannel.trySend(TaskDaysEvent.AskLocationPermission)
            else -> Unit
        }
        viewModelScope.launch {
            val options = try {
                repository.activePenaltyOptions()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                emptyList()
            }
            editPenalty { it.copy(options = options, optionsLoading = false) }
        }
    }

    /** The answer to the location question asked for the penalty. */
    fun onLocationPermission(granted: Boolean) {
        if (local.value.penalty == null) return
        if (granted) {
            editPenalty { it.copy(location = LocationPhase.LOCATING) }
            locate()
        } else {
            editPenalty { it.copy(location = LocationPhase.DENIED) }
        }
    }

    private fun locate() {
        viewModelScope.launch {
            val place = locator.currentPlace()
            position = place?.position
            editPenalty { sheet ->
                if (place == null) {
                    sheet.copy(location = LocationPhase.UNAVAILABLE)
                } else {
                    sheet.copy(location = LocationPhase.FOUND, address = place.address?.fullAddress)
                }
            }
        }
    }

    /** Picks an option; its preset amount fills the amount field, which stays editable. */
    fun choosePenaltyOption(option: PenaltyOption) {
        editPenalty { it.copy(option = option) }
        val amount = option.amount
        if (amount != null) penaltyAmount.setTextAndPlaceCursorAtEnd(TaskPenaltyRules.formatAmount(amount)) else penaltyAmount.clearText()
    }

    fun dismissPenalty() {
        if (local.value.penalty?.isSaving != true) {
            local.update { it.copy(penalty = null) }
            position = null
        }
    }

    fun submitPenalty() {
        val sheet = local.value.penalty ?: return
        if (sheet.isSaving) return
        editPenalty { it.copy(showsErrors = true) }
        val amountText = penaltyAmount.text.toString()
        val comments = penaltyComments.text.toString()
        val option = sheet.option
        if (TaskPenaltyRules.amountError(amountText) != null || TaskPenaltyRules.commentError(comments) != null) return
        if (option?.id == null) {
            messenger.show(uiText(R.string.penalty_please_select_option), MessageKind.ERROR)
            return
        }
        val needsLocation = sheet.location != LocationPhase.NOT_NEEDED
        val here = position
        if (needsLocation && here == null) {
            messenger.show(uiText(R.string.location_required), MessageKind.ERROR)
            return
        }
        val dayId = sheet.day.id ?: return
        val request = TaskPenaltyRequest(
            scheduledTaskId = dayId,
            guardId = sheet.employeeId,
            penaltyAmount = amountText.trim().toDouble(),
            comments = comments.trim(),
            penaltyOptionId = option.id.orEmpty(),
            latitude = here?.latitude.takeIf { needsLocation },
            longitude = here?.longitude.takeIf { needsLocation },
        )
        editPenalty { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.applyPenalty(request)
                local.update { it.copy(penalty = null) }
                position = null
                refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                editPenalty { it.copy(isSaving = false) }
            }
        }
    }

    private fun editPenalty(change: (TaskPenaltySheetState) -> TaskPenaltySheetState) =
        local.update { it.copy(penalty = it.penalty?.let(change)) }

    private fun work(onDone: () -> Unit, block: suspend () -> Unit) {
        if (local.value.isWorking) return
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                block()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false) }
                onDone()
            }
        }
    }

    private data class Local(
        val filter: TaskDayFilter = TaskDayFilter(),
        val draft: TaskDayFilter? = null,
        val attempts: Map<String, Int> = emptyMap(),
        val isExporting: Boolean = false,
        val confirmation: TaskDayConfirmation? = null,
        val isWorking: Boolean = false,
        val reschedule: RescheduleDialogState? = null,
        val penalty: TaskPenaltySheetState? = null,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "scheduled-task-detail"
    }
}
