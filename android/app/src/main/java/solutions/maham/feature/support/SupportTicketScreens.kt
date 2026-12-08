package solutions.maham.feature.support

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.compose.AsyncImage
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.SupportMessage
import solutions.maham.core.support.SUPPORT_MESSAGE_FILE_RULES
import solutions.maham.core.support.SUPPORT_MESSAGE_LIMIT
import solutions.maham.core.support.SUPPORT_MESSAGE_RULE
import solutions.maham.core.support.SUPPORT_SUBJECT_LIMIT
import solutions.maham.core.support.SUPPORT_SUBJECT_RULE
import solutions.maham.core.support.SUPPORT_TICKET_FILE_RULES
import solutions.maham.core.support.SupportAssignType
import solutions.maham.core.support.SupportAssignmentDraft
import solutions.maham.core.task.AttachmentKind
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.LocalTimeSource
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FieldNote
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.LoadingField
import solutions.maham.feature.complaints.MemberCheckRow
import solutions.maham.feature.complaints.NoticeBox
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker

/** "Create New Ticket". */
@Composable
internal fun SupportTicketFormScreen(viewModel: SupportTicketFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val draft = state.draft
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SupportTicketFormEvent.Saved -> onSaved()
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.create_new_ticket),
        onBack = onBack,
        bottomBar = {
            FormSubmitBar(
                text = stringResource(R.string.submit),
                enabled = state.canSubmit,
                loading = state.isSaving,
                onClick = viewModel::submit,
                // While the roles are read the button waits, as it does while saving.
                onIncomplete = (viewModel::showAllErrors).takeIf { !state.rolesLoading },
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding).imePadding().verticalScroll(rememberScrollState()),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                MahamTextField(
                    state = viewModel.title,
                    label = stringResource(R.string.ticket_title),
                    placeholder = stringResource(R.string.please_enter_ticket_title),
                    error = draft.titleError?.message(SUPPORT_SUBJECT_RULE),
                    maxLength = SUPPORT_SUBJECT_LIMIT,
                )
                MahamTextField(
                    state = viewModel.message,
                    label = stringResource(R.string.write_message),
                    placeholder = stringResource(R.string.please_enter_message_here),
                    error = draft.messageError?.message(SUPPORT_MESSAGE_RULE),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 4, maxHeightInLines = 8),
                    maxLength = SUPPORT_MESSAGE_LIMIT,
                )
                if (draft.needsRole) {
                    if (state.rolesLoading) {
                        LoadingField(stringResource(R.string.assign_to))
                    } else {
                        PickerField(
                            label = stringResource(R.string.assign_to),
                            value = draft.roleName.ifEmpty { null },
                            onClick = viewModel::openRolePicker,
                            onClear = null,
                            error = stringResource(R.string.error_extra_input_required).takeIf { state.roleMissing },
                            isOnlyOption = state.hasOnlyRole,
                        )
                    }
                }
                RecordFilesField(
                    label = stringResource(R.string.upload_file),
                    stored = emptyList(),
                    picked = draft.files,
                    fileUrl = { null },
                    canAdd = state.canAddFiles,
                    onAdd = viewModel::addFiles,
                    onOpen = { shownFile = it },
                    onRemoveStored = {},
                    onRemovePicked = viewModel::removeFile,
                )
                Text(
                    stringResource(R.string.upload_pdf_jpeg_png_jpg_webp_mp4_mov_or_mkv),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }

    if (state.choosingRole) {
        MahamBottomSheet(onDismiss = viewModel::closeRolePicker, scrollsContent = false) {
            OptionPage(
                title = stringResource(R.string.select_role),
                options = state.roles.filter { !it.roleName.isNullOrEmpty() },
                label = { it.roleName.orEmpty() },
                isSelected = { it.roleName == draft.roleName },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = viewModel::chooseRole,
                onBack = viewModel::closeRolePicker,
            )
        }
    }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, SUPPORT_TICKET_FILE_RULES, viewModel::closeFileSource)
    shownFile?.let { file ->
        AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) })
    }
}

