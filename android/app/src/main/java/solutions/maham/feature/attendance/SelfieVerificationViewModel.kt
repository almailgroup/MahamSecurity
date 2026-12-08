package solutions.maham.feature.attendance

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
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
import solutions.maham.core.attendance.PunchRules
import solutions.maham.core.attendance.SelfieReasonError
import solutions.maham.core.attendance.SelfieVerificationRequest
import solutions.maham.core.attendance.SelfieVerificationRules
import solutions.maham.core.attendance.SelfieVerificationTarget
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.SelfieVerificationRoute

/**
 * The selfie screen as a notification opens it.
 *
 * @property mayUse the account takes attendance selfies; anybody else sees the access-denied view.
 * @property requiresReason the warning: a reason goes with the selfie, or alone.
 * @property offersUnableNow a reminder that may be answered with a reason in place of the selfie.
 * @property isUnableNow the guard ticked "Unable to upload selfie right now".
 * @property showsWarning the warning's notice, shown once when the screen opens.
 * @property reasonError what is wrong with the reason; shown from the first attempt to send on.
 * @property photo the picture taken, until it is sent or removed.
 * @property isCapturing the front camera is open.
 */
data class SelfieVerificationUiState(
    val mayUse: Boolean = true,
    val requiresReason: Boolean = false,
    val offersUnableNow: Boolean = false,
    val isUnableNow: Boolean = false,
    val showsWarning: Boolean = false,
    val reasonError: SelfieReasonError? = null,
    val photo: File? = null,
    val isCapturing: Boolean = false,
    val isSubmitting: Boolean = false,
    val permissionAlert: PermissionAlert? = null,
) {
    val showsReason: Boolean
        get() = requiresReason || isUnableNow

    val showsPhoto: Boolean
        get() = !isUnableNow
}

/** What the screen has to do once, outside its state. */
sealed interface SelfieVerificationEvent {
    data object RequestCameraPermission : SelfieVerificationEvent

    data object RequestLocationPermission : SelfieVerificationEvent

    /** The selfie or the reason was sent; the screen goes back to where it was opened from. */
    data object Close : SelfieVerificationEvent
}

/**
 * The selfie a notification asks for during a shift (selfie reminder, its warning, attendance
 * alert), for a guard and a site supervisor. Which request it becomes is decided by
 * [SelfieVerificationRules]; the camera, the storage of the photo and the site's radius are
 * those of the check-in selfie.
 *
 * The open check-in and the site's place are read when the screen opens, as the Flutter screen
 * reads them; a failure there only leaves the check to the server.
 */
