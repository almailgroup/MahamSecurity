package solutions.maham.feature.attendance

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.FakeAttendanceCameras
import solutions.maham.testing.ScreenTest

class AttendanceFlowContentTest : ScreenTest() {

    private val cameras = FakeAttendanceCameras()
    private val done = mutableListOf<String>()

    private val actions = AttendanceFlowActions(
        onBack = { done += "back" },
        onConfirm = { done += "confirm" },
        onCancel = { done += "cancel" },
        onCodeScanned = { done += "code($it)" },
        onToggleTorch = { done += "torch" },
        onRetryScan = { done += "retry" },
        onOpenCamera = { done += "openCamera" },
        onSelfieTaken = { done += "selfie(${it.name.substringAfterLast('.')})" },
        onCaptureFailed = { done += "captureFailed" },
        onRemoveSelfie = { done += "remove" },
        onSubmitSelfie = { done += "submit" },
        onOpenSettings = { done += "settings" },
        onDismissPermissionAlert = { done += "dismissAlert" },
    )

    private fun show(state: AttendanceFlowState, checkOutHint: Boolean = false) = compose.setContent {
        MahamTheme { AttendanceFlowContent(state, cameras, checkOutHint, actions) }
    }

    private fun button(text: String) = compose.onNode(hasText(text) and hasClickAction())

    private fun scan(step: AttendanceStep.Scan = AttendanceStep.Scan(camera = CameraAccess.GRANTED)) =
        AttendanceFlowState(step = step)

    private fun selfie(step: AttendanceStep.Selfie = AttendanceStep.Selfie()) = AttendanceFlowState(step = step)

    private fun picture(): File = File.createTempFile("selfie_", ".jpg").apply { deleteOnExit() }

