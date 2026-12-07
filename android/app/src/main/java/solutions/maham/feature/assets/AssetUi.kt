package solutions.maham.feature.assets

import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.asset.AssetAction
import solutions.maham.core.asset.AssetAssignmentLevel
import solutions.maham.core.asset.AssetCondition
import solutions.maham.core.asset.AssetHolder
import solutions.maham.core.asset.AssetReturnTarget
import solutions.maham.core.asset.AssetRights
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.asset.holder
import solutions.maham.core.asset.isActiveAsset
import solutions.maham.core.asset.isWithEmployee
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetHistoryEntry
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FieldNote
import solutions.maham.feature.complaints.LoadingField

/** How the asset screens write times: on the company's clock, in the app's language. */
class AssetFormats(private val zone: ZoneId, locale: Locale) {
    private val timePattern = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)

    fun time(instant: Instant?): String = instant?.at(zone)?.format(timePattern) ?: "—"
}

@Composable
internal fun rememberAssetFormats(zone: ZoneId): AssetFormats {
    val locale = currentLocale
    return remember(zone, locale) { AssetFormats(zone, locale) }
}

@get:StringRes
internal val AssetStatus.labelRes: Int
    get() = when (this) {
        AssetStatus.AVAILABLE -> R.string.asset_status_available
        AssetStatus.WITH_SITE -> R.string.asset_status_with_site
        AssetStatus.WITH_EMPLOYEE -> R.string.asset_status_with_employee
    }

/** Available is green, with a site supervisor amber, with an employee the brand colour, as in Flutter. */
internal val AssetStatus?.tone: StatusTone
    get() = when (this) {
        AssetStatus.AVAILABLE -> StatusTone.SUCCESS
        AssetStatus.WITH_SITE -> StatusTone.PENDING
        AssetStatus.WITH_EMPLOYEE -> StatusTone.INFO
        null -> StatusTone.NEUTRAL
    }

@Composable
internal fun assetStatusText(value: Int?): String = AssetStatus.of(value)?.let { stringResource(it.labelRes) } ?: "—"

@get:StringRes
internal val AssetCondition.labelRes: Int
    get() = when (this) {
        AssetCondition.GOOD -> R.string.asset_condition_good
        AssetCondition.FAIR -> R.string.asset_condition_fair
        AssetCondition.DAMAGED -> R.string.asset_condition_damaged
        AssetCondition.LOST -> R.string.asset_condition_lost
    }

@Composable
internal fun conditionText(value: Int?): String = AssetCondition.of(value)?.let { stringResource(it.labelRes) } ?: "—"

@Composable
internal fun AssetHolder.text(): String = when (this) {
    is AssetHolder.Named -> name
    AssetHolder.CompanyPool -> stringResource(R.string.asset_company_pool)
}

@Composable
internal fun levelText(value: Int?): String = when (AssetAssignmentLevel.of(value)) {
    AssetAssignmentLevel.COMPANY_TO_SITE -> stringResource(R.string.asset_level_company_to_site)
    AssetAssignmentLevel.SITE_TO_EMPLOYEE -> stringResource(R.string.asset_level_site_to_employee)
    null -> "—"
}

/** The label of a button of an asset. */
@Composable
internal fun AssetAction.label(asset: Asset): String = stringResource(
    when (this) {
        AssetAction.VIEW_DETAILS -> R.string.view_details
        AssetAction.HISTORY -> R.string.asset_history
        AssetAction.EDIT -> R.string.edit
        AssetAction.ASSIGN -> R.string.asset_assign
        AssetAction.RETURN -> R.string.return_asset
        AssetAction.REASSIGN -> R.string.reassign_asset
        AssetAction.TOGGLE -> if (asset.isActiveAsset) R.string.in_active else R.string.active
        AssetAction.DELETE -> R.string.delete
    },
)

internal val AssetAction.isDestructive: Boolean
    get() = this == AssetAction.DELETE

