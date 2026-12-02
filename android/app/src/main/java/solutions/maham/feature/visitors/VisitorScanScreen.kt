package solutions.maham.feature.visitors

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.attendance.AttendanceCameras
import solutions.maham.feature.attendance.CameraAccess
import solutions.maham.feature.attendance.ScanFrame
import solutions.maham.feature.attendance.ScanNotice
import solutions.maham.platform.openAppSettings

/** "Scan Visitor QR Code", then "Confirm Visitor Scan" with the location. */
@Composable
internal fun VisitorScanScreen(
    viewModel: VisitorScanViewModel,
    cameras: AttendanceCameras,
    onBack: () -> Unit,
    onScanned: (visitorId: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var cameraFailed by remember { mutableStateOf(false) }
    val askForCamera = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        viewModel.onCameraPermissionAnswered()
    }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                VisitorScanEvent.RequestCameraPermission -> askForCamera.launch(Manifest.permission.CAMERA)
                is VisitorScanEvent.Scanned -> onScanned(event.visitorId)
                VisitorScanEvent.Close -> onBack()
            }
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.onResume() }

    val showsCamera = state.camera == CameraAccess.GRANTED && !cameraFailed
    MahamScreen(
        title = stringResource(R.string.visitor_qr_scan_title),
        onBack = onBack,
        actions = {
            if (showsCamera && state.isScanning) {
                IconButton(onClick = viewModel::toggleTorch) {
                    Icon(
                        painter = painterResource(if (state.torchOn) R.drawable.ic_flashlight_off else R.drawable.ic_flashlight_on),
                        contentDescription = stringResource(if (state.torchOn) R.string.attendance_flashlight_off else R.string.attendance_flashlight_on),
                    )
                }
            }
        },
    ) { padding ->
        val body = Modifier.padding(padding).fillMaxSize()
        when {
            state.camera == CameraAccess.DENIED -> ScanNotice(
                icon = painterResource(R.drawable.ic_camera),
                message = stringResource(R.string.camera_permission_required),
                modifier = body,
            ) {
                SecondaryButton(
                    text = stringResource(R.string.open_settings_button_label),
                    onClick = { context.openAppSettings() },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            cameraFailed -> ScanNotice(
                icon = painterResource(R.drawable.ic_camera),
                message = stringResource(R.string.attendance_camera_unavailable),
                modifier = body,
            )
            state.camera == CameraAccess.ASKING -> Box(body.background(Color.Black))
            else -> Box(body.background(Color.Black)) {
                cameras.QrScanner(
                    isScanning = state.isScanning,
                    torchOn = state.torchOn,
                    onCode = viewModel::onCodeScanned,
                    onUnavailable = { cameraFailed = true },
                    modifier = Modifier.fillMaxSize(),
                )
                ScanFrame(Modifier.fillMaxSize())
                Text(
                    text = stringResource(R.string.visitor_qr_scan_hint),
                    modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(Spacing.xLarge),
                    color = Color.White,
                    style = MaterialTheme.typography.bodyMedium,
                    textAlign = TextAlign.Center,
                )
            }
        }
    }

    state.code?.let { code -> LocationSheet(code = code, state = state, viewModel = viewModel) }
}

/** "Confirm Visitor Scan": the visitor read from the pass and where they are now. */
@Composable
private fun LocationSheet(code: String, state: VisitorScanUiState, viewModel: VisitorScanViewModel) {
    MahamBottomSheet(onDismiss = viewModel::cancel, title = stringResource(R.string.visitor_scan_confirm_title)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Column {
                Text(
                    text = "${stringResource(R.string.visitor_id_label)} (${stringResource(R.string.optional)})",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(code, style = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr))
            }
            MahamTextField(
                state = viewModel.location,
                label = "${stringResource(R.string.location)} *",
                placeholder = stringResource(R.string.enter_visitor_location),
                error = if (state.locationMissing) stringResource(R.string.location_required) else null,
                lineLimits = TextFieldLineLimits.SingleLine,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                onKeyboardAction = { viewModel.submit() },
            )
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                SecondaryButton(
                    text = stringResource(R.string.cancel),
                    onClick = viewModel::cancel,
                    enabled = !state.isSubmitting,
                    modifier = Modifier.weight(1f),
                )
                PrimaryButton(
                    text = stringResource(R.string.submit),
                    onClick = viewModel::submit,
                    loading = state.isSubmitting,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}