/** The conversation of a ticket. */
@Composable
internal fun SupportConversationScreen(viewModel: SupportConversationViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberSupportFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    val title = state.subject.replaceFirstChar { it.uppercase() }

    MahamScreen(
        title = title,
        onBack = onBack,
        actions = {
            if (state.canView) {
                if (state.showsStatus) state.status?.let { StatusChip(label = stringResource(it.labelRes), tone = it.tone) }
                if (state.showsClose) {
                    TopBarAction(
                        icon = painterResource(R.drawable.ic_close_circle),
                        label = stringResource(R.string.close),
                        onClick = viewModel::askToClose,
                        tint = MahamTheme.destructive.content,
                    )
                }
            }
        },
        bottomBar = { if (state.canView) ConversationFoot(state, viewModel) },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        if (state.loading && state.messages.isEmpty()) {
            LoadingState(area)
            return@MahamScreen
        }
        val listState = rememberLazyListState()
        LaunchedEffect(state.messages.firstOrNull()) { if (state.messages.isNotEmpty()) listState.animateScrollToItem(0) }
        val nearEnd by remember(listState) {
            derivedStateOf {
                val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: return@derivedStateOf false
                last >= listState.layoutInfo.totalItemsCount - 2
            }
        }
        LaunchedEffect(nearEnd, state.messages.size) { if (nearEnd && !state.endReached && !state.loading) viewModel.loadMore() }
        LazyColumn(
            modifier = area,
            state = listState,
            reverseLayout = true,
            contentPadding = PaddingValues(Spacing.medium),
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        ) {
            itemsIndexed(state.messages) { index, message ->
                val olderAt = state.messages.getOrNull(index + 1)?.createdAt
                val created = message.createdAt
                Column {
                    // A day starts above its first message, as in the Flutter list.
                    if (created != null && (olderAt == null || formats.day(olderAt) != formats.day(created))) DayHeader(created, formats)
                    SupportMessageRow(message, state.isOnViewerSide(message), formats, viewModel, onOpenFile = { shownFile = it })
                }
            }
        }
    }

    if (state.confirmingClose) {
        ConfirmationDialog(
            title = stringResource(R.string.close),
            message = stringResource(R.string.are_you_sure_you_want_to_close_this_ticket),
            confirmLabel = stringResource(R.string.close),
            onConfirm = viewModel::confirmClose,
            onDismiss = viewModel::dismissClose,
            destructive = true,
            confirmLoading = state.closing,
        )
    }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, SUPPORT_MESSAGE_FILE_RULES, viewModel::closeFileSource)
    shownFile?.let { file ->
        AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) })
    }
}

@Composable
private fun DayHeader(moment: Instant, formats: SupportFormats) {
    val today = formats.day(LocalTimeSource.current.now())
    val label = if (formats.day(moment) == today) stringResource(R.string.today) else formats.headerDay(moment)
    Box(modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xSmall), contentAlignment = Alignment.Center) {
        Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary) {
            Text(label, modifier = Modifier.padding(horizontal = Spacing.medium, vertical = Spacing.xSmall), style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun SupportMessageRow(
    message: SupportMessage,
    mine: Boolean,
    formats: SupportFormats,
    viewModel: SupportConversationViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val clock = message.createdAt?.let(formats::clock).orEmpty()
    val avatar = @Composable {
        Avatar(name = message.userData?.name, imageUrl = message.userData?.profileImage?.let(viewModel::fileUrl), size = 32.dp)
    }
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small, if (mine) Alignment.End else Alignment.Start),
        verticalAlignment = Alignment.Bottom,
    ) {
        if (!mine) avatar()
        Column(
            modifier = Modifier.weight(1f, fill = false).widthIn(max = 320.dp),
            horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            val shape = if (mine) RoundedCornerShape(16.dp, 16.dp, 4.dp, 16.dp) else RoundedCornerShape(16.dp, 16.dp, 16.dp, 4.dp)
            val bubble = if (mine) colors.primary else colors.primaryContainer
            val onBubble = if (mine) colors.onPrimary else colors.onPrimaryContainer
            val text = message.message.orEmpty()
            if (text.isNotEmpty()) {
                Column(modifier = Modifier.clip(shape).background(bubble).padding(horizontal = Spacing.medium, vertical = Spacing.small)) {
                    Text(text, style = MaterialTheme.typography.bodyMedium, color = onBubble)
                    Text(clock, modifier = Modifier.align(Alignment.End), style = MaterialTheme.typography.labelSmall, color = onBubble)
                }
            }
            message.mediaMessage.forEach { path ->
                val url = viewModel.fileUrl(path) ?: return@forEach
                val item = AttachmentItem.of(url)
                Column(
                    modifier = Modifier
                        .clip(MaterialTheme.shapes.medium)
                        .background(bubble)
                        .clickable(role = Role.Button) { onOpenFile(item) }
                        .padding(Spacing.xSmall),
                    horizontalAlignment = Alignment.End,
                ) {
                    when (item.kind) {
                        AttachmentKind.IMAGE -> AsyncImage(
                            model = url,
                            contentDescription = item.name,
                            modifier = Modifier.size(width = 220.dp, height = 190.dp).clip(MaterialTheme.shapes.small),
                            contentScale = ContentScale.Crop,
                        )
                        else -> Row(
                            modifier = Modifier.widthIn(max = 260.dp).padding(Spacing.small),
                            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                painterResource(if (item.kind == AttachmentKind.VIDEO) R.drawable.ic_play else R.drawable.ic_pdf),
                                contentDescription = null,
                                tint = onBubble,
                                modifier = Modifier.size(IconSizes.listLeading),
                            )
                            Text(item.name, style = MaterialTheme.typography.bodySmall, color = onBubble, maxLines = 3, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    Text(clock, modifier = Modifier.padding(horizontal = Spacing.small), style = MaterialTheme.typography.labelSmall, color = onBubble)
                }
            }
        }
        if (mine) avatar()
    }
}

@Composable
private fun ConversationFoot(state: SupportConversationUiState, viewModel: SupportConversationViewModel) {
    val colors = MaterialTheme.colorScheme
    when (state.composer) {
        SupportComposerMode.HIDDEN -> Unit
        SupportComposerMode.OPEN_AGAIN -> BottomActionBar {
            PrimaryButton(text = stringResource(R.string.open_again), onClick = viewModel::openAgain)
        }
        SupportComposerMode.VIEW_ONLY -> Text(
            stringResource(R.string.ticket_approved_view_only),
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = Spacing.medium, vertical = Spacing.normal),
            style = MaterialTheme.typography.bodyMedium,
            textAlign = TextAlign.Center,
        )
        SupportComposerMode.COMPOSER -> Surface(color = colors.surface) {
            Column(modifier = Modifier.fillMaxWidth().navigationBarsPadding().imePadding().padding(Spacing.medium)) {
                if (state.files.isNotEmpty()) {
                    AttachmentTiles(
                        items = state.files.map { AttachmentItem(location = it.path, name = it.name) },
                        onOpen = {},
                        onRemove = { item -> state.files.firstOrNull { it.path == item.location }?.let(viewModel::removeFile) },
                        modifier = Modifier.padding(bottom = Spacing.small),
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_attach),
                        contentDescription = stringResource(R.string.upload_file),
                        onClick = viewModel::addFiles,
                    )
                    OutlinedTextField(
                        state = viewModel.composer,
                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = Sizes.touchTarget),
                        placeholder = { Text(stringResource(R.string.type_something)) },
                        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 1, maxHeightInLines = 4),
                        shape = MaterialTheme.shapes.small,
                    )
                }
                // Sending is the main action of a ticket: a full-width button with its word.
                val send = stringResource(R.string.send)
                KeyActionButton(
                    text = send,
                    icon = painterResource(R.drawable.ic_send),
                    onClick = viewModel::send,
                    modifier = Modifier.padding(top = Spacing.betweenButtons).semantics { contentDescription = send },
                    loading = state.sending,
                )
            }
        }
    }
}