/** "Name: value" in one line, as the asset card lists its facts. */
@Composable
private fun InfoLine(label: String, value: String) {
    Text(
        text = "$label: $value",
        style = MaterialTheme.typography.bodySmall,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis,
    )
}

/** On or off, as a chip; a tap switches it where the viewer may. */
@Composable
internal fun ActiveChip(active: Boolean, onClick: (() -> Unit)?) {
    val label = stringResource(if (active) R.string.active else R.string.inactive)
    // A chip that can be tapped gets the tap area of a button around it.
    val chip = if (onClick != null) {
        Modifier
            .sizeIn(minWidth = Sizes.touchTarget, minHeight = Sizes.touchTarget)
            .clickable(role = Role.Button, onClick = onClick)
    } else {
        Modifier
    }
    Box(modifier = chip, contentAlignment = Alignment.CenterStart) {
        StatusChip(label = label, tone = if (active) StatusTone.SUCCESS else StatusTone.DANGER)
    }
}

/**
 * One asset of the list: the name, the serial number and where it is, the category, the
 * condition, who holds it and the site, whether it is on, and the buttons the viewer may use.
 */
@Composable
internal fun AssetCard(
    asset: Asset,
    rights: AssetRights,
    actions: List<AssetAction>,
    onAction: (AssetAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.Top) {
                CardIcon(R.drawable.ic_assignment)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        asset.name?.trim()?.ifEmpty { null } ?: "—",
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "${stringResource(R.string.asset_serial_number)}: ${asset.serialNumber?.trim()?.ifEmpty { null } ?: "—"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (rights.showsStatus(asset)) {
                    val status = AssetStatus.of(asset.status)
                    StatusChip(label = assetStatusText(asset.status), tone = status.tone)
                }
            }
            InfoLine(stringResource(R.string.asset_category), asset.categoryTitle ?: "—")
            InfoLine(stringResource(R.string.asset_condition), conditionText(asset.condition))
            InfoLine(stringResource(R.string.asset_current_holder), asset.holder.text())
            if (!rights.isSiteActor) InfoLine(stringResource(R.string.site), asset.currentSiteName?.trim()?.ifEmpty { null } ?: "-")
            if (rights.showsActiveState) {
                ActiveChip(active = asset.isActiveAsset, onClick = if (rights.canToggle(asset)) ({ onAction(AssetAction.TOGGLE) }) else null)
            }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                FlowButtons {
                    actions.forEach { action ->
                        MahamTextButton(text = action.label(asset), onClick = { onAction(action) }, destructive = action.isDestructive)
                    }
                }
            }
        }
    }
}

/** The colour of the dot of a history event. */
@Composable
private fun actionColor(action: String?): Color {
    val status = MahamTheme.status
    return when (action?.uppercase(Locale.ROOT)) {
        "CREATED", "ACTIVATED" -> status.success
        "ASSIGN", "HANDOVER", "REASSIGN" -> MaterialTheme.colorScheme.primary
        "RETURN", "UPDATED" -> status.pending
        "DEACTIVATED", "DELETED", "CANCEL" -> status.danger
        else -> MaterialTheme.colorScheme.onSurface
    }
}

@Composable
private fun actionText(action: String?): String = when (action?.uppercase(Locale.ROOT)) {
    "CREATED" -> stringResource(R.string.asset_action_created)
    "UPDATED" -> stringResource(R.string.asset_action_updated)
    "DEACTIVATED" -> stringResource(R.string.asset_action_deactivated)
    "ACTIVATED" -> stringResource(R.string.asset_action_activated)
    "DELETED" -> stringResource(R.string.asset_action_deleted)
    "ASSIGN" -> stringResource(R.string.asset_action_assign)
    "HANDOVER" -> stringResource(R.string.asset_action_handover)
    "RETURN" -> stringResource(R.string.asset_action_return)
    "CANCEL" -> stringResource(R.string.asset_action_cancel)
    "REASSIGN" -> stringResource(R.string.asset_action_reassign)
    else -> action?.trim()?.ifEmpty { null } ?: "—"
}

