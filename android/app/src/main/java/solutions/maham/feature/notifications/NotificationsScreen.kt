package solutions.maham.feature.notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberSwipeToDismissBoxState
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
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.AppNotification
import solutions.maham.core.paging.PagedList
import solutions.maham.core.time.AgeGroup
import solutions.maham.core.time.TimeAgo
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MenuItem
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.message.MessageLayer
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.rememberNow
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

private val HALF_A_MINUTE = 30.seconds
private const val COLLAPSED_LINES = 2

private val SENDER_PICTURE = 48.dp

/**
 * The notification list.
 *
 * @param onOpen opens the screen of a route; one that is not built yet shows the shared
 *   "not available" screen.
 */
@Composable
fun NotificationsScreen(
    viewModel: NotificationsViewModel,
    onBack: () -> Unit,
    onOpen: (route: Any) -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is NotificationsEvent.Open -> event.destination.toRoute()?.let(onOpen)
            }
        }
    }

    NotificationsContent(
        state = state,
        senderImageUrl = viewModel::senderImageUrl,
        onBack = onBack,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        onOpen = viewModel::open,
        onReadMore = viewModel::markRead,
        onDelete = viewModel::askToDelete,
        onMarkAllRead = viewModel::markAllRead,
        onDeleteAll = viewModel::askToDeleteAll,
        onConfirmDelete = viewModel::confirmDelete,
        onDismissDialog = viewModel::dismissDialog,
        modifier = modifier,
    )
}

