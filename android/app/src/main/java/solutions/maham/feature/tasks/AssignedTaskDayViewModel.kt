package solutions.maham.feature.tasks

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Instant
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.TaskDay
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskApprovalView
import solutions.maham.core.task.TaskDayStatusView
import solutions.maham.core.task.TaskDayUpdateDraft
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskViewer
import solutions.maham.core.task.canBeUpdatedBy
import solutions.maham.core.task.isCheckedIn
import solutions.maham.core.task.latestAttemptIndex
import solutions.maham.core.task.mergedInto
import solutions.maham.core.task.taskStatus
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** A button of the day that is waiting for the check-in to be looked up, or for the server. */
enum class AssignedDayButton { UPDATE, START, COMPLETE }

/**
 * @property day null while it loads, or when it could not be loaded ([error]).
 * @property attemptIndex the attempt whose history is shown; the newest one at first.
 * @property canUpdate shows "Update Task".
 * @property canStart shows "In-progress", which moves a day that has not begun at once.
 * @property canComplete shows "Complete", which opens the form on "Complete" with the camera.
 * @property working the button that waits; the others wait with it.
 */
data class AssignedTaskDayUiState(
    val day: TaskDay? = null,
    val error: Throwable? = null,
    val attemptIndex: Int = 0,
    val viewer: TaskViewer = TaskViewer(null, null),
    val canUpdate: Boolean = false,
    val canStart: Boolean = false,
    val canComplete: Boolean = false,
    val working: AssignedDayButton? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
) {
    val status: TaskDayStatusView?
        get() = day?.let { TaskDayStatusView.of(it, attemptIndex, viewer, now, zone) }

    val approval: TaskApprovalView?
        get() = day?.let { TaskApprovalView.of(it, attemptIndex) }
}

sealed interface AssignedTaskDayEvent {
    /** [completes]: the form opens on "Complete" with the camera. */
    data class OpenUpdate(val dayId: String, val completes: Boolean = false) : AssignedTaskDayEvent
}

/**
 * One task day of the assignee: the task, the day's status and approval, its attempts and
 * history, and while the day can still be worked on "In-progress" (sent at once), "Complete"
 * (the form, on "Complete") and "Update Task" (the form, for notes and files). Each needs the
 * user to be checked in.
 */
@HiltViewModel(assistedFactory = AssignedTaskDayViewModel.Factory::class)
class AssignedTaskDayViewModel @AssistedInject constructor(
    @Assisted private val dayId: String,
    private val repository: TaskRepository,
    private val home: HomeRepository,
    private val records: TaskRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(dayId: String): AssignedTaskDayViewModel
    }

    private val local = MutableStateFlow(Local(day = records.day(dayId), attemptIndex = records.day(dayId)?.latestAttemptIndex ?: 0))

    private val eventChannel = Channel<AssignedTaskDayEvent>(Channel.BUFFERED)

    val events: Flow<AssignedTaskDayEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<AssignedTaskDayUiState> = combine(local, sessionManager.state, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, sessionManager.state.value))

    init {
        if (local.value.day == null) load()
        viewModelScope.launch {
            records.updatedDay.drop(1).filterNotNull().collect { updated ->
                if (updated.id == dayId) showUpdated(updated)
            }
        }
    }

    private fun describe(local: Local, session: SessionState): AssignedTaskDayUiState {
        val user = session.user
        val viewer = TaskViewer(user?.accountType, user?.id)
        val now = time.now()
        val canUpdate = local.day?.canBeUpdatedBy(viewer, now) == true
        val status = local.day?.taskStatus
        return AssignedTaskDayUiState(
            day = local.day,
            error = local.error,
            attemptIndex = local.attemptIndex,
            viewer = viewer,
            canUpdate = canUpdate,
            canStart = canUpdate && (status == TaskStatus.PENDING || status == TaskStatus.RESCHEDULED),
            canComplete = canUpdate,
            working = local.working,
            zone = CompanyTime.zoneOf(user),
            now = now,
        )
    }

    /** Loads the day from the server, when the list did not hand it over. */
    fun load() {
        local.update { it.copy(error = null) }
        viewModelScope.launch {
            try {
                val day = repository.assignedDay(dayId)
                local.update { it.copy(day = day, attemptIndex = day.latestAttemptIndex) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(error = failure) }
            }
        }
    }

    fun selectAttempt(index: Int) = local.update { it.copy(attemptIndex = index) }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    /** "Update Task": the form, for the status, notes and files. */
    fun update() = whenCheckedIn(AssignedDayButton.UPDATE) { day -> open(day, completes = false) }

    /** "Complete": the form, on "Complete", which needs a note and a photo or a file. */
    fun complete() = whenCheckedIn(AssignedDayButton.COMPLETE) { day -> open(day, completes = true) }

    /** "In-progress": the status is sent at once, without the form; it needs no note and no file. */
    fun start() = whenCheckedIn(AssignedDayButton.START) { day ->
        val draft = TaskDayUpdateDraft.of(day).withStatus(TaskStatus.IN_PROGRESS)
        repository.updateDay(draft.request(dayId, uploads = emptyList()))
        messenger.showSuccess(uiText(R.string.task_updated_successfully))
        readAgain(day)
    }

    /**
     * Runs [action] on the day; an employee and a site supervisor must be checked in first. The
     * server insists only for an employee; the Flutter app asks both.
     */
    private fun whenCheckedIn(button: AssignedDayButton, action: suspend (TaskDay) -> Unit) {
        val day = local.value.day ?: return
        val allowed = when (button) {
            AssignedDayButton.UPDATE -> state.value.canUpdate
            AssignedDayButton.START -> state.value.canStart
            AssignedDayButton.COMPLETE -> state.value.canComplete
        }
        if (!allowed || local.value.working != null) return
        val type = sessionManager.state.value.user?.accountType
        val asksCheckIn = type == AccountType.GUARD || type == AccountType.SITE_SUPERVISOR
        local.update { it.copy(working = button) }
        viewModelScope.launch {
            try {
                if (!asksCheckIn || home.isCheckedIn(time.now(), state.value.zone)) {
                    action(day)
                } else {
                    messenger.show(uiText(R.string.to_change_task_status_please_ensure_you_have_checked_in), MessageKind.ERROR)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(working = null) }
            }
        }
    }

    private fun open(day: TaskDay, completes: Boolean) {
        records.rememberDay(day)
        eventChannel.trySend(AssignedTaskDayEvent.OpenUpdate(dayId, completes))
    }

    // The change has been saved; reading the day again shows it, and a failure leaves the day
    // as it was shown with its new status.
    private suspend fun readAgain(day: TaskDay) {
        val fresh = try {
            repository.assignedDay(dayId)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            day.copy(status = TaskStatus.IN_PROGRESS.value)
        }
        records.recordUpdate(day.let(fresh::mergedInto))
    }

    private fun showUpdated(updated: TaskDay) {
        local.update { now ->
            val day = now.day?.let(updated::mergedInto) ?: updated
            now.copy(day = day, attemptIndex = day.latestAttemptIndex, error = null)
        }
    }

    private data class Local(
        val day: TaskDay? = null,
        val error: Throwable? = null,
        val attemptIndex: Int = 0,
        val working: AssignedDayButton? = null,
    )
}
