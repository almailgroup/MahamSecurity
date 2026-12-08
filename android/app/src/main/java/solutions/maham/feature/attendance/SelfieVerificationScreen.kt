package solutions.maham.feature.attendance

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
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
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Spacing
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
            submitLabel = stringResource(R.string.submit_verification),
            onBack = actions.onBack,
            onOpenCamera = actions.onOpenCamera,
            onRemove = actions.onRemoveSelfie,
            onSubmit = actions.onSubmit,
            modifier = modifier,
            notice = if (state.requiresReason) {
                { WarningNote() }
            } else {
                null
            },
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

    state.permissionAlert?.let { alert ->
        PermissionAlertDialog(alert, onOpenSettings = actions.onOpenSettings, onDismiss = actions.onDismissPermissionAlert)
    }
}

/**
 * The warning, in red at the top of the page: the attendance is at risk. It is read with the page
 * rather than in a dialog that has to be closed first.
 */
@Composable
private fun WarningNote() {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.errorContainer, MaterialTheme.shapes.medium)
            .padding(Spacing.normal)
            .semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Icon(
            painter = painterResource(R.drawable.ic_warning),
            contentDescription = null,
            modifier = Modifier.size(IconSizes.listLeading),
            tint = colors.onErrorContainer,
        )
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(
                text = stringResource(R.string.selfie_reminder_warning_title),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleSmall,
                color = colors.onErrorContainer,
            )
            Text(
                text = stringResource(R.string.selfie_reminder_attendance_at_risk),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onErrorContainer,
            )
        }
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