/** The events of an asset, oldest first: what happened, between whom, with the notes, by whom and when. */
@Composable
internal fun AssetHistoryTimeline(history: List<AssetHistoryEntry>, formats: AssetFormats) {
    val sorted = remember(history) { history.sortedBy { it.createdAt ?: Instant.fromEpochMilliseconds(0) } }
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    Column {
        sorted.forEachIndexed { index, entry ->
            val last = index == sorted.lastIndex
            val color = actionColor(entry.action)
            Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .padding(vertical = Spacing.xSmall)
                            .size(15.dp)
                            .background(color.copy(alpha = 0.3f), CircleShape)
                            .border(2.dp, color, CircleShape),
                    )
                    if (!last) Box(modifier = Modifier.width(1.5.dp).fillMaxHeight().background(MaterialTheme.colorScheme.outlineVariant))
                }
                Column(
                    modifier = Modifier.weight(1f).padding(bottom = if (last) 0.dp else Spacing.large),
                    verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                ) {
                    Text(actionText(entry.action), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                    entry.movement.takeIf { it.isNotEmpty() }?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = muted) }
                    val from = entry.fromStatus
                    val to = entry.toStatus
                    if (from != null && to != null && from != to) {
                        Text("${assetStatusText(from)} → ${assetStatusText(to)}", style = MaterialTheme.typography.bodyMedium, color = muted)
                    }
                    entry.notes?.trim()?.ifEmpty { null }?.let { notes ->
                        Text(
                            text = "${stringResource(R.string.asset_notes)}: $notes",
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(MaterialTheme.colorScheme.surfaceContainerHigh, MaterialTheme.shapes.small)
                                .padding(Spacing.small),
                            style = MaterialTheme.typography.bodySmall,
                            color = muted,
                        )
                    }
                    Text(
                        "${entry.actor?.trim()?.ifEmpty { null } ?: "-"} | ${formats.time(entry.createdAt)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = muted,
                    )
                }
            }
        }
    }
}

/** The dialog or the sheet of the open step. */
@Composable
internal fun AssetStepView(dialog: AssetStepDialog, steps: AssetSteps, rights: AssetRights, formats: AssetFormats) {
    when (dialog.step) {
        AssetStep.TOGGLE -> {
            val active = dialog.asset.isActiveAsset
            ConfirmationDialog(
                title = stringResource(if (active) R.string.asset_inactive_title else R.string.asset_active_title),
                message = stringResource(if (active) R.string.asset_inactive_desc else R.string.asset_active_desc),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = steps::confirm,
                onDismiss = steps::dismiss,
                destructive = active,
                confirmLoading = dialog.isWorking,
            )
        }
        AssetStep.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.asset_delete_title),
            message = stringResource(R.string.asset_delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = steps::confirm,
            onDismiss = steps::dismiss,
            destructive = true,
            confirmLoading = dialog.isWorking,
        )
        AssetStep.RETURN -> ReturnSheet(dialog, steps, rights)
        AssetStep.HANDOVER -> HandoverSheet(dialog, steps)
        AssetStep.HISTORY -> HistorySheet(dialog, steps, formats)
    }
}