/** "Approve Ticket" and "Assign Ticket". */
@Composable
internal fun SupportTicketAssignScreen(viewModel: SupportTicketAssignViewModel, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val title = stringResource(if (state.assigns) R.string.assign_ticket else R.string.approve_ticket)

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SupportAssignEvent.Done -> onDone()
            }
        }
    }

    MahamScreen(
        title = title,
        onBack = onBack,
        bottomBar = {
            if (!state.missing) {
                FormSubmitBar(
                    text = title,
                    enabled = state.canSubmit,
                    loading = state.isSaving,
                    onClick = viewModel::submit,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (state.missing) {
            EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.imePadding().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(
                    stringResource(R.string.approve_ticket_assignment_helper),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                val draft = state.draft
                if (draft.showsKind) {
                    PickerField(
                        label = stringResource(R.string.assignment_type),
                        value = stringResource(draft.kind.labelRes()),
                        onClick = { viewModel.openPicker(SupportAssignPicker.KIND) },
                        onClear = null,
                    )
                }
                when (draft.kind) {
                    SupportAssignType.ROLE -> RoleFields(draft, viewModel)
                    SupportAssignType.SITE_SUPERVISOR, SupportAssignType.SITE_MANAGEMENT -> SiteFields(draft, viewModel)
                }
                MahamTextField(
                    state = viewModel.notes,
                    label = stringResource(R.string.assignment_notes),
                    placeholder = stringResource(R.string.enter_assignment_notes_optional),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                    maxLength = SupportAssignmentDraft.NOTES_LIMIT,
                )
            }
        }
    }

    state.picker?.let { AssignPickerSheet(it, state.draft, viewModel) }
}

@Composable
private fun RoleFields(draft: SupportAssignmentDraft, viewModel: SupportTicketAssignViewModel) {
    val label = stringResource(R.string.assign_to_member)
    if (draft.rolesLoading) {
        LoadingField(label)
    } else {
        PickerField(
            label = label,
            value = draft.role?.roleName,
            onClick = { viewModel.openPicker(SupportAssignPicker.ROLE) },
            onClear = null,
            error = draft.error?.text() ?: if (draft.roleLacksPermission) stringResource(R.string.role_does_not_have_support_ticket_permission) else null,
        )
    }
    val role = draft.role ?: return
    if (role.id.isNullOrEmpty() || !role.canHandleSupportTickets) return
    val membersLabel = stringResource(R.string.assign_to_specific_users_optional)
    when {
        draft.membersLoading -> LoadingField(membersLabel)
        // The reason the button cannot assign: the tap on it scrolls here.
        draft.members.isEmpty() -> Column(modifier = errorAnchor(hasError = true), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(membersLabel, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            NoticeBox(stringResource(R.string.no_users_found_for_selected_role), isError = true)
        }
        else -> Column {
            Text(membersLabel, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            draft.members.forEach { member ->
                val id = member.id.orEmpty()
                MemberCheckRow(name = member.name.orEmpty(), email = null, checked = id in draft.memberIds, enabled = id.isNotEmpty(), onToggle = { viewModel.toggleMember(id) })
            }
            Text(
                stringResource(R.string.leave_empty_to_assign_all_users_of_role),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun SiteFields(draft: SupportAssignmentDraft, viewModel: SupportTicketAssignViewModel) {
    val toSupervisor = draft.kind == SupportAssignType.SITE_SUPERVISOR
    val label = stringResource(if (toSupervisor) R.string.site_supervisor else R.string.sites_management)
    val error = draft.error?.text()
    when {
        draft.sitesLoading -> LoadingField(label)
        toSupervisor && draft.supervisors.isEmpty() ->
            FieldNote(label = label, note = error ?: stringResource(R.string.no_site_supervisor_for_employee_site))
        toSupervisor && draft.supervisors.size == 1 -> FieldNote(label = label, note = draft.supervisors.single().name.ifEmpty { "-" }, isError = false)
        toSupervisor -> PickerField(
            label = label,
            value = draft.supervisors.firstOrNull { it.id == draft.supervisorId }?.name,
            onClick = { viewModel.openPicker(SupportAssignPicker.SUPERVISOR) },
            onClear = null,
            error = error,
        )
        draft.picksSite -> PickerField(
            label = label,
            value = draft.sites.firstOrNull { it.id == draft.siteId }?.name,
            onClick = { viewModel.openPicker(SupportAssignPicker.SITE) },
            onClear = null,
            error = error,
        )
        // The employee's own site, or the only site; the server falls back to it when none is named.
        else -> FieldNote(
            label = label,
            note = error ?: draft.sites.singleOrNull()?.name?.ifEmpty { null }
                ?: if (draft.sitesFailed || draft.sites.isEmpty()) stringResource(R.string.no_data_found) else stringResource(R.string.sites_management),
            isError = error != null,
        )
    }
}

@Composable
private fun AssignPickerSheet(picker: SupportAssignPicker, draft: SupportAssignmentDraft, viewModel: SupportTicketAssignViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        val empty = stringResource(R.string.no_data_found)
        when (picker) {
            SupportAssignPicker.KIND -> {
                val labels = draft.kinds.associateWith { stringResource(it.labelRes()) }
                OptionPage(
                    title = stringResource(R.string.assignment_type),
                    options = draft.kinds,
                    label = labels::getValue,
                    isSelected = { it == draft.kind },
                    emptyText = empty,
                    searchable = false,
                    onPick = viewModel::chooseKind,
                    onBack = viewModel::closePicker,
                )
            }
            SupportAssignPicker.ROLE -> OptionPage(
                title = stringResource(R.string.select_role),
                options = draft.roles.filter { !it.roleName.isNullOrEmpty() },
                label = { it.roleName.orEmpty() },
                isSelected = { it.id == draft.role?.id },
                emptyText = empty,
                searchable = true,
                onPick = viewModel::chooseRole,
                onBack = viewModel::closePicker,
            )
            SupportAssignPicker.SITE -> AssigneeOptions(R.string.select_site_management, draft.sites, draft.siteId, viewModel::chooseSite, viewModel::closePicker)
            SupportAssignPicker.SUPERVISOR ->
                AssigneeOptions(R.string.select_site_supervisor, draft.supervisors, draft.supervisorId, viewModel::chooseSupervisor, viewModel::closePicker)
        }
    }
}

@Composable
private fun AssigneeOptions(
    titleRes: Int,
    options: List<ComplaintAssigneeOption>,
    selectedId: String,
    onPick: (ComplaintAssigneeOption) -> Unit,
    onBack: () -> Unit,
) {
    OptionPage(
        title = stringResource(titleRes),
        options = options.filter { it.name.isNotEmpty() },
        label = { it.name },
        isSelected = { it.id == selectedId },
        emptyText = stringResource(R.string.no_data_found),
        searchable = true,
        onPick = onPick,
        onBack = onBack,
    )
}
