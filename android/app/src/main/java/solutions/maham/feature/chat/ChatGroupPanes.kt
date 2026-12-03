package solutions.maham.feature.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.chat.ChatContact
import solutions.maham.core.chat.ChatLimits
import solutions.maham.core.chat.ChatLoad
import solutions.maham.core.chat.chatContactSections
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * "Create group" with its name, description and members, or "Add members" of a group: the
 * people the viewer may put in a group, in sections by role, ticked on a tap.
 */
@Composable
internal fun ChatMemberPickerPane(state: ChatUiState, viewModel: ChatViewModel, creating: Boolean, modifier: Modifier = Modifier) {
    val chat = state.chat
    val controller = viewModel.controller
    Column(modifier = modifier) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal, vertical = Spacing.small),
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            if (creating) {
                MahamTextField(
                    state = viewModel.groupName,
                    label = stringResource(R.string.chat_group_name),
                    error = chat.groupNameError?.text(),
                    maxLength = ChatLimits.GROUP_NAME_MAX,
                )
                MahamTextField(
                    state = viewModel.groupDescription,
                    label = stringResource(R.string.chat_group_description),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 3),
                    maxLength = ChatLimits.GROUP_DESCRIPTION_MAX,
                )
                val selected = chat.selectedMemberIds.size
                Text(
                    if (selected == 0) stringResource(R.string.chat_select_members) else "${stringResource(R.string.chat_select_members)} ($selected)",
                    style = MaterialTheme.typography.titleSmall,
                )
            }
            chat.groupMembersError?.let {
                Text(it.text(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
            }
            SearchField(state = viewModel.memberSearch, modifier = Modifier.fillMaxWidth())
        }
        val contacts = chat.visibleEligibleContacts(state.myId)
        val area = Modifier.weight(1f)
        when {
            chat.eligibleStatus == ChatLoad.LOADING && contacts.isEmpty() -> LoadingState(area)
            chat.eligibleStatus == ChatLoad.ERROR && contacts.isEmpty() ->
                ChatFailure(stringResource(R.string.chat_load_recipients_failed), { controller.loadEligibleContacts(chat.eligibleQuery) }, area)
            contacts.isEmpty() -> EmptyState(
                title = stringResource(R.string.chat_no_people),
                message = stringResource(R.string.chat_no_people_hint),
                icon = painterResource(R.drawable.ic_profile),
                modifier = area,
            )
            else -> {
                val listState = rememberLazyListState()
                LazyColumn(modifier = area, state = listState, contentPadding = PaddingValues(bottom = Spacing.large)) {
                    chatContactSections(contacts).forEach { (type, people) ->
                        item(key = "section-${type.name}") { SectionTitle(stringResource(chatSectionTitleRes(type))) }
                        items(people, key = { it.key }) { contact ->
                            CandidateRow(contact, checked = contact.key in chat.selectedMemberIds, viewModel = viewModel)
                        }
                    }
                    if (chat.eligibleLoadingMore) item { LoadingRow() }
                }
                LoadMoreWhenNearEnd(listState, contacts.size, controller::loadMoreEligibleContacts)
            }
        }
        Surface(color = MaterialTheme.colorScheme.surface) {
            PrimaryButton(
                text = stringResource(if (creating) R.string.chat_create_group else R.string.chat_group_add_members),
                onClick = if (creating) controller::submitCreateGroup else controller::submitAddMembers,
                enabled = !chat.submittingGroup,
                loading = chat.submittingGroup,
                modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal),
            )
        }
    }
}

@Composable
private fun CandidateRow(contact: ChatContact, checked: Boolean, viewModel: ChatViewModel) {
    val details = listOfNotNull(contact.siteManagementName?.trim()?.takeIf { it.isNotEmpty() }, contact.email?.takeIf { it.isNotEmpty() })
        .joinToString(" · ")
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .toggleable(value = checked, role = Role.Checkbox, onValueChange = { viewModel.controller.toggleMember(contact.key) })
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = contact.displayName, imageUrl = viewModel.mediaUrl(contact.profileImage), size = 42.dp)
        Column(modifier = Modifier.weight(1f)) {
            Text(contact.displayName, style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (details.isNotEmpty()) {
                Text(
                    details,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Checkbox(checked = checked, onCheckedChange = null)
    }
}

/** "Group info": the picture, name, description and members, with the admin's tools. */
@Composable
internal fun ChatGroupInfoPane(state: ChatUiState, viewModel: ChatViewModel, modifier: Modifier = Modifier) {
    val chat = state.chat
    val controller = viewModel.controller
    if (chat.groupMembersStatus == ChatLoad.LOADING && chat.groupMembers.isEmpty()) {
        LoadingState(modifier)
        return
    }
    if (chat.groupMembersStatus == ChatLoad.ERROR && chat.groupMembers.isEmpty()) {
        ChatFailure(stringResource(R.string.chat_try_again), controller::openGroupMembers, modifier)
        return
    }
    val group = chat.activeGroup
    val colors = MaterialTheme.colorScheme
    val description = group?.description?.trim().orEmpty()
    Box(modifier = modifier.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        Column(
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Box {
                    Avatar(name = group?.displayName, imageUrl = viewModel.mediaUrl(group?.image), size = 92.dp)
                    if (chat.isGroupAdmin) {
                        IconButton(
                            onClick = controller::openEditGroup,
                            modifier = Modifier.align(Alignment.BottomEnd).size(36.dp).clip(CircleShape).background(colors.surfaceContainerHigh),
                        ) {
                            Icon(painterResource(R.drawable.ic_edit), contentDescription = stringResource(R.string.chat_group_edit), modifier = Modifier.size(18.dp))
                        }
                    }
                }
                Text(
                    group?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_unknown),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                )
                Text(
                    stringResource(R.string.chat_group_member_count, (group?.memberCount ?: chat.groupMembers.size).toString()),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.onSurfaceVariant,
                )
            }
            MahamCard(modifier = Modifier.fillMaxWidth(), onClick = if (chat.isGroupAdmin) controller::openEditGroup else null) {
                Text(
                    description.ifEmpty { stringResource(R.string.chat_group_no_description) },
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (description.isEmpty()) colors.onSurfaceVariant else colors.onSurface,
                )
            }
            Text(stringResource(R.string.chat_group_members), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
                if (chat.isGroupAdmin) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(role = Role.Button, onClick = controller::openAddMembers)
                            .padding(horizontal = Spacing.normal, vertical = Spacing.medium),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(modifier = Modifier.size(44.dp).clip(CircleShape).background(colors.primary), contentAlignment = Alignment.Center) {
                            Icon(painterResource(R.drawable.ic_person_add), contentDescription = null, tint = colors.onPrimary)
                        }
                        Text(stringResource(R.string.chat_group_add_members), style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                        Icon(painterResource(R.drawable.ic_arrow_right), contentDescription = null, tint = colors.onSurfaceVariant)
                    }
                }
                chat.groupMembers.forEachIndexed { index, member ->
                    if (index > 0 || chat.isGroupAdmin) HorizontalDivider(modifier = Modifier.padding(start = 72.dp), color = colors.outlineVariant)
                    val isMe = member.key == state.myId
                    val creator = member.isAdmin == true || member.key == group?.createdBy
                    MemberRow(
                        member = member,
                        isMe = isMe,
                        isCreator = creator,
                        canRemove = chat.isGroupAdmin && !isMe && member.key != group?.createdBy,
                        viewModel = viewModel,
                    )
                }
            }
        }
    }
}

