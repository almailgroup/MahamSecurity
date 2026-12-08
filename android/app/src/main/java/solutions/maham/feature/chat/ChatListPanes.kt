package solutions.maham.feature.chat

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import solutions.maham.R
import solutions.maham.core.chat.ChatContact
import solutions.maham.core.chat.ChatInboxFilter
import solutions.maham.core.chat.ChatLoad
import solutions.maham.core.chat.ChatPreview
import solutions.maham.core.chat.ChatThread
import solutions.maham.core.chat.chatContactSections
import solutions.maham.core.time.toJavaInstant
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.NoMatchesState
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.LocalTimeSource
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** The chat's times, in the phone's zone. */
@Composable
internal fun rememberChatFormats(): ChatFormats {
    val locale = currentLocale
    val time = LocalTimeSource.current
    val zone = remember { ZoneId.systemDefault() }
    return remember(zone, locale, time) { ChatFormats(zone, locale) { time.now().toJavaInstant().atZone(zone).toLocalDate() } }
}

/** A failed list of the chat, with "Retry". */
@Composable
internal fun ChatFailure(message: String, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    EmptyState(
        title = stringResource(R.string.chat_something_wrong),
        message = message,
        icon = painterResource(R.drawable.ic_info),
        modifier = modifier,
        action = { SecondaryButton(text = stringResource(R.string.retry), onClick = onRetry) },
    )
}

/** Asks for more rows when the list has scrolled near its end. */
@Composable
internal fun LoadMoreWhenNearEnd(listState: LazyListState, itemCount: Int, onLoadMore: () -> Unit) {
    val loadMore by rememberUpdatedState(onLoadMore)
    val nearEnd by remember(listState) {
        derivedStateOf {
            val layout = listState.layoutInfo
            val last = layout.visibleItemsInfo.lastOrNull()?.index ?: return@derivedStateOf false
            last >= layout.totalItemsCount - 1 - LOAD_AHEAD
        }
    }
    LaunchedEffect(nearEnd, itemCount) { if (nearEnd) loadMore() }
}

private const val LOAD_AHEAD = 4

/** The inbox: the filter chips and the conversations, the latest first. */
@Composable
internal fun ChatInboxPane(state: ChatUiState, viewModel: ChatViewModel, modifier: Modifier = Modifier) {
    val chat = state.chat
    val controller = viewModel.controller
    when {
        chat.inboxStatus == ChatLoad.LOADING && chat.threads.isEmpty() -> LoadingState(modifier)
        chat.inboxStatus == ChatLoad.ERROR && chat.threads.isEmpty() ->
            ChatFailure(stringResource(R.string.chat_load_conversations_failed), controller::loadInbox, modifier)
        chat.threads.isEmpty() -> EmptyState(
            title = stringResource(R.string.chat_no_conversations),
            message = stringResource(R.string.chat_no_conversations_hint),
            icon = painterResource(R.drawable.ic_chat),
            modifier = modifier,
            action = { PrimaryButton(text = stringResource(R.string.chat_new), onClick = controller::openNewChat) },
        )
        else -> Column(modifier = modifier) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = Spacing.normal, vertical = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
            ) {
                items(ChatInboxFilter.shownTo(state.viewer.accountType)) { filter ->
                    ChoiceChip(
                        label = stringResource(filter.labelRes()),
                        selected = chat.filter == filter,
                        onClick = { controller.setFilter(filter) },
                        role = Role.RadioButton,
                        trailing = if (filter == ChatInboxFilter.UNREAD) {
                            { CountBadge(chat.unreadTotal) }
                        } else {
                            null
                        },
                    )
                }
            }
            val threads = chat.visibleThreads()
            if (threads.isEmpty() && chat.inboxOffersClear) {
                NoMatchesState(onClear = viewModel::clearInboxFilterAndSearch, modifier = Modifier.weight(1f))
            } else if (threads.isEmpty()) {
                val groups = chat.filter == ChatInboxFilter.GROUPS
                EmptyState(
                    title = stringResource(if (groups) R.string.chat_no_groups else R.string.chat_no_conversations),
                    message = stringResource(if (groups) R.string.chat_no_groups_hint else R.string.chat_no_conversations_hint),
                    icon = painterResource(if (groups) R.drawable.ic_multi_person else R.drawable.ic_chat),
                    modifier = Modifier.weight(1f),
                    action = if (groups && state.canCreateGroup) {
                        { PrimaryButton(text = stringResource(R.string.chat_create_group), onClick = controller::openCreateGroup) }
                    } else {
                        null
                    },
                )
            } else {
                val listState = rememberLazyListState()
                val formats = rememberChatFormats()
                LazyColumn(modifier = Modifier.weight(1f), state = listState, contentPadding = PaddingValues(bottom = Spacing.large)) {
                    items(threads, key = { it.key }) { thread ->
                        ThreadRow(thread, state, viewModel, formats)
                        HorizontalDivider(modifier = Modifier.padding(start = 76.dp), color = MaterialTheme.colorScheme.outlineVariant)
                    }
                    if (chat.inboxLoadingMore) item { LoadingRow() }
                }
                LoadMoreWhenNearEnd(listState, threads.size, controller::loadMoreInbox)
            }
        }
    }
}