    @Test
    fun `while it prepares, the screen carries the name the button had`() {
        show(AttendanceFlowState(), checkOutHint = true)

        compose.onNodeWithText(string(R.string.checkout)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.loading)).assertIsDisplayed()
    }

    @Test
    fun `the question for a check-in can be answered once the place is known`() {
        show(AttendanceFlowState(step = AttendanceStep.Question(isReady = true)))

        compose.onNodeWithText(string(R.string.are_you_sure_want_to_checkin)).assertIsDisplayed()
        button(string(R.string.checkin)).performClick()
        button(string(R.string.cancel)).performClick()

        assertEquals(listOf("confirm", "cancel"), done)
    }

    @Test
    fun `the question for a check-out asks about checking out`() {
        show(AttendanceFlowState(isCheckOut = true, step = AttendanceStep.Question(isReady = true)))

        compose.onNodeWithText(string(R.string.are_you_sure_want_to_checkout)).assertIsDisplayed()
        button(string(R.string.checkout)).assertIsDisplayed()
    }

    @Test
    fun `while the place is looked for, yes waits and cancel still works`() {
        show(AttendanceFlowState(step = AttendanceStep.Question(isReady = false)))

        compose.onNodeWithText(string(R.string.attendance_locating), substring = true).assertIsDisplayed()
        button(string(R.string.checkin)).performClick()
        assertTrue("a waiting yes does nothing", done.isEmpty())

        button(string(R.string.cancel)).assertIsEnabled().performClick()
        assertEquals(listOf("cancel"), done)
    }

    @Test
    fun `the scanner shows the hint, hands on what it reads and switches the torch`() {
        show(scan())

        compose.onNodeWithText(string(R.string.qr_scan_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.qr_scan_hint)).assertIsDisplayed()
        compose.onNodeWithTag(FakeAttendanceCameras.QR_SCANNER).assertIsDisplayed()

        compose.runOnIdle { assertTrue(cameras.scan("site-code")) }
        compose.onNodeWithContentDescription(string(R.string.attendance_flashlight_on)).performClick()

        assertEquals(listOf("code(site-code)", "torch"), done)
    }

    @Test
    fun `with the torch on, the button offers to switch it off and the camera is told`() {
        show(scan(AttendanceStep.Scan(camera = CameraAccess.GRANTED, torchOn = true)))

        compose.onNodeWithContentDescription(string(R.string.attendance_flashlight_off)).assertIsDisplayed()
        compose.runOnIdle { assertTrue(cameras.torchOn) }
    }

    @Test
    fun `while a site supervisor's scan is sent, the scanner waits and reads nothing`() {
        show(scan(AttendanceStep.Scan(camera = CameraAccess.GRANTED, isSubmitting = true)))

        compose.onNodeWithText(string(R.string.checking_in)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.attendance_flashlight_on)).assertDoesNotExist()
        compose.runOnIdle { assertFalse(cameras.isScanning) }
    }

    @Test
    fun `a refused scan shows the reason in place of the camera, with Try Again`() {
        show(scan(AttendanceStep.Scan(camera = CameraAccess.GRANTED, error = uiText("You are not within the site location."))))

        compose.onNodeWithText("You are not within the site location.").assertIsDisplayed()
        compose.onNodeWithTag(FakeAttendanceCameras.QR_SCANNER).assertDoesNotExist()
        button(string(R.string.try_again_button_label)).performClick()

        assertEquals(listOf("retry"), done)
    }

    @Test
    fun `without the camera permission the scanner says so and leads to the settings`() {
        show(scan(AttendanceStep.Scan(camera = CameraAccess.DENIED)))

        compose.onNodeWithText(string(R.string.camera_permission_required)).assertIsDisplayed()
        compose.onNodeWithTag(FakeAttendanceCameras.QR_SCANNER).assertDoesNotExist()
        button(string(R.string.open_settings_button_label)).performClick()

        assertEquals(listOf("settings"), done)
    }

    @Test
    fun `a camera that cannot be opened is said in place of the scanner`() {
        cameras.failsToOpen = true

        show(scan())

        compose.onNodeWithText(string(R.string.attendance_camera_unavailable)).assertIsDisplayed()
    }

    @Test
    fun `the selfie step explains itself, opens the camera and submits`() {
        show(selfie())

        compose.onNodeWithText(string(R.string.selfie_verification)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_description)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.tap_to_capture_selfie)).performClick()
        button(string(R.string.submit_verification)).performClick()

        assertEquals(listOf("openCamera", "submit"), done)
    }

    @Test
    fun `a taken selfie can be removed`() {
        show(selfie(AttendanceStep.Selfie(photo = picture())))

        compose.onNodeWithText(string(R.string.tap_to_capture_selfie)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.cancel)).performClick()

        assertEquals(listOf("remove"), done)
    }

    @Test
    fun `while the selfie is sent, it cannot be removed or sent again`() {
        show(selfie(AttendanceStep.Selfie(photo = picture(), isSubmitting = true)))

        compose.onNodeWithContentDescription(string(R.string.cancel)).assertIsNotEnabled()
        button(string(R.string.submit_verification)).performClick()

        assertTrue(done.isEmpty())
    }

    @Test
    fun `the selfie camera hands over the picture its shutter takes`() {
        show(selfie(AttendanceStep.Selfie(isCapturing = true)))

        compose.onNodeWithTag(FakeAttendanceCameras.SELFIE_CAMERA).assertIsDisplayed()
        compose.onNode(hasClickAction() and hasContentDescription(string(R.string.capture_selfie)))
            .performClick()

        assertEquals(listOf("selfie(jpg)"), done)
    }

    @Test
    fun `a selfie camera that cannot be opened says so and offers no shutter`() {
        cameras.failsToOpen = true

        show(selfie(AttendanceStep.Selfie(isCapturing = true)))

        compose.onNodeWithText(string(R.string.attendance_camera_unavailable)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.capture_selfie)).assertDoesNotExist()
    }

    @Test
    fun `a refused location permission is explained with a way to the settings`() {
        show(AttendanceFlowState(permissionAlert = PermissionAlert(FlowPermission.LOCATION, isPermanent = false)))

        compose.onNodeWithText(string(R.string.permission_denied_modal_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.permission_denied_description, string(R.string.location))).assertIsDisplayed()
        button(string(R.string.open_settings_button_label)).performClick()
        button(string(R.string.cancel)).performClick()

        assertEquals(listOf("settings", "dismissAlert"), done)
    }

    @Test
    fun `a camera permission that is refused for good is explained as such`() {
        show(selfie().copy(permissionAlert = PermissionAlert(FlowPermission.CAMERA, isPermanent = true)))

        compose.onNodeWithText(
            string(R.string.permission_permanently_denied_description, string(R.string.camera_permission_label)),
        ).assertIsDisplayed()
    }

    @Test
    fun `the steps draw in the dark, right to left and at twice the text size`() {
        var state by mutableStateOf(AttendanceFlowState(step = AttendanceStep.Question(isReady = false)))
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalLayoutDirection provides LayoutDirection.Rtl,
                LocalDensity provides Density(density.density, fontScale = 2f),
            ) {
                MahamTheme(darkTheme = true) { AttendanceFlowContent(state, cameras, checkOutHint = false, actions) }
            }
        }
        button(string(R.string.cancel)).assertIsDisplayed()

        state = scan()
        compose.onNodeWithText(string(R.string.qr_scan_hint)).assertIsDisplayed()

        state = scan(AttendanceStep.Scan(camera = CameraAccess.GRANTED, error = uiText("You are not within the site location.")))
        button(string(R.string.try_again_button_label)).performScrollTo().assertIsDisplayed()

        state = scan(AttendanceStep.Scan(camera = CameraAccess.DENIED))
        button(string(R.string.open_settings_button_label)).performScrollTo().assertIsDisplayed()

        state = selfie()
        compose.onNodeWithText(string(R.string.tap_to_capture_selfie)).performScrollTo().assertIsDisplayed()
        button(string(R.string.submit_verification)).assertIsDisplayed()

        state = selfie(AttendanceStep.Selfie(isCapturing = true))
        compose.onNodeWithContentDescription(string(R.string.capture_selfie)).assertIsDisplayed()
    }
}