@Composable
private fun MemberRow(member: ChatContact, isMe: Boolean, isCreator: Boolean, canRemove: Boolean, viewModel: ChatViewModel) {
    val colors = MaterialTheme.colorScheme
    val click = if (!isMe && member.key.isNotEmpty()) Modifier.clickable(role = Role.Button) { viewModel.controller.startWithContact(member) } else Modifier
    Row(
        modifier = Modifier.fillMaxWidth().then(click).padding(start = Spacing.normal, end = Spacing.small, top = Spacing.medium, bottom = Spacing.medium),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = member.displayName, imageUrl = viewModel.mediaUrl(member.profileImage), size = 44.dp)
        Column(modifier = Modifier.weight(1f)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    member.displayName,
                    style = MaterialTheme.typography.titleSmall,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (isMe) Badge(stringResource(R.string.chat_you))
            }
            chatRoleLabelRes(member.userType)?.let {
                Text(stringResource(it), style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant, maxLines = 1)
            }
            member.email?.trim()?.takeIf { it.isNotEmpty() }?.let {
                Text(it, style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        when {
            isCreator -> Badge(stringResource(R.string.chat_group_admin))
            canRemove -> MahamTextButton(
                text = stringResource(R.string.remove),
                onClick = { viewModel.ask(ChatDialog.RemoveMember(member)) },
                destructive = true,
            )
        }
    }
}

@Composable
private fun Badge(text: String) {
    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.08f)) {
        Text(
            text,
            modifier = Modifier.padding(horizontal = Spacing.small, vertical = 3.dp),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
        )
    }
}

/** "Edit group": the picture, the name and the description. */
@Composable
internal fun ChatEditGroupPane(state: ChatUiState, viewModel: ChatViewModel, pickers: ChatPickers, modifier: Modifier = Modifier) {
    val chat = state.chat
    val controller = viewModel.controller
    val colors = MaterialTheme.colorScheme
    val local = chat.groupImageLocal
    val hasPicture = local != null || !chat.groupImagePath.isNullOrEmpty()
    Box(modifier = modifier.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        Column(
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Box {
                    Avatar(
                        name = viewModel.groupName.text.toString(),
                        imageUrl = local?.let { "file://${it.path}" } ?: viewModel.mediaUrl(chat.groupImagePath),
                        size = 96.dp,
                    )
                    IconButton(
                        onClick = pickers.groupImage,
                        modifier = Modifier.align(Alignment.BottomEnd).size(36.dp).clip(CircleShape).background(colors.primary),
                    ) {
                        Icon(painterResource(R.drawable.ic_camera), contentDescription = stringResource(R.string.chat_group_edit), tint = colors.onPrimary, modifier = Modifier.size(18.dp))
                    }
                }
                if (hasPicture) MahamTextButton(text = stringResource(R.string.chat_group_remove_photo), onClick = controller::clearGroupImage, destructive = true)
            }
            MahamTextField(
                state = viewModel.groupName,
                label = stringResource(R.string.chat_group_name),
                error = chat.groupNameError?.text(),
                maxLength = ChatLimits.GROUP_NAME_MAX,
            )
            MahamTextField(
                state = viewModel.groupDescription,
                label = stringResource(R.string.chat_group_description),
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 4),
                maxLength = ChatLimits.GROUP_DESCRIPTION_MAX,
            )
            PrimaryButton(
                text = stringResource(R.string.save),
                onClick = controller::submitEditGroup,
                enabled = !chat.submittingGroup,
                loading = chat.submittingGroup,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
