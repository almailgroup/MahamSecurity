package solutions.maham.feature.penalties

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.Penalty
import solutions.maham.core.penalty.formatPenaltyAmount
import solutions.maham.core.penalty.isRejected
import solutions.maham.core.penalty.isRevoked
import solutions.maham.core.penalty.showsCompanyAmount
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DetailCard
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Penalty Details", with the decisions the viewer may take at its foot. */
@Composable
internal fun PenaltyDetailsScreen(viewModel: PenaltyDetailsViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val review by viewModel.review.dialog.collectAsStateWithLifecycle()
    val formats = rememberPenaltyFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val penalty = state.penalty
    MahamScreen(
        title = stringResource(R.string.penalty_details),
        onBack = onBack,
        bottomBar = {
            if (penalty != null && !state.loading && state.rights.canOpen) {
                val canDecide = state.rights.canDecide(penalty)
                val canRevoke = state.rights.canRevoke(penalty)
                if (canDecide || canRevoke) {
                    Surface(color = MaterialTheme.colorScheme.surface) {
                        Row(
                            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal),
                            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                        ) {
                            if (canDecide) {
                                SecondaryButton(text = stringResource(R.string.reject), onClick = viewModel::reject, modifier = Modifier.weight(1f))
                                PrimaryButton(text = stringResource(R.string.approve), onClick = viewModel::approve, modifier = Modifier.weight(1f))
                            } else {
                                PrimaryButton(
                                    text = stringResource(R.string.revoke).uppercase(currentLocale),
                                    onClick = viewModel::revoke,
                                    destructive = true,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.rights.canOpen -> AccessDeniedState(onGoBack = onBack, modifier = area)
            penalty != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                PenaltyDetails(
                    penalty = penalty,
                    state = state,
                    formats = formats,
                    fileUrl = viewModel::fileUrl,
                    onOpenFile = { shownFile = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            state.error != null -> ErrorState(error = state.error!!, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    review?.let { PenaltyReviewDialogView(it, viewModel.review) }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun PenaltyDetails(
    penalty: Penalty,
    state: PenaltyDetailsUiState,
    formats: PenaltyFormats,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier,
) {
    val language = currentLocale.language
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.status),
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                PenaltyStatusChip(penalty)
            }
        }
        DetailCard(title = stringResource(R.string.employee), iconRes = R.drawable.ic_profile) {
            DetailRow(stringResource(R.string.employee), penalty.personName ?: "—")
            penalty.guard?.mobile?.let { DetailRow(stringResource(R.string.mobile_number), it) }
            penalty.guard?.email?.let { DetailRow(stringResource(R.string.email_label), it) }
        }
        DetailCard(title = stringResource(R.string.penalty_information), iconRes = R.drawable.ic_pay) {
            penalty.optionTitle(language)?.let { DetailRow(stringResource(R.string.penalty_option), it) }
            DetailRow(stringResource(R.string.site), penalty.siteDisplayName ?: "—")
            DetailRow(stringResource(R.string.created_by_label), penalty.creatorName ?: "—")
            DetailRow(stringResource(R.string.created_date), formats.time(penalty.createdAt))
            DetailRow(stringResource(R.string.penalty_comments), penalty.comments?.ifEmpty { null } ?: "—")
            penalty.place?.let { (latitude, longitude) ->
                if (state.addressLoading) {
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        Text(stringResource(R.string.loading), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                } else {
                    DetailRow(stringResource(R.string.location_information), state.address ?: "$latitude, $longitude")
                }
            }
            val files = penalty.attachments.mapNotNull { file ->
                file.key?.let(fileUrl)?.let { AttachmentItem.of(it, file.name) }
            }
            if (files.isNotEmpty()) {
                Text(
                    stringResource(R.string.documents_attachments),
                    modifier = Modifier.padding(top = Spacing.xSmall),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                AttachmentTiles(items = files, onOpen = onOpenFile)
            }
            Amount(stringResource(R.string.penalty_amount_label), formatPenaltyAmount(penalty.penaltyAmount))
            if (penalty.showsCompanyAmount) {
                Amount(stringResource(R.string.penalty_company_approved_amount), formatPenaltyAmount(penalty.companyPenaltyAmount))
            }
            val rejectReason = penalty.rejectReason?.takeIf { penalty.isRejected && it.isNotEmpty() }
            rejectReason?.let { DetailRow(stringResource(R.string.reject_reason), it) }
            if (penalty.isRevoked) {
                Text(
                    stringResource(R.string.revoke_details),
                    modifier = Modifier.padding(top = Spacing.small).semantics { heading() },
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                )
                DetailRow(stringResource(R.string.revoked_by_label), penalty.actionByName?.ifEmpty { null } ?: "—")
                DetailRow(stringResource(R.string.revoked_at), formats.time(penalty.actionAt))
                DetailRow(stringResource(R.string.revoke_reason), penalty.revokeReason?.trim()?.ifEmpty { null } ?: "—")
            }
        }
    }
}

/** An amount, set off from the rows as the Flutter details highlight it. */
@Composable
private fun Amount(label: String, value: String) {
    Column(modifier = Modifier.fillMaxWidth().padding(top = Spacing.xSmall).semantics(mergeDescendants = true) {}) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
    }
}
