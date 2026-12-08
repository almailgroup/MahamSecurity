package solutions.maham.feature.attendance

import java.io.File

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
     * The site's QR code is being scanned, while the phone's place is looked for. There is no
     * "are you sure?" before it: nothing reaches the server until the selfie's last button,
     * which is named after the punch, and back leaves the scanner.
     */
    data class Scan(
        val camera: CameraAccess = CameraAccess.ASKING,
        val torchOn: Boolean = false,
    ) : AttendanceStep {
        /** The camera is looking for a code. */
        val isScanning: Boolean
            get() = camera == CameraAccess.GRANTED
    }

    /**
     * The selfie of a guard or a site supervisor. The front camera opens by itself when the
     * step begins; after the shot the picture is shown with the button that sends the punch.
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

    /**
     * The flow is over, with or without a punch; the screen below shows the outcome, and Home's
     * attendance card what stopped it.
     */
    data object Close : AttendanceFlowEvent
}

/** Whether the app may use the camera. */
fun interface CameraPermission {
    fun isGranted(): Boolean
}
