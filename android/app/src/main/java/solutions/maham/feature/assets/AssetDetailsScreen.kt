package solutions.maham.feature.assets

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.asset.holder
import solutions.maham.core.asset.isWithSite
import solutions.maham.core.model.Asset
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DetailCard
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Asset details". */
@Composable
internal fun AssetDetailsScreen(
    viewModel: AssetDetailsViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onOpenForm: (assetId: String) -> Unit,
    onOpenAssign: (assetId: String, reassign: Boolean) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val step by viewModel.steps.dialog.collectAsStateWithLifecycle()
    val formats = rememberAssetFormats(state.zone)
    var shownPhoto by remember { mutableStateOf<AttachmentItem?>(null) }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AssetDetailsEvent.OpenForm -> onOpenForm(event.assetId)
                is AssetDetailsEvent.OpenAssign -> onOpenAssign(event.assetId, event.reassign)
                AssetDetailsEvent.Close -> onBack()
            }
        }
    }
    val asset = state.asset
    MahamScreen(
        title = stringResource(R.string.asset_details),
        onBack = onBack,
        bottomBar = {
            if (asset != null && state.actions.isNotEmpty()) {
                Surface(color = MaterialTheme.colorScheme.surface) {
                    Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = Spacing.normal, vertical = Spacing.small)) {
                        FlowButtons {
                            state.actions.forEach { action ->
                                MahamTextButton(text = action.label(asset), onClick = { viewModel.act(action) }, destructive = action.isDestructive)
                            }
                        }
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.error
        when {
            !state.rights.canOpen -> AccessDeniedState(onGoBack = onBack, modifier = area)
            asset != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                AssetDetails(
                    asset = asset,
                    state = state,
                    formats = formats,
                    photoUrl = viewModel::photoUrl,
                    onOpenPhoto = { shownPhoto = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    step?.let { AssetStepView(it, viewModel.steps, state.rights, formats) }
    shownPhoto?.let { photo ->
        AttachmentViewer(
            item = photo,
            onDismiss = { shownPhoto = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun AssetDetails(
    asset: Asset,
    state: AssetDetailsUiState,
    formats: AssetFormats,
    photoUrl: (String?) -> String?,
    onOpenPhoto: (AttachmentItem) -> Unit,
    modifier: Modifier,
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        Text(
                            asset.name?.trim()?.ifEmpty { null } ?: "—",
                            modifier = Modifier.semantics { heading() },
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(asset.serialNumber?.trim()?.ifEmpty { null } ?: "—", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (!(state.rights.isSiteActor && asset.isWithSite)) {
                        StatusChip(label = assetStatusText(asset.status), tone = AssetStatus.of(asset.status).tone)
                    }
                }
                DetailRow(stringResource(R.string.asset_category), asset.categoryTitle ?: "—")
                DetailRow(stringResource(R.string.asset_condition), conditionText(asset.condition))
                DetailRow(stringResource(R.string.asset_current_holder), asset.holder.text())
                DetailRow(stringResource(R.string.site), asset.currentSiteName?.trim()?.ifEmpty { null } ?: "-")
                DetailRow(stringResource(R.string.created_by_label), asset.addedByName?.trim()?.ifEmpty { null } ?: "—")
                DetailRow(stringResource(R.string.created_date), formats.time(asset.createdAt))
                DetailRow(stringResource(R.string.asset_description), asset.description?.trim()?.ifEmpty { null } ?: "—")
                asset.activeAssignment?.level?.let { DetailRow(stringResource(R.string.asset_active_assignment), levelText(it)) }
                val photos = asset.photos.mapNotNull { photo -> photoUrl(photo.key)?.let { AttachmentItem.of(it, photo.name) } }
                if (photos.isNotEmpty()) {
                    Text(stringResource(R.string.asset_photos), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    AttachmentTiles(items = photos, onOpen = onOpenPhoto, tileSize = 72.dp)
                }
            }
        }
        DetailCard(title = stringResource(R.string.asset_history), iconRes = R.drawable.ic_clock) {
            when {
                state.loading -> Box(modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.large), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
                asset.history.isEmpty() -> Text(
                    stringResource(R.string.asset_no_history),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                else -> AssetHistoryTimeline(asset.history, formats)
            }
        }
    }
}
