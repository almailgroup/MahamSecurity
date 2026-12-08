package solutions.maham.feature.chat

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import java.io.File
import java.time.LocalDate
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.chat.ChatAttachmentKind
import solutions.maham.core.chat.ChatLoad
import solutions.maham.core.chat.ChatMediaItem
import solutions.maham.core.chat.ChatMediaKind
import solutions.maham.core.chat.ChatMessage
import solutions.maham.core.chat.ChatPendingLocation
import solutions.maham.core.chat.ChatReplyLabel
import solutions.maham.core.chat.ChatStopNotice
import solutions.maham.core.chat.ChatSystemLine
import solutions.maham.core.chat.PendingChatMedia
import solutions.maham.core.chat.chatFileName
import solutions.maham.core.chat.chatThumbnailKey
import solutions.maham.core.chat.location
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.PhotoViewerDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openMapAt

/** One conversation: its messages, the reply or edit banner, the attachments on their way, and the composer. */
@Composable
internal fun ChatConversationPane(state: ChatUiState, viewModel: ChatViewModel, modifier: Modifier = Modifier) {
    val chat = state.chat
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    Column(modifier = modifier.imePadding()) {
        Box(modifier = Modifier.weight(1f)) { Messages(state, viewModel, onOpenFile = { shownFile = it }) }
        if (chat.replyTo != null || chat.editingId != null) ComposeBanner(state, viewModel)
        if (chat.pendingMedia.isNotEmpty()) PendingRow(chat.pendingMedia, viewModel)
        chat.pendingLocation?.let { PendingLocation(it, viewModel) }
        if (chat.isStopped) StoppedBanner(state) else Composer(state, viewModel)
    }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { viewModel.onPickUnavailable() },
        )
    }
}

/** What the list of a conversation shows: a day, a group notice or a message. */
private sealed interface ChatRow {
    val key: String

    data class Day(val label: String, override val key: String) : ChatRow

    data class Notice(val message: ChatMessage, override val key: String) : ChatRow

    data class Bubble(val message: ChatMessage, val senderName: String?, override val key: String) : ChatRow
}

@Composable
private fun Messages(state: ChatUiState, viewModel: ChatViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    val chat = state.chat
    val controller = viewModel.controller
    if (chat.messagesStatus == ChatLoad.LOADING && chat.messages.isEmpty()) {
        LoadingState()
        return
    }
    if (chat.messagesStatus == ChatLoad.ERROR && chat.messages.isEmpty()) {
        EmptyState(
            title = stringResource(R.string.chat_load_messages_failed),
            message = stringResource(R.string.chat_try_again),
            icon = painterResource(R.drawable.ic_info),
            action = { SecondaryButton(text = stringResource(R.string.retry), onClick = controller::retryMessages) },
        )
        return
    }
    if (chat.messages.isEmpty()) {
        val name = if (chat.isGroupChat) {
            chat.activeGroup?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_groups)
        } else {
            chat.activePeer?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_unknown)
        }
        EmptyState(
            title = stringResource(R.string.chat_no_messages),
            message = stringResource(R.string.chat_start_with, name),
            icon = painterResource(R.drawable.ic_chat),
        )
        return
    }
    val formats = rememberChatFormats()
    val ordered = chat.messages.sortedBy { it.createdAt?.toEpochMilliseconds() ?: 0L }
    val rows = buildList {
        var previousDay: LocalDate? = null
        ordered.forEachIndexed { index, message ->
            val created = message.createdAt
            if (created != null) {
                val day = formats.day(created)
                if (day != previousDay) {
                    add(ChatRow.Day(formats.dateChip(created), "day-$day"))
                    previousDay = day
                }
            }
            if (message.isSystem) {
                add(ChatRow.Notice(message, message.key))
            } else {
                val previous = ordered.getOrNull(index - 1)
                val mine = message.sender == state.myId
                val first = previous == null || previous.sender != message.sender || previous.isSystem
                val sender = if (chat.isGroupChat && !mine && first) message.fromName?.trim()?.takeIf { it.isNotEmpty() } else null
                add(ChatRow.Bubble(message, sender, message.key))
            }
        }
    }.asReversed()
    val listState = rememberLazyListState()
    // The newest message is at the bottom; a new one, or another conversation, scrolls there.
    LaunchedEffect(chat.activeCommonId, chat.messages.size) { if (rows.isNotEmpty()) listState.animateScrollToItem(0) }
    LaunchedEffect(chat.scrollTick) {
        val target = chat.scrollToMessageId ?: return@LaunchedEffect
        val index = rows.indexOfFirst { it.key == target }
        if (index >= 0) listState.animateScrollToItem(index)
    }
    LazyColumn(
        state = listState,
        reverseLayout = true,
        contentPadding = PaddingValues(Spacing.medium),
        verticalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        itemsIndexed(rows, key = { _, row -> row.key }) { _, row ->
            when (row) {
                is ChatRow.Day -> DayChip(row.label)
                is ChatRow.Notice -> Text(
                    ChatSystemLine.of(row.message.systemEvent, row.message.text, state.myId).text(),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.large),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
                is ChatRow.Bubble -> MessageBubble(
                    message = row.message,
                    mine = row.message.sender == state.myId,
                    highlighted = chat.highlightedMessageId == row.message.key,
                    senderName = row.senderName,
                    clock = row.message.createdAt?.let(formats::clock).orEmpty(),
                    viewModel = viewModel,
                    onOpenFile = onOpenFile,
                )
            }
        }
    }
}