@Composable
internal fun NotificationsContent(
    state: NotificationsUiState,
    senderImageUrl: (AppNotification) -> String?,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    onOpen: (AppNotification) -> Unit,
    onReadMore: (AppNotification) -> Unit,
    onDelete: (AppNotification) -> Unit,
    onMarkAllRead: () -> Unit,
    onDeleteAll: () -> Unit,
    onConfirmDelete: () -> Unit,
    onDismissDialog: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val resources = LocalResources.current
    val locale = currentLocale
    val texts = remember(resources, locale, state.zone, state.viewer, state.viewerId) {
        NotificationTexts(resources, locale, state.zone, state.viewer, state.viewerId)
    }
    // The headings and the "5m" of each entry move on while the list is open.
    val now by rememberNow(every = HALF_A_MINUTE)
    val rows = remember(state.list, now, state.zone) {
        PagedList(
            items = notificationRows(state.list.items, now, state.zone),
            phase = state.list.phase,
            error = state.list.error,
            endReached = state.list.endReached,
        )
    }

    MahamScreen(
        title = stringResource(R.string.notification_screen_title),
        modifier = modifier,
        onBack = onBack,
        actions = { if (state.showsMenu) NotificationsMenu(onMarkAllRead = onMarkAllRead, onDeleteAll = onDeleteAll) },
    ) { padding ->
        PaginatedList(
            list = rows,
            onRefresh = onRefresh,
            onLoadMore = onLoadMore,
            onRetry = onRetry,
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
            key = NotificationRow::key,
            contentPadding = PaddingValues(Spacing.normal),
            itemSpacing = Spacing.small,
            empty = {
                EmptyState(
                    title = stringResource(R.string.empty_notifications_title),
                    message = stringResource(R.string.empty_notifications_description),
                    icon = painterResource(R.drawable.ic_bell),
                )
            },
        ) { row ->
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                when (row) {
                    is NotificationRow.Heading -> Text(
                        text = stringResource(row.group.labelRes),
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().semantics { heading() },
                        style = MaterialTheme.typography.labelLarge,
                    )
                    is NotificationRow.Entry -> NotificationCard(
                        notification = row.notification,
                        title = texts.title(row.notification),
                        message = texts.message(row.notification, now),
                        age = row.notification.createdAt?.let { TimeAgo.between(it, now, state.zone) },
                        imageUrl = senderImageUrl(row.notification),
                        onOpen = { onOpen(row.notification) },
                        onReadMore = { onReadMore(row.notification) },
                        onDelete = { onDelete(row.notification) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    when (state.dialog) {
        is NotificationsDialog.DeleteOne -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.are_you_sure_want_to_delete_notification),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = onConfirmDelete,
            onDismiss = onDismissDialog,
            destructive = true,
        )
        NotificationsDialog.DeleteAll -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.are_you_sure_want_to_delete_all_notification),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = onConfirmDelete,
            onDismiss = onDismissDialog,
            destructive = true,
        )
        null -> Unit
    }
    if (state.isWorking) BlockingProgress()
}

/** A line of the list: the heading of an age group, or a notification. */
internal sealed interface NotificationRow {
    val key: String

    data class Heading(val group: AgeGroup) : NotificationRow {
        override val key: String = "heading-${group.name}"
    }

    data class Entry(val notification: AppNotification, override val key: String) : NotificationRow
}

/**
 * The notifications under the heading of their age: "Today", "Yesterday", and so on. The list
 * comes newest first, so each group appears once, in the order it is first met.
 */
internal fun notificationRows(notifications: List<AppNotification>, now: Instant, zone: ZoneId): List<NotificationRow> {
    val groups = LinkedHashMap<AgeGroup, MutableList<NotificationRow.Entry>>()
    notifications.forEachIndexed { index, notification ->
        val group = AgeGroup.of(notification.createdAt, now, zone)
        // An entry without an id still needs a key of its own.
        val key = notification.id?.takeIf { it.isNotEmpty() } ?: "entry-$index"
        groups.getOrPut(group) { mutableListOf() } += NotificationRow.Entry(notification, key)
    }
    return groups.flatMap { (group, entries) ->
        if (group == AgeGroup.UNDATED) entries else listOf(NotificationRow.Heading(group)) + entries
    }
}

private val AgeGroup.labelRes: Int
    get() = when (this) {
        AgeGroup.TODAY -> R.string.today
        AgeGroup.YESTERDAY -> R.string.yesterday
        AgeGroup.LAST_SEVEN_DAYS -> R.string.last_seven_days
        AgeGroup.LAST_THIRTY_DAYS -> R.string.last_thirty_days
        AgeGroup.OLDER, AgeGroup.UNDATED -> R.string.older
    }

@Composable
private fun NotificationsMenu(onMarkAllRead: () -> Unit, onDeleteAll: () -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        TopBarAction(
            icon = painterResource(R.drawable.ic_more),
            label = stringResource(R.string.more_options),
            onClick = { open = true },
        )
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            MenuItem(
                text = stringResource(R.string.read_all_label),
                icon = R.drawable.ic_tick,
                onClick = {
                    open = false
                    onMarkAllRead()
                },
            )
            MenuItem(
                text = stringResource(R.string.delete_all_label),
                icon = R.drawable.ic_delete,
                destructive = true,
                onClick = {
                    open = false
                    onDeleteAll()
                },
            )
        }
    }
}

/**
 * One notification. Tapping opens what it is about. "Delete" under it, swiping it towards the
 * start, or the "Delete" action of a screen reader asks to delete it. A long text is cut to two
 * lines with "Read more" beside "Delete", and "Read less" to fold it again. An unread one
 * carries a bar in the accent colour at its end.
 *
 * @param age null when the notification carries no date.
 */
