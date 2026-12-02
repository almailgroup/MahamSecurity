package solutions.maham.feature.peer

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.compose.AsyncImage
import java.io.File
import solutions.maham.R
import solutions.maham.core.peer.PeerNoteRules
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.FusedDeviceLocator
import solutions.maham.platform.rememberFilePicker

/** A guard's answer to a check: the live photo, the note, and "Submit". */
@Composable
internal fun PeerVerificationCaptureScreen(
    viewModel: PeerVerificationCaptureViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onSubmitted: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val picker = rememberFilePicker(
        onPicked = viewModel::onPhotoTaken,
        onCameraDenied = viewModel::onCameraDenied,
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )
    val askForLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationAnswered(answers.values.any { it })
    }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                PeerVerificationCaptureEvent.AskLocation -> askForLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                PeerVerificationCaptureEvent.Submitted -> onSubmitted()
                PeerVerificationCaptureEvent.Close -> onBack()
            }
        }
    }
    val row = state.row
    val photo = state.photo
    MahamScreen(
        title = stringResource(R.string.peer_verification),
        onBack = onBack,
        bottomBar = {
            Surface(color = MaterialTheme.colorScheme.surface) {
                Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                    PrimaryButton(
                        text = stringResource(if (photo != null) R.string.peer_verification_submit_photo else R.string.peer_verification_submit_note),
                        onClick = viewModel::submit,
                        loading = state.isSubmitting,
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                    )
                }
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(stringResource(R.string.peer_verification_capture_hint), style = MaterialTheme.typography.bodyMedium)
                InfoLine(stringResource(R.string.employee), row?.guard?.name)
                InfoLine(stringResource(R.string.site_name), row?.site?.name)
                InfoLine(stringResource(R.string.deadline), row?.deadlineAt.peerDateTime(state.zone))
                if (photo == null) {
                    SecondaryButton(
                        text = stringResource(R.string.peer_verification_take_photo),
                        onClick = picker::capturePhoto,
                        leadingIcon = painterResource(R.drawable.ic_camera),
                        modifier = Modifier.fillMaxWidth(),
                    )
                } else {
                    AsyncImage(
                        model = File(photo.path),
                        contentDescription = stringResource(R.string.peer_verification_photo),
                        modifier = Modifier.fillMaxWidth().height(220.dp).clip(MaterialTheme.shapes.medium),
                        contentScale = ContentScale.Crop,
                    )
                    MahamTextButton(text = stringResource(R.string.peer_verification_take_photo), onClick = picker::capturePhoto)
                }
                MahamTextField(
                    state = viewModel.note,
                    label = stringResource(R.string.note),
                    placeholder = stringResource(R.string.peer_verification_submit_note_placeholder),
                    helper = stringResource(R.string.peer_verification_submit_note_hint),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                    maxLength = PeerNoteRules.MAX_LENGTH,
                )
            }
        }
    }
}

@Composable
private fun InfoLine(label: String, value: String?) {
    Column {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value?.trim()?.ifEmpty { null } ?: "—", style = MaterialTheme.typography.bodyLarge)
    }
}
