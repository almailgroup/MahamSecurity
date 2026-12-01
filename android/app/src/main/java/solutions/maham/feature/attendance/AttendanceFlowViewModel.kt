package solutions.maham.feature.attendance

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.attendance.DeviceDescription
import solutions.maham.core.attendance.Punch
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.attendance.PunchRules
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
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

/**
 * One check-in or check-out, from the button on Home to the server's answer.
 *
 * The steps are the Flutter app's: the checks (a guard's profile picture before a check-in, a
 * running schedule, location switched on and allowed), the question, the scan of the site's
 * QR code and then, for a guard, a selfie that is uploaded before the punch is sent. A site
 * supervisor's punch is sent straight from the scanner and carries no picture.
 *
 * Whether this is a check-in or a check-out follows the attendance as the server has it when
 * the flow starts, not what the button said.
 */
@HiltViewModel
class AttendanceFlowViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val home: HomeRepository,
    private val attendance: AttendanceRepository,
    private val uploads: UploadRepository,
    private val locator: DeviceLocator,
    private val camera: CameraPermission,
    private val device: DeviceDescription,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    private val mutableState = MutableStateFlow(AttendanceFlowState())

    val state: StateFlow<AttendanceFlowState> = mutableState.asStateFlow()

    private val eventChannel = Channel<AttendanceFlowEvent>(Channel.BUFFERED)

    val events: Flow<AttendanceFlowEvent> = eventChannel.receiveAsFlow()

    private var subject: Subject? = null

    /** Where the phone was when the user said yes. Its address and position go with the punch. */
    private var place: DevicePlace? = null
    private var qrKey: String? = null
    private var selfieDeadline: Instant? = null
    private var locating: Job? = null
    private var selfieTimer: Job? = null
    private var closed = false

    private val user: User?
        get() = sessionManager.state.value.user

    init {
        viewModelScope.launch { prepare() }
    }

    /** The system's location question has been answered. */
    fun onLocationPermissionAnswered(canAskAgain: Boolean) {
        if (mutableState.value.step != AttendanceStep.Preparing || subject == null) return
        if (locator.hasPermission()) {
            ask()
        } else {
            mutableState.update { it.copy(permissionAlert = PermissionAlert(FlowPermission.LOCATION, isPermanent = !canAskAgain)) }
        }
    }

    /** The system's camera question has been answered. */
    fun onCameraPermissionAnswered(canAskAgain: Boolean) {
        val granted = camera.isGranted()
        mutableState.update { current ->
            when (val step = current.step) {
                is AttendanceStep.Scan ->
                    current.copy(step = step.copy(camera = if (granted) CameraAccess.GRANTED else CameraAccess.DENIED))
                is AttendanceStep.Selfie -> when {
                    granted -> current.copy(step = step.copy(isCapturing = true))
                    else -> current.copy(permissionAlert = PermissionAlert(FlowPermission.CAMERA, isPermanent = !canAskAgain))
                }
                else -> current
            }
        }
    }

    /**
     * The alert about a refused permission was closed, by its button or without it. Without
     * the location there is no punch, so that ends the flow; the selfie step stays open.
     */
    fun dismissPermissionAlert() {
        val alert = mutableState.value.permissionAlert ?: return
        mutableState.update { it.copy(permissionAlert = null) }
        if (alert.permission == FlowPermission.LOCATION) close()
    }

    /** The screen is in front again; the user may have allowed the camera in the settings meanwhile. */
    fun onResume() {
        if (!camera.isGranted()) return
        updateScan { if (it.camera == CameraAccess.DENIED) it.copy(camera = CameraAccess.GRANTED) else it }
    }

    /** "Yes" to the question. */
    fun confirm() {
        val step = mutableState.value.step as? AttendanceStep.Question ?: return
        if (!step.isReady) return
        locating?.cancel()
        val granted = camera.isGranted()
        mutableState.update {
            it.copy(step = AttendanceStep.Scan(camera = if (granted) CameraAccess.GRANTED else CameraAccess.ASKING))
        }
        if (!granted) eventChannel.trySend(AttendanceFlowEvent.RequestCameraPermission)
    }

    /** "Cancel" on the question. */
    fun cancel() = close()

    fun toggleTorch() = updateScan { if (it.isScanning) it.copy(torchOn = !it.torchOn) else it }

    /** The camera has read a code. Further readings are ignored until this one is dealt with. */
    fun onCodeScanned(raw: String) {
        val step = mutableState.value.step as? AttendanceStep.Scan ?: return
        val code = raw.trim()
        if (!step.isScanning || code.isEmpty()) return
        val subject = subject ?: return
        val type = user?.accountType
        val tooSoon = PunchRules.scannedTooSoon(type, subject.status, time.now())

        if (PunchRules.takesSelfie(type)) {
            if (tooSoon) return refuse(R.string.you_already_checked_in_recently_please_wait_before_scanning_again)
            qrKey = code
            openSelfieWindow()
            mutableState.update { it.copy(step = AttendanceStep.Selfie()) }
        } else if (tooSoon) {
            updateScan {
                it.copy(error = uiText(R.string.you_already_checked_in_recently_please_wait_before_scanning_again))
            }
        } else {
            updateScan { it.copy(isSubmitting = true, torchOn = false) }
            viewModelScope.launch { submitScan(subject, code) }
        }
    }

    /** "Try again" after a refused scan: back to the camera. */
    fun retryScan() = updateScan { it.copy(error = null) }

    /** The box that takes the selfie was tapped. */
    fun openCamera() {
        val step = mutableState.value.step as? AttendanceStep.Selfie ?: return
        if (step.isSubmitting || step.isCapturing) return
        if (camera.isGranted()) {
            updateSelfie { it.copy(isCapturing = true) }
        } else {
            eventChannel.trySend(AttendanceFlowEvent.RequestCameraPermission)
        }
    }

    fun onSelfieTaken(photo: File) {
        val step = mutableState.value.step as? AttendanceStep.Selfie
        if (step == null || step.isSubmitting) {
            photo.delete()
            return
        }
        if (step.photo != photo) step.photo?.delete()
        updateSelfie { it.copy(photo = photo, isCapturing = false) }
    }

    /** The camera took no picture. */
    fun onCaptureFailed() {
        closeCamera()
        messenger.show(uiText(R.string.attendance_camera_unavailable), MessageKind.ERROR)
    }

    fun closeCamera() = updateSelfie { it.copy(isCapturing = false) }

    fun removeSelfie() {
        val step = mutableState.value.step as? AttendanceStep.Selfie ?: return
        if (step.isSubmitting) return
        step.photo?.delete()
        updateSelfie { it.copy(photo = null) }
    }

    /** "Submit verification": uploads the selfie and sends the punch. */
    fun submitSelfie() {
        val step = mutableState.value.step as? AttendanceStep.Selfie ?: return
        if (step.isSubmitting || step.isCapturing) return
        val photo = step.photo
        if (photo == null) {
            messenger.show(uiText(R.string.please_capture_your_selfie_first), MessageKind.ERROR)
            return
        }
        // The timer does not run while the phone sleeps; the clock does.
        if (selfieDeadline?.let { time.now() >= it } == true) return selfieWindowClosed()
        val subject = subject ?: return

        updateSelfie { it.copy(isSubmitting = true) }
        viewModelScope.launch {
            when (val outcome = submitSelfie(subject, photo)) {
                Outcome.Done -> {
                    photo.delete()
                    messenger.showSuccess(uiText(R.string.selfie_verification_submitted_successfully))
                    close()
                }
                is Outcome.Failed -> {
                    updateSelfie { it.copy(isSubmitting = false) }
                    outcome.message?.let { messenger.show(it, MessageKind.ERROR) }
                }
            }
        }
    }

    /** The back arrow, the back button or the back gesture. */
    fun onBack() {
        when (val step = mutableState.value.step) {
            is AttendanceStep.Selfie -> when {
                step.isCapturing -> closeCamera()
                // The punch is on its way; leaving now would hide its answer.
                step.isSubmitting -> Unit
                else -> close()
            }
            is AttendanceStep.Scan -> if (!step.isSubmitting) close()
            else -> close()
        }
    }

    override fun onCleared() {
        (mutableState.value.step as? AttendanceStep.Selfie)?.photo?.delete()
    }

    private suspend fun prepare() {
        val loaded = try {
            load()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
            return close()
        }
        subject = loaded
        val isCheckOut = loaded.status.isCheckedIn
        mutableState.update { it.copy(isCheckOut = isCheckOut) }

        when (PunchRules.blocker(user, isCheckOut, loaded.running, locator.isLocationServiceOn())) {
            PunchBlocker.PROFILE_IMAGE_MISSING -> refuse(R.string.please_upload_profile_image_first_to_check_in)
            PunchBlocker.NO_ACTIVE_SCHEDULE -> refuse(R.string.you_do_not_have_an_active_schedule_at_the_moment)
            PunchBlocker.LOCATION_OFF -> refuse(R.string.please_enable_location_services_in_settings)
            null -> if (locator.hasPermission()) ask() else eventChannel.trySend(AttendanceFlowEvent.RequestLocationPermission)
        }
    }

    // Yesterday is asked for too: a night shift that began then is still the open check-in.
    private suspend fun load(): Subject = coroutineScope {
        val zone = CompanyTime.zoneOf(user)
        val today = time.now().dayAt(zone)
        val running = async { home.runningSchedule() }
        val days = async { home.attendance(fromDate = today.minusDays(1).toString(), toDate = today.toString()) }
        // Today's schedules only say where the site is. Without them the server still checks the distance.
        val shifts = async {
            try {
                home.assignedShifts(fromDate = today.toString(), toDate = today.toString())
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                emptyList()
            }
        }
        Subject(running.await(), AttendanceStatus.of(days.await(), time.now(), zone), shifts.await())
    }

    /** Shows the question and looks for the phone's place, which the answer has to wait for. */
    private fun ask() {
        mutableState.update { it.copy(step = AttendanceStep.Question(isReady = false)) }
        locating?.cancel()
        locating = viewModelScope.launch {
            while (true) {
                val found = locator.currentPlace()
                if (found != null && !found.address?.fullAddress.isNullOrEmpty()) {
                    place = found
                    mutableState.update { current ->
                        if (current.step is AttendanceStep.Question) current.copy(step = AttendanceStep.Question(isReady = true)) else current
                    }
                    return@launch
                }
                delay(LOCATE_AGAIN_AFTER)
            }
        }
    }

    private suspend fun submitScan(subject: Subject, code: String) {
        val known = place
        val fresh = locator.currentPlace()
        val here = when {
            fresh == null -> known
            fresh.address == null -> fresh.copy(address = known?.address)
            else -> fresh
        }
        if (here == null) {
            return scanRefused(uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings))
        }
        place = here

        val punch = Punch(
            deviceInfo = device.describe(),
            position = here.position,
            address = here.address,
            reportedPosition = here.position,
            qrKey = code,
            selfieKey = null,
        )
        val failure = attempt { send(subject, punch) }
        if (failure != null) {
            // No text means the session has ended and the app is on its way to sign-in.
            val message = failure.toMessage() ?: return close()
            return scanRefused(message)
        }
        messenger.showSuccess(uiText(if (subject.status.isCheckedIn) R.string.attendance_recorded else R.string.qr_scan_success))
        close()
    }

    private fun scanRefused(message: UiText) = updateScan { it.copy(isSubmitting = false, error = message) }

    private suspend fun submitSelfie(subject: Subject, photo: File): Outcome {
        val known = place ?: return Outcome.Failed(LOCATION_NEEDED)
        val position = locator.currentPosition() ?: return Outcome.Failed(LOCATION_NEEDED)
        val site = PunchRules.siteLocation(subject.running, subject.shifts)
        if (!PunchRules.isWithinSite(position, site, subject.running.site?.allowedRadius)) {
            return Outcome.Failed(uiText(R.string.you_are_outside_the_allowed_site_location_radius_for_selfie))
        }

        var key = ""
        attempt { key = uploads.uploadImage(photo, SELFIE_TYPE, PunchRules.SELFIE_FOLDER) }?.let { failure ->
            return Outcome.Failed(
                when (failure) {
                    is ApiException.NoConnection, is ApiException.Timeout, is ApiException.SessionEnded -> failure.toMessage()
                    else -> uiText(R.string.unable_to_submit_selfie_please_retry)
                },
            )
        }

        val punch = Punch(
            deviceInfo = device.describe(),
            position = known.position,
            address = known.address,
            reportedPosition = position,
            qrKey = qrKey,
            selfieKey = key,
        )
        attempt { send(subject, punch) }?.let { return Outcome.Failed(it.toMessage()) }
        return Outcome.Done
    }

    private suspend fun send(subject: Subject, punch: Punch) {
        if (subject.status.isCheckedIn) {
            attendance.checkOut(subject.status.openPunchId.orEmpty(), punch)
        } else {
            attendance.checkIn(subject.running.id.orEmpty(), punch)
        }
    }

    private fun openSelfieWindow() {
        selfieDeadline = time.now() + PunchRules.SELFIE_WINDOW
        selfieTimer?.cancel()
        selfieTimer = viewModelScope.launch {
            delay(PunchRules.SELFIE_WINDOW)
            selfieWindowClosed()
        }
    }

    private fun selfieWindowClosed() {
        val step = mutableState.value.step as? AttendanceStep.Selfie ?: return
        if (step.isSubmitting) return
        refuse(R.string.selfie_verification_not_submitted_within15_minutes_marked_as_noncompliance)
    }

    /** Ends the flow with the reason, which shows over the screen below. */
    private fun refuse(@StringRes reason: Int) {
        messenger.show(uiText(reason), MessageKind.ERROR)
        close()
    }

    private fun close() {
        if (closed) return
        closed = true
        locating?.cancel()
        selfieTimer?.cancel()
        (mutableState.value.step as? AttendanceStep.Selfie)?.photo?.delete()
        eventChannel.trySend(AttendanceFlowEvent.Close)
    }

    /** Runs [request] and returns what went wrong, or null. */
    private suspend fun attempt(request: suspend () -> Unit): Throwable? = try {
        request()
        null
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        failure
    }

    private fun updateScan(change: (AttendanceStep.Scan) -> AttendanceStep.Scan) = mutableState.update { current ->
        (current.step as? AttendanceStep.Scan)?.let { current.copy(step = change(it)) } ?: current
    }

    private fun updateSelfie(change: (AttendanceStep.Selfie) -> AttendanceStep.Selfie) = mutableState.update { current ->
        (current.step as? AttendanceStep.Selfie)?.let { current.copy(step = change(it)) } ?: current
    }

    /** What the punch is about, as the server had it when the flow started. */
    private data class Subject(val running: RunningSchedule, val status: AttendanceStatus, val shifts: List<AssignedShift>)

    private sealed interface Outcome {
        data object Done : Outcome

        /** @property message null when there is nothing to say: the session has ended. */
        data class Failed(val message: UiText?) : Outcome
    }

    private companion object {
        val LOCATE_AGAIN_AFTER = 3.seconds
        const val SELFIE_TYPE = "image/jpeg"
        val LOCATION_NEEDED = uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings)
    }
}