@Composable
private fun DayChip(label: String) {
    Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Surface(shape = CircleShape, color = MaterialTheme.colorScheme.surfaceContainerHighest) {
            Text(label, modifier = Modifier.padding(horizontal = Spacing.medium, vertical = Spacing.xSmall), style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun MessageBubble(
    message: ChatMessage,
    mine: Boolean,
    highlighted: Boolean,
    senderName: String?,
    clock: String,
    viewModel: ChatViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val background = if (mine) colors.primary else colors.surfaceContainerHighest
    val content = if (mine) colors.onPrimary else colors.onSurface
    val meta = if (mine) colors.onPrimary.copy(alpha = 0.75f) else colors.onSurfaceVariant
    val shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomStart = if (mine) 16.dp else 4.dp, bottomEnd = if (mine) 4.dp else 16.dp)
    val border = when {
        highlighted -> BorderStroke(2.dp, colors.primary)
        mine -> null
        else -> BorderStroke(1.dp, colors.outline.copy(alpha = 0.4f))
    }
    val maxWidth = with(LocalDensity.current) { (LocalWindowInfo.current.containerSize.width * 0.75f).toDp() }
    val context = LocalContext.current
    val location = message.location()
    val reply = ChatReplyLabel.of(message.reply).text()
    Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
        senderName?.let {
            Text(
                it,
                modifier = Modifier.padding(horizontal = Spacing.xSmall),
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold,
                color = colors.primary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Column(
            modifier = Modifier
                .widthIn(max = maxWidth)
                .clip(shape)
                .background(background)
                .then(if (border != null) Modifier.border(border, shape) else Modifier)
                .combinedClickable(onClick = {}, onLongClick = { viewModel.showMessageMenu(message) })
                .padding(start = Spacing.medium, end = Spacing.medium, top = Spacing.small, bottom = 6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (reply.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .clickable(role = Role.Button) { viewModel.controller.focusMessage(message.replyMsgId ?: message.reply?.id) }
                        .heightIn(min = Sizes.touchTarget),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(modifier = Modifier.width(2.dp).height(32.dp).background(if (mine) colors.onPrimary.copy(alpha = 0.85f) else colors.primary))
                    Text(
                        reply,
                        modifier = Modifier.padding(start = Spacing.small),
                        style = MaterialTheme.typography.labelMedium,
                        color = meta,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            message.media.forEach { item -> MediaTile(item, message, mine, viewModel, onOpenFile) }
            if (location != null) {
                LocationCard(
                    address = location.address,
                    mine = mine,
                    onClick = {
                        if (!context.openMapAt(location.latitude, location.longitude)) viewModel.onPickUnavailable()
                    },
                )
            } else if (message.text.isNotBlank()) {
                Text(message.text, style = MaterialTheme.typography.bodyMedium, color = content)
            }
            Row(modifier = Modifier.align(Alignment.End), horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                if (message.editAt != null) Text(stringResource(R.string.chat_edited), style = MaterialTheme.typography.labelSmall, color = meta)
                Text(clock, style = MaterialTheme.typography.labelSmall, color = meta)
            }
        }
    }
}

@Composable
private fun LocationCard(address: String, mine: Boolean, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val tint = if (mine) colors.onPrimary else colors.primary
    Row(
        modifier = Modifier
            .clip(MaterialTheme.shapes.small)
            .background(if (mine) colors.onPrimary.copy(alpha = 0.12f) else colors.surfaceContainerHigh)
            .clickable(role = Role.Button, onClick = onClick)
            .heightIn(min = Sizes.touchTarget)
            .padding(Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(painterResource(R.drawable.ic_location), contentDescription = null, tint = tint, modifier = Modifier.size(IconSizes.listLeading))
        Text(
            address.ifEmpty { stringResource(R.string.location) },
            style = MaterialTheme.typography.bodyMedium,
            color = if (mine) colors.onPrimary else colors.onSurface,
        )
    }
}

@Composable
private fun MediaTile(item: ChatMediaItem, message: ChatMessage, mine: Boolean, viewModel: ChatViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val url = viewModel.mediaUrl(item.key) ?: return
    val name = item.displayName.ifEmpty { item.key }
    val fileName = chatFileName(name)
    when (ChatMediaKind.of(item, message.type)) {
        ChatMediaKind.IMAGE -> AsyncImage(
            model = url,
            contentDescription = stringResource(R.string.chat_photo),
            modifier = Modifier
                .width(220.dp)
                .height(180.dp)
                .clip(MaterialTheme.shapes.medium)
                .background(colors.surfaceContainerHigh)
                .clickable(role = Role.Image) { onOpenFile(AttachmentItem.of(url, fileName.ifEmpty { "image.jpg" })) },
            contentScale = ContentScale.Crop,
        )
        ChatMediaKind.VIDEO -> {
            val thumbnail = viewModel.mediaUrl(item.thumbnailKey ?: chatThumbnailKey(item.key))
            Box(
                modifier = Modifier
                    .width(220.dp)
                    .height(180.dp)
                    .clip(MaterialTheme.shapes.medium)
                    .background(colors.surfaceContainerHigh)
                    .clickable(role = Role.Button) { onOpenFile(AttachmentItem.of(url, fileName.ifEmpty { "video.mp4" })) },
                contentAlignment = Alignment.Center,
            ) {
                if (thumbnail != null) {
                    AsyncImage(model = thumbnail, contentDescription = null, modifier = Modifier.matchParentSize(), contentScale = ContentScale.Crop)
                }
                Surface(shape = CircleShape, color = colors.scrim.copy(alpha = 0.55f), contentColor = colors.surface) {
                    Icon(
                        painterResource(R.drawable.ic_play),
                        contentDescription = stringResource(R.string.chat_video),
                        modifier = Modifier.padding(Spacing.small).size(32.dp),
                    )
                }
            }
        }
        else -> {
            val kind = ChatMediaKind.of(item, message.type)
            val (icon, label) = when (kind) {
                ChatMediaKind.PDF -> R.drawable.ic_pdf to R.string.chat_pdf
                ChatMediaKind.DOCUMENT -> R.drawable.ic_document to R.string.chat_document
                ChatMediaKind.AUDIO -> R.drawable.ic_audio to R.string.chat_audio
                else -> R.drawable.ic_upload_document to R.string.chat_media
            }
            Row(
                modifier = Modifier
                    .width(240.dp)
                    .clip(MaterialTheme.shapes.small)
                    .background(if (mine) colors.onPrimary.copy(alpha = 0.12f) else colors.surfaceContainerHigh)
                    .clickable(role = Role.Button) { onOpenFile(AttachmentItem.of(url, fileName.ifEmpty { null })) }
                    .padding(horizontal = Spacing.small, vertical = Spacing.medium),
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(painterResource(icon), contentDescription = null, tint = if (mine) colors.onPrimary else colors.primary, modifier = Modifier.size(IconSizes.listLeading))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        fileName.ifEmpty { stringResource(label) },
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (mine) colors.onPrimary else colors.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        stringResource(label),
                        style = MaterialTheme.typography.labelSmall,
                        color = if (mine) colors.onPrimary.copy(alpha = 0.75f) else colors.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun ComposeBanner(state: ChatUiState, viewModel: ChatViewModel) {
    val chat = state.chat
    val colors = MaterialTheme.colorScheme
    val editing = chat.editingId != null
    val preview = if (editing) viewModel.composer.text.toString() else chat.replyTo?.text.orEmpty()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = Spacing.medium, vertical = Spacing.xSmall)
            .clip(MaterialTheme.shapes.small)
            .background(colors.surfaceContainerHighest)
            .padding(start = Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f).padding(vertical = Spacing.small)) {
            Text(
                stringResource(if (editing) R.string.edit else R.string.chat_reply),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = colors.primary,
            )
            Text(preview, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        MahamIconButton(
            icon = painterResource(R.drawable.ic_close_circle),
            contentDescription = stringResource(R.string.cancel),
            onClick = viewModel.controller::cancelComposeExtra,
        )
    }
}

@Composable
private fun PendingRow(items: List<PendingChatMedia>, viewModel: ChatViewModel) {
    val colors = MaterialTheme.colorScheme
    LazyRow(
        contentPadding = PaddingValues(horizontal = Spacing.medium, vertical = Spacing.xSmall),
        horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
    ) {
        itemsIndexed(items) { index, item ->
            // The remove button sits under the file, at full size, instead of a small cross on its corner.
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                    modifier = Modifier.size(64.dp).clip(MaterialTheme.shapes.small).background(colors.surfaceContainerHigh),
                    contentAlignment = Alignment.Center,
                ) {
                    if (item.kind == ChatAttachmentKind.IMAGE) {
                        AsyncImage(model = File(item.localPath), contentDescription = item.name, modifier = Modifier.matchParentSize(), contentScale = ContentScale.Crop)
                    } else {
                        Icon(painterResource(item.kind.icon), contentDescription = item.name, tint = colors.primary)
                    }
                }
                MahamIconButton(
                    icon = painterResource(R.drawable.ic_delete),
                    contentDescription = stringResource(R.string.attachment_remove, item.name),
                    onClick = { viewModel.controller.removePending(index) },
                    tint = MahamTheme.destructive.content,
                )
            }
        }
    }
}

private val ChatAttachmentKind.icon: Int
    get() = when (this) {
        ChatAttachmentKind.IMAGE -> R.drawable.ic_image
        ChatAttachmentKind.VIDEO -> R.drawable.ic_videocam
        ChatAttachmentKind.AUDIO -> R.drawable.ic_audio
        ChatAttachmentKind.PDF -> R.drawable.ic_pdf
        ChatAttachmentKind.DOCUMENT -> R.drawable.ic_document
    }

@Composable
private fun PendingLocation(location: ChatPendingLocation, viewModel: ChatViewModel) {
    val context = LocalContext.current
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.medium, vertical = Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = Modifier.weight(1f)) {
            LocationCard(
                address = location.address,
                mine = false,
                onClick = { if (!context.openMapAt(location.latitude, location.longitude)) viewModel.onPickUnavailable() },
            )
        }
        MahamIconButton(
            icon = painterResource(R.drawable.ic_close_circle),
            contentDescription = stringResource(R.string.cancel),
            onClick = viewModel.controller::clearPendingLocation,
        )
    }
}

@Composable
private fun StoppedBanner(state: ChatUiState) {
    val colors = MaterialTheme.colorScheme
    Text(
        stringResource(ChatStopNotice.of(state.chat.stopReason, state.viewer.accountType).textRes()),
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(start = Spacing.medium, end = Spacing.medium, top = Spacing.xSmall, bottom = Spacing.medium)
            .clip(MaterialTheme.shapes.small)
            .background(colors.errorContainer.copy(alpha = 0.4f))
            .padding(Spacing.medium),
        style = MaterialTheme.typography.bodySmall,
        color = colors.error,
    )
}

@Composable
private fun Composer(state: ChatUiState, viewModel: ChatViewModel) {
    val chat = state.chat
    val colors = MaterialTheme.colorScheme
    Surface(color = colors.surface) {
        Column(
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(start = Spacing.xSmall, end = Spacing.normal, top = Spacing.small, bottom = Spacing.small),
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                MahamIconButton(
                    icon = painterResource(R.drawable.ic_attach),
                    contentDescription = stringResource(R.string.upload_file),
                    onClick = viewModel::openAttachments,
                    enabled = chat.editingId == null && !chat.uploading,
                )
                OutlinedTextField(
                    state = viewModel.composer,
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = Sizes.touchTarget),
                    placeholder = { Text(stringResource(R.string.chat_write_message)) },
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 1, maxHeightInLines = 4),
                    shape = RoundedCornerShape(24.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = colors.surfaceContainerHighest,
                        unfocusedContainerColor = colors.surfaceContainerHighest,
                        unfocusedBorderColor = colors.surfaceContainerHighest,
                    ),
                )
            }
            // Sending is the main action of a conversation: a full-width button with its word.
            // With nothing written it stays tappable and only buzzes: the empty field says enough.
            val send = stringResource(R.string.send)
            KeyActionButton(
                text = send,
                icon = painterResource(R.drawable.ic_send),
                onClick = viewModel.controller::send,
                modifier = Modifier.padding(start = Spacing.medium).semantics { contentDescription = send },
                enabled = chat.canSend && chat.hasMessageToSend(viewModel.composer.text.toString()),
                loading = chat.uploading,
                onIncomplete = if (chat.canSend) ({}) else null,
            )
        }
    }
}

/** The attachment choices of the composer. */
@Composable
internal fun ChatAttachmentSheet(viewModel: ChatViewModel, pickers: ChatPickers) {
    MahamBottomSheet(onDismiss = viewModel::closeAttachments) {
        val choose = { open: () -> Unit ->
            viewModel.closeAttachments()
            open()
        }
        ListRow(title = stringResource(R.string.photos_permission_label), leading = { SheetIcon(R.drawable.ic_image) }, onClick = { choose(pickers.photos) })
        ListRow(title = stringResource(R.string.chat_video), leading = { SheetIcon(R.drawable.ic_videocam) }, onClick = { choose(pickers.videos) })
        ListRow(title = stringResource(R.string.camera), leading = { SheetIcon(R.drawable.ic_camera) }, onClick = { choose(pickers.camera) })
        ListRow(title = stringResource(R.string.chat_pdf), leading = { SheetIcon(R.drawable.ic_pdf) }, onClick = { choose(pickers.pdfs) })
        ListRow(title = stringResource(R.string.chat_document), leading = { SheetIcon(R.drawable.ic_document) }, onClick = { choose(pickers.documents) })
        ListRow(title = stringResource(R.string.location), leading = { SheetIcon(R.drawable.ic_location) }, onClick = viewModel::chooseLocation)
    }
}

@Composable
private fun SheetIcon(icon: Int) {
    Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(IconSizes.listLeading))
}

/** Reply, edit and delete of one message (a long press). */
@Composable
internal fun ChatMessageMenu(message: ChatMessage, state: ChatUiState, viewModel: ChatViewModel) {
    val mine = message.sender == state.myId
    val canReply = !state.chat.isStopped
    val canEdit = mine && viewModel.controller.canEdit(message)
    MahamBottomSheet(onDismiss = viewModel::dismissMessageMenu) {
        if (canReply) ListRow(title = stringResource(R.string.chat_reply), leading = { SheetIcon(R.drawable.ic_reply) }, onClick = { viewModel.reply(message) })
        if (canEdit) ListRow(title = stringResource(R.string.edit), leading = { SheetIcon(R.drawable.ic_edit) }, onClick = { viewModel.edit(message) })
        if (mine) {
            ListRow(
                title = stringResource(R.string.delete),
                leading = { Icon(painterResource(R.drawable.ic_delete), contentDescription = null, tint = MaterialTheme.colorScheme.error) },
                onClick = { viewModel.delete(message) },
            )
        }
    }
}

/** "View Profile" of the other person of a one-to-one conversation. */
@Composable
internal fun ChatProfileSheet(state: ChatUiState, viewModel: ChatViewModel) {
    val peer = state.chat.activePeer ?: return
    val name = peer.displayName.ifEmpty { stringResource(R.string.chat_unknown) }
    val imageUrl = viewModel.mediaUrl(peer.profileImage)
    var viewingPhoto by remember { mutableStateOf(false) }
    MahamBottomSheet(onDismiss = viewModel::dismissProfile, title = stringResource(R.string.chat_view_profile)) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            Box(modifier = if (imageUrl != null) Modifier.clickable(role = Role.Image) { viewingPhoto = true } else Modifier) {
                Avatar(name = null, imageUrl = imageUrl, size = 88.dp)
            }
            Text(name, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
            chatRoleLabelRes(peer.userType)?.let {
                Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primary.copy(alpha = 0.12f)) {
                    Text(
                        stringResource(it),
                        modifier = Modifier.padding(horizontal = Spacing.medium, vertical = Spacing.xSmall),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary,
                    )
                }
            }
        }
        peer.email?.takeIf { it.isNotBlank() }?.let { email ->
            ListRow(title = email, leading = { Icon(painterResource(R.drawable.ic_email), contentDescription = stringResource(R.string.email)) })
        }
        peer.mobile?.takeIf { it.isNotBlank() }?.let { mobile ->
            ListRow(title = mobile, leading = { Icon(painterResource(R.drawable.ic_profile), contentDescription = null) })
        }
    }
    if (viewingPhoto && imageUrl != null) PhotoViewerDialog(model = imageUrl, description = name, onDismiss = { viewingPhoto = false })
}

/** Where the phone is, to send as a message ("Send Current Location"). */
@Composable
internal fun ChatLocationSheetView(sheet: ChatLocationSheet, viewModel: ChatViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissLocation, title = stringResource(R.string.select_location)) {
        when (sheet) {
            ChatLocationSheet.Locating -> Box(modifier = Modifier.fillMaxWidth().padding(Spacing.large), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
            ChatLocationSheet.Unavailable -> Text(
                stringResource(R.string.location_required),
                modifier = Modifier.fillMaxWidth().padding(Spacing.normal),
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
            )
            is ChatLocationSheet.Found -> Column(
                modifier = Modifier.padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                    Icon(painterResource(R.drawable.ic_location), contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Text(sheet.location.address.ifEmpty { stringResource(R.string.location) }, style = MaterialTheme.typography.bodyMedium)
                }
                sheet.location.accuracyMeters?.let { accuracy ->
                    Text(
                        stringResource(R.string.chat_accurate_to, String.format(Locale.ROOT, "%.2f", accuracy)),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                PrimaryButton(
                    text = stringResource(R.string.chat_send_current_location),
                    onClick = { viewModel.shareLocation(sheet.location) },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}
