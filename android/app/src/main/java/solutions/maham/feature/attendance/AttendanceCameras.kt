package solutions.maham.feature.attendance

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import java.io.File

/**
 * The two camera views of a check-in, kept behind an interface so that the screens can be
 * drawn and driven in tests without a camera. The app's implementation is
 * `platform/CameraXAttendanceCameras`.
 */
interface AttendanceCameras {

    /**
     * Shows the back camera and reports the text of every QR code it reads while
     * [isScanning]; the same code is reported again for as long as it stays in view.
     *
     * @param onUnavailable the camera could not be opened.
     */
    @Composable
    fun QrScanner(
        isScanning: Boolean,
        torchOn: Boolean,
        onCode: (String) -> Unit,
        onUnavailable: () -> Unit,
        modifier: Modifier,
    )

    /**
     * Shows the front camera, or the only camera of a phone that has no front one. Once it is
     * running it attaches itself to [shutter]; a press saves one JPEG file and hands it to
     * [onPicture].
     *
     * @param onFailure the picture could not be taken or saved.
     * @param onUnavailable the camera could not be opened.
     */
    @Composable
    fun SelfieCamera(
        shutter: SelfieShutter,
        onPicture: (File) -> Unit,
        onFailure: () -> Unit,
        onUnavailable: () -> Unit,
        modifier: Modifier,
    )
}

/** The link between the shutter button, which the screen draws, and the camera behind it. */
@Stable
class SelfieShutter {

    private var take: (() -> Unit)? by mutableStateOf(null)

    /** False until the camera is running, and again from a press until the camera attaches anew. */
    val isReady: Boolean
        get() = take != null

    fun attach(take: () -> Unit) {
        this.take = take
    }

    fun detach() {
        take = null
    }

    /** Takes one picture. A second press before the camera is ready again does nothing. */
    fun press() {
        val action = take ?: return
        take = null
        action()
    }
}
