package solutions.maham.feature.tasks

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.theme.Spacing

/** The message of a refused text, in the words of the Flutter forms. */
@Composable
internal fun TaskTextError.message(rule: TaskTextRule): String = when (this) {
    TaskTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    TaskTextError.TOO_SHORT -> stringResource(R.string.minimum_minlength_characters_required, rule.minLength)
    TaskTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, rule.maxLength)
    TaskTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
}

/**
 * The files of a form: the picked and stored ones as tiles that open and can be removed, and a
 * way to add more while there is room.
 *
 * @param canAdd false once the field is full; the add tile is then hidden.
 */
@Composable
internal fun FileField(
    label: String,
    items: List<AttachmentItem>,
    onOpen: (AttachmentItem) -> Unit,
    onRemove: (AttachmentItem) -> Unit,
    onAdd: () -> Unit,
    canAdd: Boolean,
    modifier: Modifier = Modifier,
    error: String? = null,
) {
    val colors = MaterialTheme.colorScheme
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
        if (items.isEmpty()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(MaterialTheme.shapes.small)
                    .border(BorderStroke(1.dp, if (error != null) colors.error else colors.outline), MaterialTheme.shapes.small)
                    .clickable(role = Role.Button, onClick = onAdd)
                    .heightIn(min = 56.dp)
                    .padding(horizontal = Spacing.medium),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.upload_documents),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.onSurfaceVariant,
                )
                Icon(painterResource(R.drawable.ic_upload_document), contentDescription = null, tint = colors.onSurfaceVariant)
            }
        } else {
            AttachmentTiles(
                items = items,
                onOpen = onOpen,
                onRemove = onRemove,
                modifier = Modifier.padding(top = Spacing.small, end = Spacing.small),
                trailing = if (canAdd) {
                    { AddFileTile(onAdd) }
                } else {
                    null
                },
            )
        }
        if (error != null) {
            Text(error, style = MaterialTheme.typography.bodySmall, color = colors.error, modifier = Modifier.padding(start = Spacing.normal))
        }
    }
}

@Composable
private fun AddFileTile(onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Box(
        modifier = Modifier
            .size(64.dp)
            .clip(MaterialTheme.shapes.small)
            .border(BorderStroke(1.dp, colors.outline), MaterialTheme.shapes.small)
            .clickable(role = Role.Button, onClickLabel = stringResource(R.string.upload_documents), onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(painterResource(R.drawable.ic_add), contentDescription = stringResource(R.string.upload_documents), tint = colors.onSurfaceVariant)
    }
}

/** "Upload documents": a new photo from the camera, or files from the phone. */
@Composable
internal fun PickSourceSheet(onCamera: () -> Unit, onFiles: () -> Unit, onDismiss: () -> Unit) {
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.upload_documents)) {
        ListRow(
            title = stringResource(R.string.camera),
            leading = { Icon(painterResource(R.drawable.ic_camera), contentDescription = null) },
            onClick = onCamera,
        )
        ListRow(
            title = stringResource(R.string.upload_file),
            leading = { Icon(painterResource(R.drawable.ic_upload_document), contentDescription = null) },
            onClick = onFiles,
        )
    }
}
