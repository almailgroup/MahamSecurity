package solutions.maham.feature.attendance

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import java.io.File
import solutions.maham.R
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

// The camera picture is dark whatever the theme, so what lies on it is always light.
private val OnCamera = Color.White
private val CameraScrim = Color.Black.copy(alpha = 0.55f)

/** The scan of the site's QR code, left with the first code read. */
@Composable
internal fun ScanScreen(
    step: AttendanceStep.Scan,
    cameras: AttendanceCameras,
    onBack: () -> Unit,
    onCode: (String) -> Unit,
    onToggleTorch: () -> Unit,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var cameraFailed by remember { mutableStateOf(false) }
    val showsCamera = step.camera == CameraAccess.GRANTED && !cameraFailed

    MahamScreen(
        title = stringResource(R.string.qr_scan_title),
        onBack = onBack,
        modifier = modifier,
        actions = {
            if (showsCamera) {
                TopBarAction(
                    icon = painterResource(if (step.torchOn) R.drawable.ic_flashlight_off else R.drawable.ic_flashlight_on),
                    label = stringResource(if (step.torchOn) R.string.attendance_flashlight_off else R.string.attendance_flashlight_on),
                    onClick = onToggleTorch,
                )
            }
        },
    ) { padding ->
        val body = Modifier.padding(padding).fillMaxSize()
        when {
            step.camera == CameraAccess.DENIED -> ScanNotice(
                icon = painterResource(R.drawable.ic_camera),
                message = stringResource(R.string.camera_permission_required),
                modifier = body,
            ) {
                SecondaryButton(
                    text = stringResource(R.string.open_settings_button_label),
                    onClick = onOpenSettings,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            cameraFailed -> ScanNotice(
                icon = painterResource(R.drawable.ic_camera),
                message = stringResource(R.string.attendance_camera_unavailable),
                modifier = body,
            )
            step.camera == CameraAccess.ASKING -> Box(body.background(Color.Black))
            else -> Box(body.background(Color.Black)) {
                cameras.QrScanner(
                    isScanning = step.isScanning,
                    torchOn = step.torchOn,
                    onCode = onCode,
                    onUnavailable = { cameraFailed = true },
                    modifier = Modifier.fillMaxSize(),
                )
                ScanFrame(Modifier.fillMaxSize())
                ScanHint(Modifier.align(Alignment.BottomCenter))
            }
        }
    }
}

/** Dims everything but a square in the middle, where the code belongs. */
@Composable
internal fun ScanFrame(modifier: Modifier = Modifier) {
    // Offscreen, so that clearing the square cuts through the dimming only, not the camera below.
    Canvas(modifier.graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }) {
        val side = minOf(size.width, size.height) * 0.7f
        val topLeft = Offset((size.width - side) / 2, (size.height - side) * 0.4f)
        val corner = CornerRadius(16.dp.toPx())
        drawRect(CameraScrim)
        drawRoundRect(Color.Transparent, topLeft, Size(side, side), corner, blendMode = BlendMode.Clear)
        drawRoundRect(OnCamera, topLeft, Size(side, side), corner, style = Stroke(width = 3.dp.toPx()))
    }
}

@Composable
private fun ScanHint(modifier: Modifier = Modifier) {
    Text(
        text = stringResource(R.string.qr_scan_hint),
        modifier = modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.xLarge),
        color = OnCamera,
        style = MaterialTheme.typography.bodyMedium,
        textAlign = TextAlign.Center,
    )
}

/** What the scan screen shows in place of the camera: why there is no camera. */
@Composable
internal fun ScanNotice(
    icon: Painter,
    message: String,
    modifier: Modifier = Modifier,
    action: (@Composable () -> Unit)? = null,
) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(Spacing.xLarge),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier.size(88.dp).background(colors.secondaryContainer, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                painter = icon,
                contentDescription = null,
                modifier = Modifier.size(44.dp),
                tint = colors.onSecondaryContainer,
            )
        }
        Spacer(Modifier.height(Spacing.xLarge))
        Text(
            text = message,
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
            color = colors.onBackground,
            style = MaterialTheme.typography.bodyLarge,
            textAlign = TextAlign.Center,
        )
        if (action != null) {
            Spacer(Modifier.height(Spacing.xxLarge))
            Box(Modifier.widthIn(max = Sizes.contentMaxWidth)) { action() }
        }
    }
}

/** The selfie step: take the picture, look at it, send it. */
@Composable
internal fun SelfieScreen(
    step: AttendanceStep.Selfie,
    submitLabel: String,
    onBack: () -> Unit,
    onOpenCamera: () -> Unit,
    onRemove: () -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    SelfieScreen(
        photo = step.photo,
        isSubmitting = step.isSubmitting,
        submitLabel = submitLabel,
        onBack = onBack,
        onOpenCamera = onOpenCamera,
        onRemove = onRemove,
        onSubmit = onSubmit,
        modifier = modifier,
    )
}

