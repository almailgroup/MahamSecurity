package solutions.maham.feature.chat

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import solutions.maham.R
import solutions.maham.core.chat.ChatLimits
import solutions.maham.core.chat.ChatPane
import solutions.maham.core.chat.ChatPickSource
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.BackButton
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.FusedDeviceLocator
import solutions.maham.platform.PickedFiles
import solutions.maham.platform.rememberFilePicker

/**
 * The chat (`ChatFlowView`): the inbox, a new conversation, a conversation, and the groups,
 * one at a time on the same screen, with back stepping through them as in the Flutter app.
 */
@Composable
internal fun ChatScreen(viewModel: ChatViewModel, messenger: AppMessenger, onClose: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val chat = state.chat
    val pickers = rememberChatPickers(viewModel, messenger)
    val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationPermission(answers.values.any { it })
    }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ChatEvent.AskLocationPermission -> askLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
            }
        }
    }

    BackHandler(enabled = chat.pane != ChatPane.INBOX) { viewModel.back() }

    Scaffold(
        topBar = { ChatTopBar(state, viewModel, onBack = { if (!viewModel.back()) onClose() }) },
        containerColor = MaterialTheme.colorScheme.background,
        contentColor = MaterialTheme.colorScheme.onBackground,
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when (chat.pane) {
            ChatPane.INBOX -> ChatInboxPane(state, viewModel, modifier = area)
            ChatPane.CONTACTS -> ChatContactsPane(state, viewModel, modifier = area)
            ChatPane.THREAD -> ChatConversationPane(state, viewModel, modifier = area)
            ChatPane.CREATE_GROUP -> ChatMemberPickerPane(state, viewModel, creating = true, modifier = area)
            ChatPane.ADD_MEMBERS -> ChatMemberPickerPane(state, viewModel, creating = false, modifier = area)
            ChatPane.GROUP_MEMBERS -> ChatGroupInfoPane(state, viewModel, modifier = area)
            ChatPane.EDIT_GROUP -> ChatEditGroupPane(state, viewModel, pickers, modifier = area)
        }
    }

    state.dialog?.let { dialog -> ChatDialogView(dialog, viewModel) }
    if (state.showingProfile) ChatProfileSheet(state, viewModel)
    state.location?.let { ChatLocationSheetView(it, viewModel) }
    state.menuFor?.let { ChatMessageMenu(it, state, viewModel) }
    if (state.choosingAttachment) ChatAttachmentSheet(viewModel, pickers)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ChatTopBar(state: ChatUiState, viewModel: ChatViewModel, onBack: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    TopAppBar(
        title = { ChatTitle(state, viewModel) },
        navigationIcon = { BackButton(onBack) },
        actions = { ChatActions(state, viewModel) },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = colors.surface,
            navigationIconContentColor = colors.onSurface,
            titleContentColor = colors.onSurface,
            actionIconContentColor = colors.onSurface,
        ),
    )
}

@Composable
private fun ChatTitle(state: ChatUiState, viewModel: ChatViewModel) {
    val chat = state.chat
    when (chat.pane) {
        ChatPane.CONTACTS -> Text(stringResource(R.string.chat_new))
        ChatPane.CREATE_GROUP -> Text(stringResource(R.string.chat_create_group))
        ChatPane.ADD_MEMBERS -> Text(stringResource(R.string.chat_group_add_members))
        ChatPane.GROUP_MEMBERS -> Text(stringResource(R.string.chat_group_info))
        ChatPane.EDIT_GROUP -> Text(stringResource(R.string.chat_group_edit))
        ChatPane.THREAD -> {
            if (chat.isGroupChat) {
                val group = chat.activeGroup
                val name = group?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_groups)
                PersonTitle(
                    name = name,
                    subtitle = stringResource(R.string.chat_group_member_count, (group?.memberCount ?: 0).toString()),
                    imageUrl = viewModel.mediaUrl(group?.image),
                    onClick = viewModel.controller::openGroupMembers,
                )
            } else {
                val peer = chat.activePeer
                PersonTitle(
                    name = peer?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_unknown),
                    subtitle = chatRoleLabelRes(peer?.userType)?.let { stringResource(it) },
                    imageUrl = viewModel.mediaUrl(peer?.profileImage),
                    onClick = if (peer != null) viewModel::showProfile else null,
                )
            }
        }
        ChatPane.INBOX -> if (state.searchingInbox) {
            val focus = remember { FocusRequester() }
            LaunchedEffect(Unit) { focus.requestFocus() }
            TextField(
                state = viewModel.inboxSearch,
                modifier = Modifier.focusRequester(focus),
                placeholder = { Text(stringResource(R.string.chat_search_conversations)) },
                lineLimits = TextFieldLineLimits.SingleLine,
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = Color.Transparent,
                    unfocusedContainerColor = Color.Transparent,
                    focusedIndicatorColor = Color.Transparent,
                    unfocusedIndicatorColor = Color.Transparent,
                ),
            )
        } else {
            Text(stringResource(R.string.chat))
        }
    }
}

