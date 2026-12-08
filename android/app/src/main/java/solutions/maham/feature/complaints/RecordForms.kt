package solutions.maham.feature.complaints

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.PickSourceSheet
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.FilePicker
import solutions.maham.platform.rememberFilePicker

/*
 * The parts the complaint and incident report forms share: their files, the source sheet of
 * a new file, the button at their foot and a field that is still loading.
 */

/**
 * The files of a form: the stored ones that are kept and the picked ones, which open on a tap
 * and can be taken out.
 */
@Composable
internal fun RecordFilesField(
    label: String,
    stored: List<AttachedFile>,
    picked: List<LocalFile>,
    fileUrl: (String) -> String?,
    canAdd: Boolean,
    onAdd: () -> Unit,
    onOpen: (AttachmentItem) -> Unit,
    onRemoveStored: (AttachedFile) -> Unit,
    onRemovePicked: (LocalFile) -> Unit,
) {
    val storedItems = stored.mapNotNull { file -> file.fileUrl?.let(fileUrl)?.let { file to AttachmentItem.of(it, file.name) } }
    val pickedItems = picked.map { it to AttachmentItem(location = it.path, name = it.name) }
    FileField(
        label = label,
        items = storedItems.map { it.second } + pickedItems.map { it.second },
        onOpen = onOpen,
        onRemove = { item ->
            pickedItems.firstOrNull { it.second == item }?.let { onRemovePicked(it.first) }
                ?: storedItems.firstOrNull { it.second == item }?.let { onRemoveStored(it.first) }
        },
        onAdd = onAdd,
        canAdd = canAdd,
    )
}

/** The picker of a form's files: the system's document picker, or a photo from the camera. */
@Composable
internal fun rememberRecordFilePicker(messenger: AppMessenger, onPicked: (List<LocalFile>) -> Unit): FilePicker {
    val cameraLabel = stringResource(R.string.camera_permission_label)
    return rememberFilePicker(
        onPicked = onPicked,
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )
}

/** "Upload documents": the camera, or the files of the [rules]. */
@Composable
internal fun RecordFileSourceSheet(picker: FilePicker, rules: AttachmentRules, onDismiss: () -> Unit) {
    PickSourceSheet(
        onCamera = {
            onDismiss()
            picker.capturePhoto()
        },
        onFiles = {
            onDismiss()
            picker.pickFiles(rules.mimeTypes)
        },
        onDismiss = onDismiss,
    )
}

/**
 * The button at the foot of a form, or of any screen whose main action it is: a key action,
 * across the width, with a tick unless [leadingIcon] names a better icon.
 *
 * @param onIncomplete keeps the button of an unfinished form tappable; see [KeyActionButton].
 */
@Composable
internal fun FormSubmitBar(
    text: String,
    enabled: Boolean,
    loading: Boolean,
    onClick: () -> Unit,
    leadingIcon: Painter? = null,
    onIncomplete: (() -> Unit)? = null,
) {
    BottomActionBar {
        KeyActionButton(
            text = text,
            icon = leadingIcon ?: painterResource(R.drawable.ic_tick),
            onClick = onClick,
            enabled = enabled || loading,
            loading = loading,
            onIncomplete = onIncomplete,
        )
    }
}

/** A field whose options are still being read: its label over a spinner. */
@Composable
internal fun LoadingField(label: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box(modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
        }
    }
}

/** A field that has nothing to offer: its label over a note. */
@Composable
internal fun FieldNote(label: String, note: String, isError: Boolean = true) {
    // An error note is what keeps a form from being sent; the tap on its button scrolls here.
    Column(modifier = errorAnchor(isError), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            text = note,
            style = MaterialTheme.typography.bodySmall,
            color = if (isError) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
        )
    }
}