/**
 * The screen of every attendance selfie: what it is for, the box that takes and shows the
 * picture, and the button that sends it pinned to the foot.
 *
 * @param submitLabel the button's word: what it does, such as "Check-in", or "Submit Verification".
 * @param notice what must be read first, above the introduction, such as a warning.
 * @param introduction the first words on the screen.
 * @param details what comes between the introduction and the picture, such as a reason.
 * @param showsPhoto false when no picture is sent, as when a reason stands in for it.
 */
@Composable
internal fun SelfieScreen(
    photo: File?,
    isSubmitting: Boolean,
    submitLabel: String,
    onBack: () -> Unit,
    onOpenCamera: () -> Unit,
    onRemove: () -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
    notice: (@Composable () -> Unit)? = null,
    introduction: String = stringResource(R.string.selfie_description),
    showsPhoto: Boolean = true,
    details: @Composable ColumnScope.() -> Unit = {},
) {
    MahamScreen(
        title = stringResource(R.string.selfie_verification),
        onBack = onBack,
        modifier = modifier,
        bottomBar = {
            BottomActionBar(Modifier.imePadding()) {
                KeyActionButton(
                    text = submitLabel,
                    icon = painterResource(R.drawable.ic_tick),
                    onClick = onSubmit,
                    loading = isSubmitting,
                )
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .consumeWindowInsets(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            if (notice != null) Box(Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth()) { notice() }
            Text(
                text = introduction,
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                style = MaterialTheme.typography.bodyMedium,
            )
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Spacing.normal),
                content = details,
            )
            if (showsPhoto) {
                SelfieBox(
                    photo = photo,
                    enabled = !isSubmitting,
                    onOpenCamera = onOpenCamera,
                    onRemove = onRemove,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().aspectRatio(3f / 4f),
                )
            }
        }
    }
}

@Composable
private fun SelfieBox(photo: File?, enabled: Boolean, onOpenCamera: () -> Unit, onRemove: () -> Unit, modifier: Modifier = Modifier) {
    val colors = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.medium
    Box(
        modifier = modifier
            .clip(shape)
            .border(BorderStroke(1.dp, colors.outline), shape)
            .clickable(
                enabled = enabled,
                onClickLabel = stringResource(R.string.capture_selfie),
                role = Role.Button,
                onClick = onOpenCamera,
            ),
        contentAlignment = Alignment.Center,
    ) {
        if (photo == null) {
            Column(
                modifier = Modifier.padding(Spacing.normal),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(Spacing.small),
            ) {
                Icon(painterResource(R.drawable.ic_camera), contentDescription = null, modifier = Modifier.size(48.dp))
                Text(
                    text = stringResource(R.string.tap_to_capture_selfie),
                    style = MaterialTheme.typography.bodyMedium,
                    textAlign = TextAlign.Center,
                )
            }
        } else {
            AsyncImage(
                model = photo,
                contentDescription = stringResource(R.string.selfie_verification),
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop,
            )
            // Tapping the picture takes another; this only clears it.
            MahamIconButton(
                icon = painterResource(R.drawable.ic_close_circle),
                contentDescription = stringResource(R.string.cancel),
                onClick = onRemove,
                modifier = Modifier.align(Alignment.TopEnd).padding(Spacing.small).background(CameraScrim, CircleShape),
                enabled = enabled,
                tint = OnCamera,
            )
        }
    }
}

/** The front camera, with the button that takes the picture across the foot of the screen. */
@Composable
internal fun SelfieCaptureScreen(
    cameras: AttendanceCameras,
    onBack: () -> Unit,
    onPicture: (File) -> Unit,
    onFailure: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shutter = remember { SelfieShutter() }
    var cameraFailed by remember { mutableStateOf(false) }

    val captureLabel = stringResource(R.string.capture_selfie)
    MahamScreen(
        title = captureLabel,
        onBack = onBack,
        modifier = modifier,
        bottomBar = {
            if (!cameraFailed) {
                BottomActionBar {
                    KeyActionButton(
                        text = captureLabel,
                        icon = painterResource(R.drawable.ic_camera),
                        onClick = shutter::press,
                        modifier = Modifier.semantics { contentDescription = captureLabel },
                        enabled = shutter.isReady,
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.padding(padding).fillMaxSize().background(Color.Black), contentAlignment = Alignment.Center) {
            if (cameraFailed) {
                Text(
                    text = stringResource(R.string.attendance_camera_unavailable),
                    modifier = Modifier.verticalScroll(rememberScrollState()).padding(Spacing.xLarge),
                    color = OnCamera,
                    style = MaterialTheme.typography.bodyLarge,
                    textAlign = TextAlign.Center,
                )
            } else {
                cameras.SelfieCamera(
                    shutter = shutter,
                    onPicture = onPicture,
                    onFailure = onFailure,
                    onUnavailable = { cameraFailed = true },
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }
    }
}