@Composable
private fun PersonTitle(name: String, subtitle: String?, imageUrl: String?, onClick: (() -> Unit)?) {
    val click = if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier
    Row(
        modifier = click,
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = null, imageUrl = imageUrl, size = 36.dp)
        Column {
            Text(name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (!subtitle.isNullOrEmpty()) {
                Text(
                    subtitle,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun ChatActions(state: ChatUiState, viewModel: ChatViewModel) {
    val chat = state.chat
    val controller = viewModel.controller
    when (chat.pane) {
        ChatPane.INBOX -> {
            IconButton(onClick = viewModel::toggleInboxSearch) {
                Icon(
                    painter = painterResource(if (state.searchingInbox) R.drawable.ic_close_circle else R.drawable.ic_search),
                    contentDescription = stringResource(if (state.searchingInbox) R.string.cancel else R.string.search),
                )
            }
            if (state.canCreateGroup) {
                var open by remember { mutableStateOf(false) }
                Box {
                    IconButton(onClick = { open = true }) {
                        Icon(painterResource(R.drawable.ic_add), contentDescription = stringResource(R.string.chat_new))
                    }
                    DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                        MenuItem(R.string.chat_new, R.drawable.ic_chat) {
                            open = false
                            controller.openNewChat()
                        }
                        MenuItem(R.string.chat_create_group, R.drawable.ic_group_add) {
                            open = false
                            controller.openCreateGroup()
                        }
                    }
                }
            } else {
                IconButton(onClick = controller::openNewChat) {
                    Icon(painterResource(R.drawable.ic_add), contentDescription = stringResource(R.string.chat_new))
                }
            }
        }
        ChatPane.THREAD -> {
            var open by remember { mutableStateOf(false) }
            Box {
                IconButton(onClick = { open = true }) {
                    Icon(painterResource(R.drawable.ic_more), contentDescription = stringResource(R.string.more_options))
                }
                DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                    val pick = { action: () -> Unit ->
                        open = false
                        action()
                    }
                    if (chat.isGroupChat) {
                        MenuItem(R.string.chat_group_members, R.drawable.ic_multi_person) { pick(controller::openGroupMembers) }
                        if (chat.isGroupAdmin) MenuItem(R.string.chat_group_edit, R.drawable.ic_edit) { pick(controller::openEditGroup) }
                        if (chat.messages.isNotEmpty()) {
                            MenuItem(R.string.chat_clear, R.drawable.ic_delete, destructive = true) { pick { viewModel.ask(ChatDialog.ClearChat) } }
                        }
                        if (chat.isGroupAdmin) {
                            MenuItem(R.string.chat_group_delete, R.drawable.ic_delete, destructive = true) { pick { viewModel.ask(ChatDialog.DeleteGroup) } }
                        } else {
                            MenuItem(R.string.chat_group_leave, R.drawable.ic_logout, destructive = true) { pick { viewModel.ask(ChatDialog.LeaveGroup) } }
                        }
                    } else {
                        MenuItem(R.string.chat_view_profile, R.drawable.ic_profile) { pick(viewModel::showProfile) }
                        if (chat.messages.isNotEmpty()) {
                            MenuItem(R.string.chat_clear, R.drawable.ic_delete, destructive = true) { pick { viewModel.ask(ChatDialog.ClearChat) } }
                        }
                        MenuItem(R.string.chat_delete, R.drawable.ic_delete, destructive = true) { pick { viewModel.ask(ChatDialog.DeleteConversation) } }
                    }
                }
            }
        }
        else -> Unit
    }
}

@Composable
private fun MenuItem(label: Int, icon: Int, destructive: Boolean = false, onClick: () -> Unit) {
    val tint = if (destructive) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface
    DropdownMenuItem(
        text = { Text(stringResource(label), color = tint) },
        leadingIcon = { Icon(painterResource(icon), contentDescription = null, tint = tint, modifier = Modifier.size(20.dp)) },
        onClick = onClick,
    )
}

@Composable
private fun ChatDialogView(dialog: ChatDialog, viewModel: ChatViewModel) {
    val (title, message, confirm) = when (dialog) {
        ChatDialog.ClearChat -> Triple(stringResource(R.string.chat_clear_title), stringResource(R.string.chat_clear_confirm), stringResource(R.string.ok))
        ChatDialog.DeleteConversation ->
            Triple(stringResource(R.string.chat_delete_title), stringResource(R.string.chat_delete_confirm), stringResource(R.string.ok))
        ChatDialog.DeleteGroup ->
            Triple(stringResource(R.string.chat_group_delete_title), stringResource(R.string.chat_group_delete_confirm), stringResource(R.string.ok))
        ChatDialog.LeaveGroup ->
            Triple(stringResource(R.string.chat_group_leave_title), stringResource(R.string.chat_group_leave_confirm), stringResource(R.string.ok))
        is ChatDialog.RemoveMember -> Triple(
            stringResource(R.string.chat_group_remove_title),
            stringResource(R.string.chat_group_remove_confirm, dialog.member.displayName),
            stringResource(R.string.remove),
        )
    }
    ConfirmationDialog(
        title = title,
        message = message,
        confirmLabel = confirm,
        onConfirm = viewModel::confirmDialog,
        onDismiss = viewModel::dismissDialog,
        destructive = true,
    )
}

/** The pickers of the chat: photos, videos, the camera, PDFs, documents and a group's picture. */
internal class ChatPickers(
    val photos: () -> Unit,
    val videos: () -> Unit,
    val camera: () -> Unit,
    val pdfs: () -> Unit,
    val documents: () -> Unit,
    val groupImage: () -> Unit,
)

@Composable
private fun rememberChatPickers(viewModel: ChatViewModel, messenger: AppMessenger): ChatPickers {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    // Kept across a process restart, which a picker app in front can cause.
    var source by rememberSaveable { mutableStateOf(ChatPickSource.PHOTOS) }
    val cameraLabel = stringResource(R.string.camera_permission_label)

    fun copied(uris: List<android.net.Uri>, deliver: (List<LocalFile>) -> Unit) {
        if (uris.isEmpty()) return
        scope.launch {
            val files = withContext(Dispatchers.IO) { uris.mapNotNull { PickedFiles.copy(context, it) } }
            if (files.size < uris.size) viewModel.onPickUnavailable()
            if (files.isNotEmpty()) deliver(files)
        }
    }

    val files = rememberFilePicker(
        onPicked = { viewModel.onPicked(it, source) },
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = viewModel::onPickUnavailable,
    )
    val photos = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(ChatLimits.MAX_FILES)) { uris ->
        copied(uris) { viewModel.onPicked(it, ChatPickSource.PHOTOS) }
    }
    val videos = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(ChatLimits.MAX_FILES)) { uris ->
        copied(uris) { viewModel.onPicked(it, ChatPickSource.VIDEOS) }
    }
    val groupImage = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        copied(listOfNotNull(uri)) { picked -> picked.firstOrNull()?.let(viewModel.controller::chooseGroupImage) }
    }

    return remember(files, photos, videos, groupImage) {
        ChatPickers(
            photos = { photos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            videos = { if (viewModel.hasRoomForFiles()) videos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)) },
            camera = {
                source = ChatPickSource.PHOTOS
                files.capturePhoto()
            },
            pdfs = {
                source = ChatPickSource.PDF
                files.pickFiles(listOf("application/pdf"))
            },
            documents = {
                source = ChatPickSource.DOCUMENT
                files.pickFiles(DOCUMENT_TYPES)
            },
            groupImage = { groupImage.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
        )
    }
}

private val DOCUMENT_TYPES = listOf("application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
