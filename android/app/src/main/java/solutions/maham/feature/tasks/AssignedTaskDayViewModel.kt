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
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskViewer
import solutions.maham.core.task.canBeUpdatedBy
import solutions.maham.core.task.isCheckedIn
import solutions.maham.core.task.latestAttemptIndex
import solutions.maham.core.task.mergedInto
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * @property day null while it loads, or when it could not be loaded ([error]).
 * @property attemptIndex the attempt whose history is shown; the newest one at first.
 * @property canUpdate shows "Update Task".
 * @property isCheckingIn the check-in is being looked up before the form opens.
 */
data class AssignedTaskDayUiState(
    val day: TaskDay? = null,
    val error: Throwable? = null,
    val attemptIndex: Int = 0,
    val viewer: TaskViewer = TaskViewer(null, null),
    val canUpdate: Boolean = false,
    val isCheckingIn: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
) {
    val status: TaskDayStatusView?
        get() = day?.let { TaskDayStatusView.of(it, attemptIndex, viewer, now, zone) }

    val approval: TaskApprovalView?
        get() = day?.let { TaskApprovalView.of(it, attemptIndex) }
}

sealed interface AssignedTaskDayEvent {
    data class OpenUpdate(val dayId: String) : AssignedTaskDayEvent
}

/**
 * One task day of the assignee: the task, the day's status and approval, its attempts and
 * history, and "Update Task" while the day can still be worked on. The form opens only while
 * the user is checked in.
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
        return AssignedTaskDayUiState(
            day = local.day,
            error = local.error,
            attemptIndex = local.attemptIndex,
            viewer = viewer,
            canUpdate = local.day?.canBeUpdatedBy(viewer, now) == true,
            isCheckingIn = local.isCheckingIn,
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

    /**
     * "Update Task": an employee and a site supervisor must be checked in first. The server
     * insists only for an employee; the Flutter app asks both.
     */
    fun update() {
        val day = local.value.day ?: return
        if (!state.value.canUpdate || local.value.isCheckingIn) return
        val type = sessionManager.state.value.user?.accountType
        if (type != AccountType.GUARD && type != AccountType.SITE_SUPERVISOR) {
            open(day)
            return
        }
        local.update { it.copy(isCheckingIn = true) }
        viewModelScope.launch {
            try {
                val checkedIn = home.isCheckedIn(time.now(), state.value.zone)
                if (checkedIn) {
                    open(day)
                } else {
                    messenger.show(uiText(R.string.to_change_task_status_please_ensure_you_have_checked_in), MessageKind.ERROR)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isCheckingIn = false) }
            }
        }
    }

    private fun open(day: TaskDay) {
        records.rememberDay(day)
        eventChannel.trySend(AssignedTaskDayEvent.OpenUpdate(dayId))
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
        val isCheckingIn: Boolean = false,
    )
}
