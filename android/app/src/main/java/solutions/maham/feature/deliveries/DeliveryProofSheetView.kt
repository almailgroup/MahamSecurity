package solutions.maham.feature.deliveries

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryProofDraft
import solutions.maham.core.delivery.DeliveryProofMode
import solutions.maham.core.task.AttachmentRules
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ClockPickerDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SheetButtons
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.rememberFilePicker

/** "Report delivery", "Expect delivery" and "Received": type, due time, comment and proof. */
@Composable
internal fun DeliveryProofSheetView(
    sheet: DeliveryProofSheet,
    form: DeliveryProofForm,
    formats: DeliveryFormats,
    messenger: AppMessenger,
    onOpenFile: (AttachmentItem) -> Unit,
    onSave: () -> Unit,
) {
    var choosingType by rememberSaveable { mutableStateOf(false) }
    val cameraLabel = stringResource(R.string.camera_permission_label)
    val picker = rememberFilePicker(
        onPicked = form::onFilesPicked,
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )
    val draft = sheet.draft
    val language = currentLanguageCode
    MahamBottomSheet(onDismiss = form::close, scrollsContent = false) {
        if (choosingType) {
            OptionPage(
                title = stringResource(R.string.delivery_select_type),
                options = sheet.types,
                label = { it.titleFor(language) },
                isSelected = { it.id == draft.type?.id },
                emptyText = stringResource(R.string.delivery_no_types),
                searchable = false,
                onPick = {
                    form.chooseType(it)
                    choosingType = false
                },
                onBack = { choosingType = false },
            )
            return@MahamBottomSheet
        }
        // The fields scroll and the buttons stay at the foot, so saving is always in reach.
        Column(
            modifier = Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            val title = when (draft.mode) {
                DeliveryProofMode.REPORT_RECEIVED -> R.string.delivery_report
                DeliveryProofMode.EXPECT -> R.string.delivery_expect
                DeliveryProofMode.MARK_RECEIVED -> R.string.delivery_mark_received
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(stringResource(title), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)
                Text(
                    text = stringResource(if (draft.mode == DeliveryProofMode.MARK_RECEIVED) R.string.delivery_received_proof_hint else R.string.delivery_proof_required),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (draft.mode.needsType) {
                when {
                    sheet.typesLoading -> LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                    sheet.types.isEmpty() -> Text(stringResource(R.string.delivery_no_types), style = MaterialTheme.typography.bodyMedium)
                    else -> PickerField(
                        label = stringResource(R.string.delivery_select_type),
                        value = draft.type?.titleFor(language),
                        onClick = { choosingType = true },
                        onClear = null,
                        isOnlyOption = sheet.types.singleOrNull()?.let { it == draft.type } == true,
                    )
                }
            }
            if (draft.mode.needsSchedule) {
                PickerField(
                    label = stringResource(R.string.delivery_expected_date),
                    value = draft.expectedDate?.let(formats::day),
                    onClick = form::pickDate,
                    onClear = null,
                    iconRes = R.drawable.ic_calendar,
                )
                PickerField(
                    label = stringResource(R.string.delivery_expected_clock),
                    value = draft.expectedTime?.let(formats::clock),
                    onClick = form::pickTime,
                    onClear = null,
                    iconRes = R.drawable.ic_clock,
                )
            }
            MahamTextField(
                state = form.comment,
                label = stringResource(R.string.delivery_comment),
                placeholder = stringResource(R.string.delivery_comment_hint),
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                maxLength = DeliveryProofDraft.COMMENT_MAX,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            )
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                SecondaryButton(
                    text = stringResource(R.string.delivery_take_photo),
                    onClick = { if (form.makeRoomForFile()) picker.capturePhoto() },
                    leadingIcon = painterResource(R.drawable.ic_camera),
                )
                SecondaryButton(
                    text = stringResource(R.string.delivery_upload_file),
                    onClick = { if (form.makeRoomForFile()) picker.pickFiles(AttachmentRules.DELIVERY.mimeTypes) },
                    leadingIcon = painterResource(R.drawable.ic_upload_document),
                )
            }
            if (draft.files.isNotEmpty()) {
                val items = draft.files.map { AttachmentItem(location = it.path, name = it.name) to it }
                AttachmentTiles(
                    items = items.map { it.first },
                    onOpen = onOpenFile,
                    onRemove = { item -> items.firstOrNull { it.first == item }?.let { form.removeFile(it.second) } },
                    modifier = Modifier.padding(top = Spacing.small, end = Spacing.small),
                )
            }
            val error = sheet.error?.let { stringResource(deliveryProofErrorText(it)) }
                ?: stringResource(R.string.delivery_too_many_files).takeIf { sheet.tooManyFiles }
            if (error != null) Text(error, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
        }
        SheetButtons {
            PrimaryButton(
                text = stringResource(R.string.delivery_save),
                onClick = onSave,
                loading = sheet.isSaving,
                leadingIcon = painterResource(R.drawable.ic_tick),
                size = ButtonSize.KEY,
            )
            SecondaryButton(text = stringResource(R.string.cancel), onClick = form::close, enabled = !sheet.isSaving)
        }
    }
    if (sheet.pickingDate) {
        DayPickerDialog(
            selected = draft.expectedDate,
            earliest = sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = form::chooseDate,
            onDismiss = form::closePickers,
            initial = sheet.earliestDay,
        )
    }
    if (sheet.pickingTime) ClockPickerDialog(initial = draft.expectedTime, onPick = form::chooseTime, onDismiss = form::closePickers)
}