/** "Return Asset": where it goes (a guard chooses), and notes. */
@Composable
private fun ReturnSheet(dialog: AssetStepDialog, steps: AssetSteps, rights: AssetRights) {
    val description = when {
        dialog.showsReturnTarget -> if (dialog.returnTarget == AssetReturnTarget.SITE) R.string.asset_return_desc_site else R.string.asset_return_desc
        rights.isSiteActor && dialog.asset.isWithEmployee -> R.string.asset_return_desc_site
        else -> R.string.asset_return_desc
    }
    MahamBottomSheet(onDismiss = steps::dismiss, title = stringResource(R.string.asset_return_title)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(stringResource(description), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (dialog.showsReturnTarget) {
                Text("${stringResource(R.string.asset_return_to_title)} *", style = MaterialTheme.typography.labelMedium)
            }
        }
        if (dialog.showsReturnTarget) {
            Column(modifier = Modifier.selectableGroup()) {
                AssetReturnTarget.entries.forEach { target ->
                    ChoiceRow(
                        label = stringResource(if (target == AssetReturnTarget.COMPANY) R.string.asset_return_to_company else R.string.asset_return_to_site),
                        selected = dialog.returnTarget == target,
                        onClick = { steps.chooseReturnTarget(target) },
                    )
                }
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            NotesField(steps, dialog)
            StepButtons(confirmText = stringResource(R.string.return_asset), enabled = true, dialog = dialog, steps = steps)
        }
    }
}

/** "Reassign Asset" by a guard: a colleague on the same site, and notes. */
@Composable
private fun HandoverSheet(dialog: AssetStepDialog, steps: AssetSteps) {
    var picking by rememberSaveable { mutableStateOf(false) }
    MahamBottomSheet(onDismiss = steps::dismiss, scrollsContent = !picking) {
        if (picking) {
            OptionPage(
                title = stringResource(R.string.asset_select_employee),
                options = dialog.colleagues,
                label = { it.label },
                isSelected = { it.id == dialog.colleague?.id },
                emptyText = stringResource(R.string.no_employee_available),
                searchable = true,
                onPick = {
                    steps.chooseColleague(it)
                    picking = false
                },
                onBack = { picking = false },
            )
            return@MahamBottomSheet
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(stringResource(R.string.reassign_asset), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)
            Text(stringResource(R.string.asset_reassign_desc), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            val label = "${stringResource(R.string.asset_select_employee)} *"
            when {
                dialog.colleaguesLoading -> LoadingField(label)
                dialog.colleagues.isEmpty() -> FieldNote(label, stringResource(R.string.no_employee_available), isError = false)
                else -> PickerField(
                    label = label,
                    value = dialog.colleague?.label,
                    onClick = { picking = true },
                    onClear = null,
                )
            }
            NotesField(steps, dialog)
            StepButtons(
                confirmText = stringResource(R.string.reassign_asset),
                enabled = !dialog.colleaguesLoading && dialog.colleagues.isNotEmpty(),
                dialog = dialog,
                steps = steps,
            )
        }
    }
}

@Composable
private fun HistorySheet(dialog: AssetStepDialog, steps: AssetSteps, formats: AssetFormats) {
    MahamBottomSheet(onDismiss = steps::dismiss) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Column {
                Text(stringResource(R.string.asset_history), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)
                Text(
                    dialog.asset.name?.trim()?.ifEmpty { null } ?: "—",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            val error = dialog.historyError
            when {
                dialog.historyLoading -> Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
                error != null -> ErrorState(error = error, onRetry = steps::loadHistory)
                dialog.history.isEmpty() -> Text(
                    stringResource(R.string.asset_no_history),
                    modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.large),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                else -> AssetHistoryTimeline(dialog.history, formats)
            }
        }
    }
}

@Composable
private fun NotesField(steps: AssetSteps, dialog: AssetStepDialog) {
    MahamTextField(
        state = steps.notes,
        label = stringResource(R.string.asset_notes),
        placeholder = stringResource(R.string.asset_notes),
        error = stringResource(R.string.asset_description_max_length).takeIf { dialog.notesTooLong },
        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
        readOnly = dialog.isWorking,
    )
}

@Composable
private fun StepButtons(confirmText: String, enabled: Boolean, dialog: AssetStepDialog, steps: AssetSteps) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        SecondaryButton(text = stringResource(R.string.cancel), onClick = steps::dismiss, enabled = !dialog.isWorking, modifier = Modifier.weight(1f))
        PrimaryButton(text = confirmText, onClick = steps::confirm, enabled = enabled, loading = dialog.isWorking, modifier = Modifier.weight(1f))
    }
}
