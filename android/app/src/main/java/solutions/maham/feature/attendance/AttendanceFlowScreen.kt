package solutions.maham.feature.attendance

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.core.app.ActivityCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.io.File
import solutions.maham.R
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DialogMessage
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamDialog
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.platform.FusedDeviceLocator

/**
 * A check-in or a check-out, step by step. It is one screen on the navigation stack: when the
 * flow is over, however it ends, [onClose] returns to the screen below.
 *
 * @param checkOutHint what the button that opened the flow said; names the screen until the
 *   flow knows for itself.
 */
@Composable
fun AttendanceFlowScreen(
    viewModel: AttendanceFlowViewModel,
    cameras: AttendanceCameras,
    checkOutHint: Boolean,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val activity = LocalActivity.current
    val context = LocalContext.current

    // Once the user has answered, "the system would explain itself before asking again" is
    // the only sign Android gives that it will ask again at all.
    fun canAskAgain(vararg permissions: String): Boolean = activity != null &&
        permissions.any { ActivityCompat.shouldShowRequestPermissionRationale(activity, it) }

    val askForLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        viewModel.onLocationPermissionAnswered(canAskAgain(*FusedDeviceLocator.LOCATION_PERMISSIONS))
    }
    val askForCamera = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        viewModel.onCameraPermissionAnswered(canAskAgain(Manifest.permission.CAMERA))
    }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                AttendanceFlowEvent.RequestLocationPermission -> askForLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                AttendanceFlowEvent.RequestCameraPermission -> askForCamera.launch(Manifest.permission.CAMERA)
                AttendanceFlowEvent.Close -> onClose()
            }
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.onResume() }
    BackHandler(onBack = viewModel::onBack)

    AttendanceFlowContent(
        state = state,
        cameras = cameras,
        checkOutHint = checkOutHint,
        actions = AttendanceFlowActions(
            onBack = viewModel::onBack,
            onConfirm = viewModel::confirm,
            onCancel = viewModel::cancel,
            onCodeScanned = viewModel::onCodeScanned,
            onToggleTorch = viewModel::toggleTorch,
            onRetryScan = viewModel::retryScan,
            onOpenCamera = viewModel::openCamera,
            onSelfieTaken = viewModel::onSelfieTaken,
            onCaptureFailed = viewModel::onCaptureFailed,
            onRemoveSelfie = viewModel::removeSelfie,
            onSubmitSelfie = viewModel::submitSelfie,
            onOpenSettings = {
                viewModel.dismissPermissionAlert()
                context.openAppSettings()
            },
            onDismissPermissionAlert = viewModel::dismissPermissionAlert,
        ),
        modifier = modifier,
    )
}

/** What the user can do in the flow. */
data class AttendanceFlowActions(
    val onBack: () -> Unit = {},
    val onConfirm: () -> Unit = {},
    val onCancel: () -> Unit = {},
    val onCodeScanned: (String) -> Unit = {},
    val onToggleTorch: () -> Unit = {},
    val onRetryScan: () -> Unit = {},
    val onOpenCamera: () -> Unit = {},
    val onSelfieTaken: (File) -> Unit = {},
    val onCaptureFailed: () -> Unit = {},
    val onRemoveSelfie: () -> Unit = {},
    val onSubmitSelfie: () -> Unit = {},
    val onOpenSettings: () -> Unit = {},
    val onDismissPermissionAlert: () -> Unit = {},
)

@Composable
fun AttendanceFlowContent(
    state: AttendanceFlowState,
    cameras: AttendanceCameras,
    checkOutHint: Boolean,
    actions: AttendanceFlowActions,
    modifier: Modifier = Modifier,
) {
    when (val step = state.step) {
        AttendanceStep.Preparing -> WaitingScreen(isCheckOut = checkOutHint, onBack = actions.onBack, modifier = modifier)
        is AttendanceStep.Question -> {
            WaitingScreen(isCheckOut = state.isCheckOut, onBack = actions.onBack, modifier = modifier)
            PunchQuestion(
                isCheckOut = state.isCheckOut,
                isReady = step.isReady,
                onConfirm = actions.onConfirm,
                onCancel = actions.onCancel,
            )
        }
        is AttendanceStep.Scan -> ScanScreen(
            step = step,
            cameras = cameras,
            onBack = actions.onBack,
            onCode = actions.onCodeScanned,
            onToggleTorch = actions.onToggleTorch,
            onRetry = actions.onRetryScan,
            onOpenSettings = actions.onOpenSettings,
            modifier = modifier,
        )
        is AttendanceStep.Selfie -> if (step.isCapturing) {
            SelfieCaptureScreen(
                cameras = cameras,
                onBack = actions.onBack,
                onPicture = actions.onSelfieTaken,
                onFailure = actions.onCaptureFailed,
                modifier = modifier,
            )
        } else {
            SelfieScreen(
                step = step,
                onBack = actions.onBack,
                onOpenCamera = actions.onOpenCamera,
                onRemove = actions.onRemoveSelfie,
                onSubmit = actions.onSubmitSelfie,
                modifier = modifier,
            )
        }
    }

    state.permissionAlert?.let { alert ->
        PermissionAlertDialog(alert, onOpenSettings = actions.onOpenSettings, onDismiss = actions.onDismissPermissionAlert)
    }
}

@Composable
private fun WaitingScreen(isCheckOut: Boolean, onBack: () -> Unit, modifier: Modifier = Modifier) {
    MahamScreen(title = punchName(isCheckOut), onBack = onBack, modifier = modifier) { padding ->
        LoadingState(Modifier.padding(padding))
    }
}

@Composable
private fun punchName(isCheckOut: Boolean): String = stringResource(if (isCheckOut) R.string.checkout else R.string.checkin)

/**
 * "Are you sure?" Unlike the shared confirmation dialog it can be left while its yes-button is
 * still waiting: the phone's place may never arrive.
 */
@Composable
private fun PunchQuestion(isCheckOut: Boolean, isReady: Boolean, onConfirm: () -> Unit, onCancel: () -> Unit) {
    val question = stringResource(if (isCheckOut) R.string.are_you_sure_want_to_checkout else R.string.are_you_sure_want_to_checkin)
    MahamDialog(
        title = punchName(isCheckOut),
        onDismissRequest = onCancel,
        buttons = {
            PrimaryButton(
                text = punchName(isCheckOut),
                onClick = onConfirm,
                loading = !isReady,
                destructive = isCheckOut,
                leadingIcon = painterResource(R.drawable.ic_clock),
                size = ButtonSize.KEY,
            )
            SecondaryButton(text = stringResource(R.string.cancel), onClick = onCancel)
        },
    ) {
        DialogMessage(if (isReady) question else question + "\n\n" + stringResource(R.string.attendance_locating))
    }
}

@Composable
private fun PermissionAlertDialog(alert: PermissionAlert, onOpenSettings: () -> Unit, onDismiss: () -> Unit) {
    val name = stringResource(
        when (alert.permission) {
            FlowPermission.LOCATION -> R.string.location
            FlowPermission.CAMERA -> R.string.camera_permission_label
        },
    )
    val description = if (alert.isPermanent) R.string.permission_permanently_denied_description else R.string.permission_denied_description
    ConfirmationDialog(
        title = stringResource(R.string.permission_denied_modal_title),
        message = stringResource(description, name),
        confirmLabel = stringResource(R.string.open_settings_button_label),
        onConfirm = onOpenSettings,
        onDismiss = onDismiss,
    )
}

private fun Context.openAppSettings() {
    val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    startActivity(intent)
}
