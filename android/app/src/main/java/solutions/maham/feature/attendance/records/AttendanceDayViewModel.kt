package solutions.maham.feature.attendance.records

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.attendance.ApprovalPending
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceDayRights
import solutions.maham.core.attendance.DayAction
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.attendance.sessions
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.AttendanceDayRoute

/**
 * The approval of a late check-in or an early check-out, while it is still open.
 *
 * @property canAnswer whether approve and reject are offered to the signed-in user.
 */
data class ApprovalProgress(val request: ApprovalRequest, val canAnswer: Boolean)

/**
 * One check-in of the day as the screen shows it.
 *
 * @property checkInApproval, [checkOutApproval] set while that approval is still on its way.
 * @property manualCheckInBy who entered the check-in time by hand, when it was; [manualCheckOutBy] likewise.
 */
data class AttendanceRecordUi(
    val punch: AttendancePunch,
    val checkInApproval: ApprovalProgress?,
    val checkOutApproval: ApprovalProgress?,
    val manualCheckInBy: String?,
    val manualCheckOutBy: String?,
    val canEdit: Boolean,
    val canDelete: Boolean,
)

/**
 * @property day the day, or null while the first load is running, after it failed, and when
 *   the server has no such day.
 * @property isLoading there is no day to show yet and the first load is running.
 * @property records the check-ins of the day in the order they were made.
 * @property action what the day ended with, when something was decided.
 * @property isRefreshing the day is on screen and a fresh copy is being loaded behind it.
 * @property error why there is nothing to show; null while [day] is set.
 * @property canAddManualEntry shows the way to add a manual entry to the day.
 * @property deleteAsked the check-in the user asked to remove; set while the question is open
 *   and until the removal is over.
 * @property isDeleting the removal of [deleteAsked] is running; nothing can be changed meanwhile.
 */
