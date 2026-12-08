package solutions.maham.designsystem.component

import android.media.MediaPlayer
import android.widget.MediaController
import android.widget.VideoView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.net.toUri
import coil3.compose.AsyncImage
import java.io.File
import solutions.maham.R
import solutions.maham.core.task.AttachmentKind
import solutions.maham.core.task.extensionOf
import solutions.maham.designsystem.message.MessageLayer
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openFileExternally

/**
 * A stored or picked file as a screen shows it.
 *
 * @property location the file's web address, or the path of a file picked on the phone.
 */
data class AttachmentItem(val location: String, val name: String, val kind: AttachmentKind = AttachmentKind.of(name)) {
    val isLocal: Boolean
        get() = !location.startsWith("http")

    companion object {
        /** A file whose name is the last part of its [location]. */
        fun of(location: String, name: String? = null) = AttachmentItem(
            location = location,
            name = name?.takeIf { it.isNotBlank() } ?: location.substringBefore('?').substringAfterLast('/'),
            kind = AttachmentKind.of(name?.takeIf { extensionOf(it).isNotEmpty() } ?: location),
        )
    }
}

/**
 * Files as a row of tiles that wraps: a photo shows itself, anything else an icon and its type.
 *
 * @param onRemove shows a remove button under every tile; null for files that stay.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AttachmentTiles(
    items: List<AttachmentItem>,
    onOpen: (AttachmentItem) -> Unit,
    modifier: Modifier = Modifier,
    tileSize: Dp = 64.dp,
    onRemove: ((AttachmentItem) -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    FlowRow(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
        verticalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
    ) {
        items.forEach { item ->
            AttachmentTile(item = item, size = tileSize, onClick = { onOpen(item) }, onRemove = onRemove?.let { remove -> { remove(item) } })
        }
        trailing?.invoke()
    }
}

/**
 * One file of [AttachmentTiles]. A removable file has its remove button under the tile, a
 * full touch target of its own, apart from the tile that opens the file.
 */
@Composable
fun AttachmentTile(item: AttachmentItem, size: Dp, onClick: () -> Unit, onRemove: (() -> Unit)? = null) {
    val colors = MaterialTheme.colorScheme
    val openLabel = stringResource(R.string.attachment_open, item.name)
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            modifier = Modifier
                .size(size)
                .clip(MaterialTheme.shapes.small)
                .border(BorderStroke(1.dp, colors.outlineVariant), MaterialTheme.shapes.small)
                .background(colors.surfaceContainerHigh)
                .clickable(role = Role.Image, onClick = onClick)
                .semantics { contentDescription = openLabel },
            contentAlignment = Alignment.Center,
        ) {
            if (item.kind == AttachmentKind.IMAGE) {
                AsyncImage(
                    model = if (item.isLocal) File(item.location) else item.location,
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Crop,
                )
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(
                        painter = painterResource(if (item.kind == AttachmentKind.VIDEO) R.drawable.ic_play else R.drawable.ic_upload_document),
                        contentDescription = null,
                        modifier = Modifier.size(IconSizes.listLeading),
                        tint = colors.onSurfaceVariant,
                    )
                    Text(
                        text = extensionOf(item.name).uppercase().ifEmpty { extensionOf(item.location).uppercase() },
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
        if (onRemove != null) {
            MahamIconButton(
                icon = painterResource(R.drawable.ic_delete),
                contentDescription = stringResource(R.string.attachment_remove, item.name),
                onClick = onRemove,
                tint = MahamTheme.destructive.content,
            )
        }
    }
}

/**
 * Shows [item]: a photo full screen with pinch to zoom, a video in the platform's player, and
 * anything else (a PDF) in the app the phone has for it.
 *
 * @param onUnavailable no app on the phone can open the file.
 */
@Composable
fun AttachmentViewer(item: AttachmentItem, onDismiss: () -> Unit, onUnavailable: () -> Unit) {
    when (item.kind) {
        AttachmentKind.IMAGE -> PhotoViewerDialog(
            model = if (item.isLocal) File(item.location) else item.location,
            description = item.name,
            onDismiss = onDismiss,
        )
        AttachmentKind.VIDEO -> VideoDialog(item = item, onDismiss = onDismiss, onUnavailable = onUnavailable)
        AttachmentKind.PDF, AttachmentKind.OTHER -> {
            val context = LocalContext.current
            val dismiss by rememberUpdatedState(onDismiss)
            val unavailable by rememberUpdatedState(onUnavailable)
            LaunchedEffect(item) {
                if (!context.openFileExternally(item.location, AttachmentKind.mimeTypeOf(item.name))) unavailable()
                dismiss()
            }
        }
    }
}

/** A picture over the whole window; two fingers zoom and move it. */
@Composable
fun PhotoViewerDialog(model: Any, description: String, onDismiss: () -> Unit) {
    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        MessageLayer()
        Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.9f))) {
            AsyncImage(
                model = model,
                contentDescription = description,
                modifier = Modifier
                    .fillMaxSize()
                    .padding(Spacing.normal)
                    .pointerInput(Unit) {
                        detectTransformGestures { _, pan, zoom, _ ->
                            scale = (scale * zoom).coerceIn(MIN_ZOOM, MAX_ZOOM)
                            // A picture at its own size stays where it is.
                            offset = if (scale > 1f) offset + pan else Offset.Zero
                        }
                    }
                    .graphicsLayer {
                        scaleX = scale
                        scaleY = scale
                        translationX = offset.x
                        translationY = offset.y
                    },
                contentScale = ContentScale.Fit,
            )
            OverlayCloseButton(onDismiss, Modifier.align(Alignment.TopEnd))
        }
    }
}

@Composable
private fun VideoDialog(item: AttachmentItem, onDismiss: () -> Unit, onUnavailable: () -> Unit) {
    val failed by rememberUpdatedState(onUnavailable)
    val dismiss by rememberUpdatedState(onDismiss)
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        MessageLayer()
        Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
            AndroidView(
                factory = { context ->
                    VideoView(context).apply {
                        val controls = MediaController(context)
                        controls.setAnchorView(this)
                        setMediaController(controls)
                        setVideoURI(if (item.isLocal) File(item.location).toUri() else item.location.toUri())
                        setOnPreparedListener(MediaPlayer::start)
                        setOnErrorListener { _, _, _ ->
                            failed()
                            dismiss()
                            true
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth().align(Alignment.Center),
                onRelease = VideoView::stopPlayback,
            )
            OverlayCloseButton(onDismiss, Modifier.align(Alignment.TopEnd))
        }
    }
}

/**
 * Closes a picture or a video shown over the whole window. On the dark dim the tinted shape of
 * a button would not show, so the icon sits on a dark disc; back closes the viewer too.
 */
@Composable
fun OverlayCloseButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    MahamIconButton(
        icon = painterResource(R.drawable.ic_close_circle),
        contentDescription = stringResource(R.string.close),
        onClick = onClick,
        modifier = modifier.padding(Spacing.small).background(Color.Black.copy(alpha = 0.5f), CircleShape),
        tint = Color.White,
    )
}

private const val MIN_ZOOM = 0.9f
private const val MAX_ZOOM = 3f