@Composable
private fun NotificationCard(
    notification: AppNotification,
    title: String,
    message: String,
    age: TimeAgo?,
    imageUrl: String?,
    onOpen: () -> Unit,
    onReadMore: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val deleteLabel = stringResource(R.string.delete)
    val unreadLabel = stringResource(R.string.chat_unread)
    val swipe = rememberSwipeToDismissBoxState()
    val scope = rememberCoroutineScope()
    var expanded by rememberSaveable(message) { mutableStateOf(false) }
    var overflows by remember(message) { mutableStateOf(false) }

    SwipeToDismissBox(
        state = swipe,
        modifier = modifier,
        enableDismissFromStartToEnd = false,
        backgroundContent = {
            Box(
                modifier = Modifier.fillMaxSize().background(colors.error, MaterialTheme.shapes.medium).padding(horizontal = Spacing.large),
                contentAlignment = Alignment.CenterEnd,
            ) {
                Icon(
                    painterResource(R.drawable.ic_delete),
                    contentDescription = null,
                    tint = colors.onError,
                    modifier = Modifier.size(IconSizes.listLeading),
                )
            }
        },
        onDismiss = { direction ->
            // The card stays until the user has confirmed; the swipe only asks.
            if (direction == SwipeToDismissBoxValue.EndToStart) onDelete()
            scope.launch { swipe.reset() }
        },
    ) {
        MahamCard(
            modifier = Modifier.fillMaxWidth().semantics {
                if (notification.isUnread) stateDescription = unreadLabel
                customActions = listOf(
                    CustomAccessibilityAction(deleteLabel) {
                        onDelete()
                        true
                    },
                )
            },
            onClick = onOpen,
            contentPadding = PaddingValues(0.dp),
        ) {
            Row(modifier = Modifier.height(IntrinsicSize.Min)) {
                Column(
                    modifier = Modifier.weight(1f).padding(horizontal = Spacing.medium, vertical = Spacing.small),
                    verticalArrangement = Arrangement.spacedBy(Spacing.small),
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SenderPicture(name = notification.sender?.name, imageUrl = imageUrl)
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                            Text(title, style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = message,
                                style = MaterialTheme.typography.bodyMedium,
                                color = colors.onSurfaceVariant,
                                maxLines = if (expanded) Int.MAX_VALUE else COLLAPSED_LINES,
                                overflow = TextOverflow.Ellipsis,
                                onTextLayout = { layout -> if (!expanded) overflows = layout.hasVisualOverflow },
                            )
                        }
                        if (age != null) {
                            Text(age.asString(), style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                        }
                    }
                    NotificationActions(
                        canExpand = overflows || expanded,
                        expanded = expanded,
                        onToggle = {
                            expanded = !expanded
                            if (expanded) onReadMore()
                        },
                        onDelete = onDelete,
                        // In line with the words, past the sender's picture.
                        modifier = Modifier.padding(start = SENDER_PICTURE + Spacing.medium),
                    )
                }
                if (notification.isUnread) {
                    Box(Modifier.width(4.dp).fillMaxHeight().background(colors.primary))
                }
            }
        }
    }
}

/**
 * "Read more" (or "Read less") at the start and "Delete" apart at the end in the error colour,
 * both compact: side by side while both words fit on one line, stacked across the card
 * otherwise. "Delete" asks before it deletes, as the swipe does.
 */
@Composable
private fun NotificationActions(
    canExpand: Boolean,
    expanded: Boolean,
    onToggle: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    ButtonRow(modifier = modifier.fillMaxWidth(), arrangement = ButtonRowArrangement.APART) {
        if (canExpand) {
            SecondaryButton(
                text = stringResource(if (expanded) R.string.read_less else R.string.read_more).trim(),
                onClick = onToggle,
                leadingIcon = painterResource(if (expanded) R.drawable.ic_arrow_up else R.drawable.ic_arrow_down),
            )
        }
        SecondaryButton(
            text = stringResource(R.string.delete),
            onClick = onDelete,
            leadingIcon = painterResource(R.drawable.ic_delete),
            destructive = true,
        )
    }
}

/** The sender's picture or initials; a bell when the notification has no sender. */
@Composable
private fun SenderPicture(name: String?, imageUrl: String?) {
    if (name.isNullOrBlank() && imageUrl == null) {
        val colors = MaterialTheme.colorScheme
        Box(
            modifier = Modifier.size(SENDER_PICTURE).background(colors.secondaryContainer, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                painterResource(R.drawable.ic_bell),
                contentDescription = null,
                tint = colors.onSecondaryContainer,
                modifier = Modifier.size(IconSizes.listLeading),
            )
        }
    } else {
        Avatar(name = name, imageUrl = imageUrl, size = SENDER_PICTURE)
    }
}

/** Covers the screen while "read all" or a delete is on its way to the server. */
@Composable
private fun BlockingProgress() {
    val description = stringResource(R.string.loading)
    Dialog(onDismissRequest = {}, properties = DialogProperties(dismissOnBackPress = false, dismissOnClickOutside = false)) {
        MessageLayer()
        Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surfaceContainerHigh) {
            CircularProgressIndicator(modifier = Modifier.padding(Spacing.xLarge).semantics { contentDescription = description })
        }
    }
}
