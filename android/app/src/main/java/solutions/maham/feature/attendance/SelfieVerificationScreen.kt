package solutions.maham.feature.attendance

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.core.app.ActivityCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.io.File
import solutions.maham.R
import solutions.maham.core.attendance.SelfieReasonError
import solutions.maham.core.attendance.SelfieVerificationRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.platform.FusedDeviceLocator

/**
 * The selfie a notification asks for during a shift (`/home/selfie-verification`). When it has
 * been sent, [onClose] returns to the screen the notification was opened over.
 */
@Composable
fun SelfieVerificationScreen(
    viewModel: SelfieVerificationViewModel,
    cameras: AttendanceCameras,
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
                SelfieVerificationEvent.RequestLocationPermission -> askForLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                SelfieVerificationEvent.RequestCameraPermission -> askForCamera.launch(Manifest.permission.CAMERA)
                SelfieVerificationEvent.Close -> onClose()
            }
        }
    }
    BackHandler(onBack = viewModel::onBack)

    SelfieVerificationContent(
        state = state,
        reason = viewModel.reason,
        cameras = cameras,
        actions = SelfieVerificationActions(
            onBack = viewModel::onBack,
            onDismissWarning = viewModel::dismissWarning,
            onUnableNowChange = viewModel::setUnableNow,
            onOpenCamera = viewModel::openCamera,
            onSelfieTaken = viewModel::onSelfieTaken,
            onCaptureFailed = viewModel::onCaptureFailed,
            onRemoveSelfie = viewModel::removeSelfie,
            onSubmit = viewModel::submit,
            onOpenSettings = {
                viewModel.dismissPermissionAlert()
                context.openAppSettings()
            },
            onDismissPermissionAlert = viewModel::dismissPermissionAlert,
        ),
        modifier = modifier,
    )
}

/** What the user can do on the screen. */
data class SelfieVerificationActions(
    val onBack: () -> Unit = {},
    val onDismissWarning: () -> Unit = {},
    val onUnableNowChange: (Boolean) -> Unit = {},
    val onOpenCamera: () -> Unit = {},
    val onSelfieTaken: (File) -> Unit = {},
    val onCaptureFailed: () -> Unit = {},
    val onRemoveSelfie: () -> Unit = {},
    val onSubmit: () -> Unit = {},
    val onOpenSettings: () -> Unit = {},
    val onDismissPermissionAlert: () -> Unit = {},
)

@Composable
fun SelfieVerificationContent(
    state: SelfieVerificationUiState,
    reason: TextFieldState,
    cameras: AttendanceCameras,
    actions: SelfieVerificationActions,
    modifier: Modifier = Modifier,
) {
    when {
        !state.mayUse -> MahamScreen(title = stringResource(R.string.selfie_verification), onBack = actions.onBack, modifier = modifier) {
            AccessDeniedState(onGoBack = actions.onBack, modifier = Modifier.padding(it))
        }
        state.isCapturing -> SelfieCaptureScreen(
            cameras = cameras,
            onBack = actions.onBack,
            onPicture = actions.onSelfieTaken,
            onFailure = actions.onCaptureFailed,
            modifier = modifier,
        )
        else -> SelfieScreen(
            photo = state.photo,
            isSubmitting = state.isSubmitting,
            onBack = actions.onBack,
            onOpenCamera = actions.onOpenCamera,
            onRemove = actions.onRemoveSelfie,
            onSubmit = actions.onSubmit,
            modifier = modifier,
            introduction = stringResource(
                if (state.requiresReason) R.string.selfie_reminder_attendance_at_risk else R.string.selfie_description,
            ),
            showsPhoto = state.showsPhoto,
        ) {
            if (state.requiresReason) {
                Text(
                    text = stringResource(R.string.selfie_reminder_provide_reason_hint),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (state.offersUnableNow) {
                CheckboxRow(
                    label = stringResource(R.string.selfie_reminder_unable_now),
                    subtitle = stringResource(R.string.selfie_reminder_provide_reason_hint),
                    checked = state.isUnableNow,
                    onCheckedChange = actions.onUnableNowChange,
                    enabled = !state.isSubmitting,
                    contentPadding = PaddingValues(),
                )
            }
            if (state.showsReason) {
                ReasonField(reason = reason, error = state.reasonError, enabled = !state.isSubmitting)
            }
        }
    }

    if (state.mayUse && state.showsWarning) {
        NoticeDialog(
            title = stringResource(R.string.selfie_reminder_warning_title),
            message = stringResource(R.string.selfie_reminder_attendance_at_risk) + "\n\n" +
                stringResource(R.string.selfie_reminder_provide_reason_hint),
            confirmLabel = stringResource(R.string.submit_verification),
            onConfirm = actions.onDismissWarning,
            onDismiss = actions.onDismissWarning,
        )
    }
    state.permissionAlert?.let { alert ->
        PermissionAlertDialog(alert, onOpenSettings = actions.onOpenSettings, onDismiss = actions.onDismissPermissionAlert)
    }
}

@Composable
private fun ReasonField(reason: TextFieldState, error: SelfieReasonError?, enabled: Boolean) {
    MahamTextField(
        state = reason,
        label = stringResource(R.string.selfie_reminder_reason_label),
        placeholder = stringResource(R.string.selfie_reminder_enter_reason),
        error = when (error) {
            SelfieReasonError.TOO_SHORT -> stringResource(R.string.selfie_reminder_reason_required)
            SelfieReasonError.TOO_LONG -> stringResource(R.string.selfie_reminder_reason_max_length)
            null -> null
        },
        enabled = enabled,
        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 8),
        maxLength = SelfieVerificationRules.REASON_MAX,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
}