data class AttendanceDayUiState(
    val day: DailyAttendance? = null,
    val records: List<AttendanceRecordUi> = emptyList(),
    val action: DayAction? = null,
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false,
    val error: Throwable? = null,
    val canAddManualEntry: Boolean = false,
    val deleteAsked: String? = null,
    val isDeleting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * One day of an employee or a site supervisor: the hours, the outcome, the check-ins with
 * their pictures and places, and what still waits for an answer. A check-in can be removed
 * here; the other changes belong to the manual-entry and approval screens, after which the
 * day loads again.
 *
 * The day tapped in the list is shown at once and loaded again behind the scenes; if that
 * fails the list's copy stays, as in the Flutter app.
 */
@HiltViewModel(assistedFactory = AttendanceDayViewModel.Factory::class)
class AttendanceDayViewModel @AssistedInject constructor(
    @Assisted private val route: AttendanceDayRoute,
    private val repository: AttendanceRepository,
    sessionManager: SessionManager,
    private val opened: OpenedAttendanceDay,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val changes: AttendanceChanges,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: AttendanceDayRoute): AttendanceDayViewModel
    }

    private val loaded = MutableStateFlow(Loaded(day = opened.find(route.attendanceId), isLoading = true))

    val state: StateFlow<AttendanceDayUiState> = combine(loaded, sessionManager.state, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(loaded.value, sessionManager.state.value))

    private var loading: Job? = null

    // The last change of attendance this screen has caught up with.
    private var seenRevision = changes.revision.value

    init {
        refresh()
        // A manual entry or an approval answered on a screen above changes the day.
        viewModelScope.launch {
            changes.revision.collect { revision ->
                if (revision > seenRevision) {
                    seenRevision = revision
                    refresh()
                }
            }
        }
    }

    private fun describe(loaded: Loaded, session: SessionState): AttendanceDayUiState {
        val zone = CompanyTime.zoneOf(session.user)
        val day = loaded.day
            ?: return AttendanceDayUiState(isLoading = loaded.isLoading, error = loaded.error, zone = zone)
        val rights = AttendanceDayRights(Access.of(session), time.now().dayAt(zone), zone)
        // A manual time without a name of its own was entered through the day's manual entry.
        val dayEnteredBy = day.manualEntryRequestedByName ?: day.manualEntryAppliedByName
        return AttendanceDayUiState(
            day = day,
            records = day.sessions.map { punch ->
                AttendanceRecordUi(
                    punch = punch,
                    checkInApproval = progress(punch.checkInApprovalRequest, punch.checkInApprovalStatus, rights),
                    checkOutApproval = progress(punch.checkOutApprovalRequest, punch.checkOutApprovalStatus, rights),
                    manualCheckInBy = (punch.manualCheckInByName ?: dayEnteredBy).takeIf { punch.manualCheckIn == true },
                    manualCheckOutBy = (punch.manualCheckOutByName ?: dayEnteredBy).takeIf { punch.manualCheckOut == true },
                    canEdit = rights.canEdit(day, punch),
                    canDelete = rights.canDelete(day, punch),
                )
            },
            action = DayAction.ofDay(day),
            isRefreshing = loaded.isLoading,
            canAddManualEntry = rights.canAddManualEntry(day),
            deleteAsked = loaded.deleteAsked,
            isDeleting = loaded.isDeleting,
            zone = zone,
        )
    }

    private fun progress(request: ApprovalRequest?, topLevelStatus: ApprovalStatus?, rights: AttendanceDayRights): ApprovalProgress? {
        if (request == null || !ApprovalPending.isInProgress(request, topLevelStatus)) return null
        return ApprovalProgress(request, canAnswer = rights.canAnswer(request))
    }

    /** The address of a stored picture (a profile image, a selfie), or null when there is none. */
    fun mediaUrl(path: String?): String? = mediaUrls.pictureUrl(path)

    /** Loads the day again: after a change made on another screen, and to retry a failed first load. */
    fun refresh() {
        loading?.cancel()
        loaded.update { it.copy(isLoading = true, error = null) }
        loading = viewModelScope.launch {
            val fresh = try {
                repository.day(route.attendanceId).takeUnless { it.id.isNullOrEmpty() }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                loaded.update { it.copy(isLoading = false, error = failure.takeIf { _ -> it.day == null }) }
                return@launch
            }
            // The manual entry form opens on the day as it is now.
            fresh?.let(opened::remember)
            loaded.update { it.copy(day = fresh ?: it.day, isLoading = false) }
        }
    }

    /** Asks whether to remove the check-in [recordId]. Only one that [AttendanceRecordUi.canDelete]. */
    fun askToDelete(recordId: String) {
        if (loaded.value.isDeleting || state.value.records.none { it.punch.id == recordId && it.canDelete }) return
        loaded.update { it.copy(deleteAsked = recordId) }
    }

    fun cancelDelete() {
        if (loaded.value.isDeleting) return
        loaded.update { it.copy(deleteAsked = null) }
    }

    /**
     * Removes the check-in the user was asked about, then loads the day again and says so, as
     * the Flutter screen does. The question stays open until the removal is over.
     */
    fun confirmDelete() {
        val now = loaded.value
        val recordId = now.deleteAsked ?: return
        if (now.isDeleting) return
        loading?.cancel()
        loaded.update { it.copy(isDeleting = true, isLoading = false) }
        viewModelScope.launch {
            try {
                repository.deleteRecord(recordId)
                // Removed, even if the day cannot be loaded again: the list has to show it. The
                // day itself is loaded just below, not a second time for its own change.
                changes.recordChange()
                seenRevision = changes.revision.value
                val fresh = repository.day(route.attendanceId).takeUnless { it.id.isNullOrEmpty() }
                fresh?.let(opened::remember)
                loaded.update { it.copy(day = fresh ?: it.day) }
                messenger.showSuccess(uiText(R.string.attendance_deleted_successfully))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                loaded.update { it.copy(isDeleting = false, deleteAsked = null) }
            }
        }
    }

    private data class Loaded(
        val day: DailyAttendance?,
        val isLoading: Boolean = false,
        val error: Throwable? = null,
        val deleteAsked: String? = null,
        val isDeleting: Boolean = false,
    )
}
