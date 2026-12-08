package solutions.maham.designsystem.component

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
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * The files of a form: the picked and stored ones as tiles that open and can be removed, and a
 * way to add more while there is room.
 *
 * @param canAdd false once the field is full; the add tile is then hidden.
 * @param onRemove null for files that cannot be taken out, such as those of a form that can
 *   no longer be changed; [onAdd] likewise.
 */
@Composable
fun FileField(
    label: String,
    items: List<AttachmentItem>,
    onOpen: (AttachmentItem) -> Unit,
    onRemove: ((AttachmentItem) -> Unit)?,
    onAdd: (() -> Unit)?,
    canAdd: Boolean,
    modifier: Modifier = Modifier,
    error: String? = null,
) {
    val colors = MaterialTheme.colorScheme
    Column(modifier = modifier.then(errorAnchor(error != null)).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
        if (items.isEmpty()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(MaterialTheme.shapes.small)
                    .border(BorderStroke(1.dp, if (error != null) colors.error else colors.outline), MaterialTheme.shapes.small)
                    .clickable(enabled = onAdd != null, role = Role.Button, onClick = { onAdd?.invoke() })
                    .heightIn(min = Sizes.touchTarget)
                    .padding(horizontal = Spacing.medium),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.upload_documents),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.onSurfaceVariant,
                )
                Icon(
                    painter = painterResource(R.drawable.ic_upload_document),
                    contentDescription = null,
                    modifier = Modifier.size(IconSizes.listLeading),
                    tint = colors.onSurfaceVariant,
                )
            }
        } else {
            AttachmentTiles(
                items = items,
                onOpen = onOpen,
                onRemove = onRemove,
                modifier = Modifier.padding(top = Spacing.small, end = Spacing.small),
                trailing = if (canAdd && onAdd != null) {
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
        Icon(
            painter = painterResource(R.drawable.ic_add),
            contentDescription = stringResource(R.string.upload_documents),
            modifier = Modifier.size(IconSizes.listLeading),
            tint = colors.onSurfaceVariant,
        )
    }
}

/** "Upload documents": a new photo from the camera, or files from the phone. */
@Composable
fun PickSourceSheet(onCamera: () -> Unit, onFiles: () -> Unit, onDismiss: () -> Unit) {
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.upload_documents)) {
        ListRow(
            title = stringResource(R.string.camera),
            leading = { MenuIcon(R.drawable.ic_camera) },
            onClick = onCamera,
        )
        ListRow(
            title = stringResource(R.string.upload_file),
            leading = { MenuIcon(R.drawable.ic_upload_document) },
            onClick = onFiles,
        )
    }
}