@Composable
private fun ThreadRow(thread: ChatThread, state: ChatUiState, viewModel: ChatViewModel, formats: ChatFormats) {
    val colors = MaterialTheme.colorScheme
    val group = thread.group
    val peer = thread.peer
    val name = if (thread.isGroup) {
        group?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_groups)
    } else {
        peer?.displayName?.ifEmpty { null } ?: stringResource(R.string.chat_unknown)
    }
    val role = if (thread.isGroup) {
        stringResource(R.string.chat_group_member_count, (group?.memberCount ?: 0).toString())
    } else {
        chatRoleLabelRes(peer?.userType)?.let { stringResource(it) }.orEmpty()
    }
    val preview = ChatPreview.of(thread, state.viewer.accountType, state.myId).text().trim()
    val subtitle = listOf(role, preview).filter { it.isNotEmpty() }.joinToString(" · ")
    val unread = thread.unread > 0
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button) { viewModel.controller.openThread(thread) }
            .padding(horizontal = Spacing.normal, vertical = Spacing.medium),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = name, imageUrl = viewModel.mediaUrl(if (thread.isGroup) group?.image else peer?.profileImage), size = 48.dp)
        Column(modifier = Modifier.weight(1f)) {
            Text(
                name,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = if (unread) FontWeight.Bold else FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (subtitle.isNotEmpty()) {
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = if (unread) FontWeight.SemiBold else FontWeight.Normal,
                    color = when {
                        thread.stopped && !thread.isGroup -> colors.error
                        unread -> colors.onSurface
                        else -> colors.onSurfaceVariant
                    },
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            thread.lastActivity?.let {
                Text(
                    formats.inboxTime(it),
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = if (unread) FontWeight.Bold else FontWeight.Medium,
                    color = if (unread) colors.onSurface else colors.onSurfaceVariant,
                )
            }
            CountBadge(thread.unread)
        }
    }
}

@Composable
internal fun LoadingRow() {
    Box(modifier = Modifier.fillMaxWidth().padding(Spacing.medium), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
    }
}

/** "New Chat": the people a conversation can start with, in sections by role. */
@Composable
internal fun ChatContactsPane(state: ChatUiState, viewModel: ChatViewModel, modifier: Modifier = Modifier) {
    val chat = state.chat
    val controller = viewModel.controller
    Column(modifier = modifier) {
        SearchField(
            state = viewModel.contactSearch,
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal, vertical = Spacing.small),
        )
        val contacts = chat.visibleContacts()
        val area = Modifier.weight(1f)
        when {
            chat.contactsStatus == ChatLoad.LOADING && contacts.isEmpty() -> LoadingState(area)
            chat.contactsStatus == ChatLoad.ERROR && contacts.isEmpty() ->
                ChatFailure(stringResource(R.string.chat_load_recipients_failed), { controller.loadContacts(chat.contactQuery) }, area)
            contacts.isEmpty() && viewModel.contactSearch.text.isNotBlank() ->
                NoMatchesState(onClear = { viewModel.contactSearch.clearText() }, modifier = area)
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
                            ContactRow(contact, viewModel, onClick = { controller.startWithContact(contact) })
                        }
                    }
                    if (chat.contactsLoadingMore) item { LoadingRow() }
                }
                LoadMoreWhenNearEnd(listState, contacts.size, controller::loadMoreContacts)
            }
        }
    }
}

@Composable
internal fun SectionTitle(text: String) {
    Text(
        text,
        modifier = Modifier.padding(start = Spacing.normal, end = Spacing.normal, top = Spacing.medium, bottom = Spacing.xSmall),
        style = MaterialTheme.typography.titleSmall,
    )
}

@Composable
private fun ContactRow(contact: ChatContact, viewModel: ChatViewModel, onClick: () -> Unit) {
    val name = contact.displayName.ifEmpty { stringResource(R.string.chat_unknown) }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = Sizes.listRowMinHeight)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = name, imageUrl = viewModel.mediaUrl(contact.profileImage), size = 44.dp)
        Column(modifier = Modifier.weight(1f)) {
            Text(name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            chatRoleLabelRes(contact.userType)?.let {
                Text(stringResource(it), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Icon(painterResource(R.drawable.ic_arrow_right), contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
