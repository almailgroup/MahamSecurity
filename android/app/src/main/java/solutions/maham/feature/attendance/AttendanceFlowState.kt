package solutions.maham.feature.attendance

import java.io.File
import solutions.maham.designsystem.text.UiText

/**
 * A check-in or a check-out in progress.
 *
 * @property isCheckOut what the flow is doing, known once [step] has left [AttendanceStep.Preparing].
 * @property permissionAlert the user has refused a permission the flow cannot do without.
 */
data class AttendanceFlowState(
    val isCheckOut: Boolean = false,
    val step: AttendanceStep = AttendanceStep.Preparing,
    val permissionAlert: PermissionAlert? = null,
)

sealed interface AttendanceStep {

    /** Reading the schedule and the attendance, and checking that the punch may start. */
    data object Preparing : AttendanceStep

    /**
     * "Are you sure?"
     *
     * @property isReady the phone's place is known; until then the answer cannot be yes.
     */
    data class Question(val isReady: Boolean = false) : AttendanceStep

    /**
     * The site's QR code is being scanned.
     *
     * @property isSubmitting a site supervisor's scan is on its way to the server.
     * @property error why a site supervisor's scan was refused; shown in place of the camera.
     */
    data class Scan(
        val camera: CameraAccess = CameraAccess.ASKING,
        val torchOn: Boolean = false,
        val isSubmitting: Boolean = false,
        val error: UiText? = null,
    ) : AttendanceStep {
        /** The camera is looking for a code. */
        val isScanning: Boolean
            get() = camera == CameraAccess.GRANTED && !isSubmitting && error == null
    }

    /**
     * A guard's selfie.
     *
     * @property photo the picture taken, until it is sent or removed.
     * @property isCapturing the front camera is open.
     */
    data class Selfie(
        val photo: File? = null,
        val isCapturing: Boolean = false,
        val isSubmitting: Boolean = false,
    ) : AttendanceStep
}

enum class CameraAccess {
    /** The system is asking the user. */
    ASKING,
    GRANTED,
    DENIED,
}

enum class FlowPermission { LOCATION, CAMERA }

/** @property isPermanent the system will not ask again; only the settings can change the answer. */
data class PermissionAlert(val permission: FlowPermission, val isPermanent: Boolean)

/** What the screen has to do once, outside its state. */
sealed interface AttendanceFlowEvent {
    data object RequestLocationPermission : AttendanceFlowEvent

    data object RequestCameraPermission : AttendanceFlowEvent

    /** The flow is over, with or without a punch; the screen below shows the outcome. */
    data object Close : AttendanceFlowEvent
}

/** Whether the app may use the camera. */
fun interface CameraPermission {
    fun isGranted(): Boolean
}