@HiltViewModel(assistedFactory = SelfieVerificationViewModel.Factory::class)
class SelfieVerificationViewModel @AssistedInject constructor(
    @Assisted private val route: SelfieVerificationRoute,
    sessionManager: SessionManager,
    private val home: HomeRepository,
    private val attendance: AttendanceRepository,
    private val uploads: UploadRepository,
    private val locator: DeviceLocator,
    private val camera: CameraPermission,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: SelfieVerificationRoute): SelfieVerificationViewModel
    }

    private val user = sessionManager.state.value.user
    private val accountType: AccountType? = user?.accountType
    private val reminderId = SelfieVerificationRules.reminderId(accountType, route.selfieReminderId)
    private val requiresReason = SelfieVerificationRules.requiresReason(reminderId, route.isWarning)
    private val offersUnableNow = SelfieVerificationRules.offersUnableNow(reminderId, route.isWarning)

    /** The reason field, shown for the warning and when the guard cannot take a selfie now. */
    val reason = TextFieldState()

    private val form = MutableStateFlow(
        Form(showsWarning = requiresReason && SelfieVerificationRules.mayUse(accountType)),
    )

    val state: StateFlow<SelfieVerificationUiState> =
        combine(snapshotFlow { reason.text.toString() }, form, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(reason.text.toString(), form.value))

    private val eventChannel = Channel<SelfieVerificationEvent>(Channel.BUFFERED)

    val events: Flow<SelfieVerificationEvent> = eventChannel.receiveAsFlow()

    private val shift: Deferred<Shift> = viewModelScope.async { loadShift() }

    private fun describe(reasonText: String, form: Form) = SelfieVerificationUiState(
        mayUse = SelfieVerificationRules.mayUse(accountType),
        requiresReason = requiresReason,
        offersUnableNow = offersUnableNow,
        isUnableNow = form.isUnableNow,
        showsWarning = form.showsWarning,
        reasonError = if (form.triedSubmitting && (requiresReason || form.isUnableNow)) {
            SelfieVerificationRules.reasonError(reasonText)
        } else {
            null
        },
        photo = form.photo,
        isCapturing = form.isCapturing,
        isSubmitting = form.isSubmitting,
        permissionAlert = form.permissionAlert,
    )

    fun dismissWarning() = form.update { it.copy(showsWarning = false) }

    /** Ticks or clears "Unable to upload selfie right now". */
    fun setUnableNow(unable: Boolean) {
        if (!offersUnableNow || form.value.isSubmitting) return
        form.update { it.copy(isUnableNow = unable) }
    }

    /** The box that takes the selfie was tapped. */
    fun openCamera() {
        val now = form.value
        if (now.isSubmitting || now.isCapturing || now.isUnableNow) return
        if (camera.isGranted()) {
            form.update { it.copy(isCapturing = true) }
        } else {
            eventChannel.trySend(SelfieVerificationEvent.RequestCameraPermission)
        }
    }

    /** The system's camera question has been answered. */
    fun onCameraPermissionAnswered(canAskAgain: Boolean) {
        if (camera.isGranted()) {
            form.update { it.copy(isCapturing = true) }
        } else {
            form.update { it.copy(permissionAlert = PermissionAlert(FlowPermission.CAMERA, isPermanent = !canAskAgain)) }
        }
    }

    /** The system's location question has been answered; with the permission the sending goes on. */
    fun onLocationPermissionAnswered(canAskAgain: Boolean) {
        if (locator.hasPermission()) {
            submit()
        } else {
            form.update { it.copy(permissionAlert = PermissionAlert(FlowPermission.LOCATION, isPermanent = !canAskAgain)) }
        }
    }

    fun dismissPermissionAlert() = form.update { it.copy(permissionAlert = null) }

    fun onSelfieTaken(photo: File) {
        val now = form.value
        if (now.isSubmitting) {
            photo.delete()
            return
        }
        if (now.photo != photo) now.photo?.delete()
        form.update { it.copy(photo = photo, isCapturing = false) }
    }

    /** The camera took no picture. */
    fun onCaptureFailed() {
        closeCamera()
        messenger.show(uiText(R.string.attendance_camera_unavailable), MessageKind.ERROR)
    }

    fun closeCamera() = form.update { it.copy(isCapturing = false) }

    fun removeSelfie() {
        val now = form.value
        if (now.isSubmitting) return
        now.photo?.delete()
        form.update { it.copy(photo = null) }
    }

    /** The back arrow, the back button or the back gesture. */
    fun onBack() {
        val now = form.value
        when {
            now.isCapturing -> closeCamera()
            // The selfie is on its way; leaving now would hide the server's answer.
            now.isSubmitting -> Unit
            else -> eventChannel.trySend(SelfieVerificationEvent.Close)
        }
    }

    /** "Submit Verification": the selfie, the reason, or both, as the screen holds them. */
    fun submit() {
        val now = state.value
        if (!now.mayUse || now.isSubmitting || now.isCapturing) return
        val sendsReason = now.showsReason
        if (sendsReason) {
            form.update { it.copy(triedSubmitting = true) }
            if (SelfieVerificationRules.reasonError(reason.text.toString()) != null) return
        }
        val photo = if (now.isUnableNow) null else now.photo
        if (photo == null && !(sendsReason && reminderId != null)) {
            messenger.show(uiText(R.string.please_capture_your_selfie_first), MessageKind.ERROR)
            return
        }
        if (photo != null && !locator.hasPermission()) {
            eventChannel.trySend(SelfieVerificationEvent.RequestLocationPermission)
            return
        }

        val reasonText = if (sendsReason) reason.text.toString().trim() else null
        form.update { it.copy(isSubmitting = true) }
        viewModelScope.launch {
            when (val outcome = send(photo, reasonText)) {
                Outcome.Done -> {
                    photo?.delete()
                    form.update { it.copy(photo = null, isSubmitting = false) }
                    messenger.showSuccess(
                        uiText(if (photo == null) R.string.selfie_reminder_reason_submitted else R.string.selfie_verification_submitted_successfully),
                    )
                    eventChannel.send(SelfieVerificationEvent.Close)
                }
                is Outcome.Failed -> {
                    form.update { it.copy(isSubmitting = false) }
                    outcome.message?.let { messenger.show(it, MessageKind.ERROR) }
                }
            }
        }
    }

    override fun onCleared() {
        form.value.photo?.delete()
    }

    private suspend fun send(photo: File?, reasonText: String?): Outcome {
        val shift = shift.await()
        val target = SelfieVerificationRules.target(reminderId, route.attendanceId, shift.openAttendanceId)
            ?: return Outcome.Failed(uiText(R.string.selfie_verification_not_checked_in))

        val request = if (photo == null) {
            // Only a reminder is answered with a reason alone; submit() lets nothing else through.
            SelfieVerificationRequest.Reminder((target as SelfieVerificationTarget.Reminder).reminderId, reason = reasonText)
        } else {
            val position = locator.currentPosition() ?: return Outcome.Failed(SELFIE_LOCATION_NEEDED)
            if (!shift.allows(position)) {
                return Outcome.Failed(uiText(R.string.you_are_outside_the_allowed_site_location_radius_for_selfie))
            }
            val key = try {
                uploads.uploadSelfie(photo)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                return Outcome.Failed(selfieUploadFailure(failure))
            }
            when (target) {
                is SelfieVerificationTarget.Reminder -> SelfieVerificationRequest.Reminder(target.reminderId, key, position, reasonText)
                is SelfieVerificationTarget.Visit -> SelfieVerificationRequest.Visit(target.attendanceId, key, position)
            }
        }

        return try {
            attendance.verifySelfie(request)
            Outcome.Done
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            Outcome.Failed(failure.toMessage())
        }
    }

    // Yesterday is asked for too: a night shift that began then is still the open check-in.
    private suspend fun loadShift(): Shift = coroutineScope {
        if (!SelfieVerificationRules.mayUse(accountType)) return@coroutineScope Shift()
        val zone = CompanyTime.zoneOf(user)
        val today = time.now().dayAt(zone)
        val running = async { orNull { home.runningSchedule() } }
        val open = async {
            orNull { home.attendance(fromDate = today.minusDays(1).toString(), toDate = today.toString()) }
                ?.let { AttendanceStatus.of(it, time.now(), zone).openPunchId }
        }
        val shifts = async { orNull { home.assignedShifts(fromDate = today.toString(), toDate = today.toString()) }.orEmpty() }
        Shift(running.await(), shifts.await(), open.await())
    }

    private suspend fun <T> orNull(request: suspend () -> T): T? = try {
        request()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }

    /**
     * What the screen read about the shift when it opened.
     *
     * @property openAttendanceId the check-in that has no check-out yet.
     */
    private data class Shift(
        val running: RunningSchedule? = null,
        val shifts: List<AssignedShift> = emptyList(),
        val openAttendanceId: String? = null,
    ) {
        /** The radius test of the check-in selfie; without the schedule it is left to the server. */
        fun allows(position: DevicePosition): Boolean {
            val schedule = running ?: return true
            return PunchRules.isWithinSite(position, PunchRules.siteLocation(schedule, shifts), schedule.site?.allowedRadius)
        }
    }

    private data class Form(
        val isUnableNow: Boolean = false,
        val showsWarning: Boolean = false,
        val triedSubmitting: Boolean = false,
        val photo: File? = null,
        val isCapturing: Boolean = false,
        val isSubmitting: Boolean = false,
        val permissionAlert: PermissionAlert? = null,
    )

    private sealed interface Outcome {
        data object Done : Outcome

        /** @property message null when there is nothing to say: the session has ended. */
        data class Failed(val message: UiText?) : Outcome
    }
}
