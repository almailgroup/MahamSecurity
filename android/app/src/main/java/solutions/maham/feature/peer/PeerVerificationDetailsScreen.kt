package solutions.maham.feature.peer

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.compose.AsyncImage
import solutions.maham.R
import solutions.maham.core.peer.PeerNoteRules
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PhotoViewerDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.navigation.AssignPeerVerificationRoute

/** "View Details" of a check, with "Close" and "Assign again" at its foot. */
@Composable
internal fun PeerVerificationDetailsScreen(
    viewModel: PeerVerificationDetailsViewModel,
    onBack: () -> Unit,
    onReassign: (AssignPeerVerificationRoute) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var viewsPhoto by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is PeerVerificationDetailsEvent.Reassign -> onReassign(event.route)
                PeerVerificationDetailsEvent.Close -> onBack()
            }
        }
    }
    val row = state.row
    MahamScreen(
        title = stringResource(R.string.view_details),
        onBack = onBack,
        bottomBar = {
            if (state.canClose || state.canReassign) {
                BottomActionBar {
                    if (state.canReassign) {
                        PrimaryButton(text = stringResource(R.string.assign_peer_verification_again), onClick = viewModel::reassign)
                    }
                    if (state.canClose) SecondaryButton(text = stringResource(R.string.close), onClick = viewModel::askToClose)
                }
            }
        },
    ) { padding ->
        if (row == null) return@MahamScreen
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            MahamCard(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    state.photoUrl?.let { url ->
                        Label(stringResource(R.string.peer_verification_photo))
                        AsyncImage(
                            model = url,
                            contentDescription = stringResource(R.string.peer_verification_photo),
                            modifier = Modifier
                                .size(180.dp)
                                .clip(MaterialTheme.shapes.medium)
                                .clickable(role = Role.Image, onClickLabel = stringResource(R.string.peer_verification_photo)) { viewsPhoto = true },
                            contentScale = ContentScale.Crop,
                        )
                    }
                    Fact(stringResource(R.string.employee), row.guard?.name)
                    Fact(stringResource(R.string.peer_verification_colleague), row.colleagueNames)
                    Fact(stringResource(R.string.assigned_by), row.assignedBy?.name)
                    Fact(stringResource(R.string.site_name), row.site?.name)
                    Fact(stringResource(R.string.deadline), row.deadlineAt.peerDateTime(state.zone))
                    Fact(stringResource(R.string.peer_verification_photo_time), row.capturedAt.peerDateTime(state.zone))
                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        Label(stringResource(R.string.status))
                        PeerStatus(row)
                    }
                    row.submitNote?.trim()?.ifEmpty { null }?.let { Fact(stringResource(R.string.note), it) }
                    row.reviewNote?.trim()?.ifEmpty { null }?.let { Fact(stringResource(R.string.peer_verification_review_note), it) }
                }
            }
        }
    }

    val photoUrl = state.photoUrl
    if (viewsPhoto && photoUrl != null) {
        PhotoViewerDialog(model = photoUrl, description = stringResource(R.string.peer_verification_photo), onDismiss = { viewsPhoto = false })
    }
    if (state.isClosing) CloseSheet(viewModel, isWorking = state.isWorking)
}

@Composable
private fun Label(text: String) {
    Text(text, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

/** A label above its value; a dash when there is none. */
@Composable
private fun Fact(label: String, value: String?) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Label(label)
        Text(value?.trim()?.ifEmpty { null } ?: "—", style = MaterialTheme.typography.bodyLarge)
    }
}

/** "Close" with the optional review note. */
@Composable
private fun CloseSheet(viewModel: PeerVerificationDetailsViewModel, isWorking: Boolean) {
    MahamBottomSheet(onDismiss = viewModel::dismissClose, title = stringResource(R.string.close)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            MahamTextField(
                state = viewModel.reviewNote,
                label = stringResource(R.string.peer_verification_review_note),
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                maxLength = PeerNoteRules.MAX_LENGTH,
                readOnly = isWorking,
            )
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                PrimaryButton(text = stringResource(R.string.close), onClick = viewModel::close, loading = isWorking)
                SecondaryButton(text = stringResource(R.string.cancel), onClick = viewModel::dismissClose, enabled = !isWorking)
            }
        }
    }
}
