package solutions.maham.feature.bulletins

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Bulletin
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.policy.appLanguage
import solutions.maham.feature.policy.labelRes

/** The words of each list, which differ only in naming news or announcements. */
internal val BulletinKind.companyTitle: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.create_news else R.string.create_announcement

internal val BulletinKind.myTitle: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.my_news else R.string.my_announcements

internal val BulletinKind.emptyTitle: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.no_news_found else R.string.no_announcements_found

internal val BulletinKind.emptyAddHint: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.add_news_text else R.string.add_announcement_text

internal val BulletinKind.addTitle: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.add_news else R.string.add_announcement

internal val BulletinKind.updateTitle: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.update_news else R.string.update_announcement

internal val BulletinKind.viewTitle: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.view_news else R.string.view_announcement

internal val BulletinKind.deletedMessage: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.news_deleted_successfully else R.string.announcement_deleted_successfully

internal val BulletinKind.addedMessage: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.news_added else R.string.announcement_added

internal val BulletinKind.updatedMessage: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.news_updated_successfully else R.string.announcement_updated_successfully

internal val BulletinKind.listName: Int
    @StringRes get() = if (this == BulletinKind.NEWS) R.string.news_title else R.string.announcement

/** The question before an item is switched off, or on again. */
@StringRes
internal fun BulletinKind.statusQuestion(isActive: Boolean): Int = when (this) {
    BulletinKind.NEWS -> if (isActive) R.string.news_inactive_confirm_desc else R.string.news_active_confirm_desc
    BulletinKind.ANNOUNCEMENT -> if (isActive) R.string.announcement_inactive_confirm_desc else R.string.announcement_active_confirm_desc
}

/** What a card's buttons may do; a button shows only with its permission. */
internal class BulletinCardActions(
    val canChangeStatus: Boolean = false,
    val canEdit: Boolean = false,
    val canDelete: Boolean = false,
    val onChangeStatus: () -> Unit = {},
    val onEdit: () -> Unit = {},
    val onDelete: () -> Unit = {},
) {
    val hasAny: Boolean
        get() = canChangeStatus || canEdit || canDelete
}

/**
 * A news item or an announcement in a list: its title and status, its description in the app's
 * language, who it is for, when it was made, its roles, who sent it (in "My" lists) and how many
 * files it has. A tap opens all its languages.
 */
@Composable
internal fun BulletinCard(
    bulletin: Bulletin,
    zone: ZoneId,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
    actions: BulletinCardActions = BulletinCardActions(),
) {
    val language = appLanguage
    val description = bulletin.description.resolve(language.code)
    MahamCard(modifier = modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        Column(
            modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen).padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.normal)) {
                CardIcon(R.drawable.ic_bell)
                Text(
                    text = bulletin.title.resolve(language.code).ifEmpty { "-" },
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                BulletinStatusChip(bulletin)
            }
            if (description.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Label(stringResource(R.string.description))
                    RichTextView(html = description, style = MaterialTheme.typography.bodySmall)
                }
            }
            BulletinFacts(bulletin, zone, showsSender = !actions.hasAny, inSheet = false)
        }
        if (actions.hasAny) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            CardButtons(bulletin, actions)
        }
    }
}

@Composable
private fun CardButtons(bulletin: Bulletin, actions: BulletinCardActions) {
    val colors = MaterialTheme.colorScheme
    Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
        val buttons = buildList<@Composable () -> Unit> {
            if (actions.canChangeStatus) {
                add {
                    // The button names the status the item will get.
                    CardButton(
                        text = stringResource(if (bulletin.isActive) R.string.in_active else R.string.active),
                        color = if (bulletin.isActive) colors.error else colors.primary,
                        onClick = actions.onChangeStatus,
                    )
                }
            }
            if (actions.canEdit) add { CardButton(stringResource(R.string.edit), colors.primary, actions.onEdit, R.drawable.ic_edit) }
            if (actions.canDelete) add { CardButton(stringResource(R.string.delete), colors.error, actions.onDelete, R.drawable.ic_delete) }
        }
        buttons.forEachIndexed { index, button ->
            if (index > 0) VerticalDivider(modifier = Modifier.fillMaxHeight().padding(vertical = Spacing.small))
            Row(modifier = Modifier.weight(1f)) { button() }
        }
    }
}

@Composable
private fun CardButton(text: String, color: Color, onClick: () -> Unit, iconRes: Int? = null) {
    TextButton(onClick = onClick, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
        if (iconRes != null) {
            Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(18.dp), tint = color)
            Spacer(Modifier.size(Spacing.xSmall))
        }
        Text(text, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = color)
    }
}

@Composable
internal fun BulletinStatusChip(bulletin: Bulletin) {
    StatusChip(
        label = stringResource(if (bulletin.isActive) R.string.active else R.string.in_active),
        tone = if (bulletin.isActive) StatusTone.SUCCESS else StatusTone.PENDING,
    )
}

@Composable
private fun Label(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

@Composable
private fun Fact(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Label(label)
        Text(text = value, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold))
    }
}

/**
 * The box with who an item is for and when it was made, then its roles. On a card the sender
 * shows only in the "My" lists, and the number of files; in the sheet the status and the sender.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun BulletinFacts(bulletin: Bulletin, zone: ZoneId, showsSender: Boolean, inSheet: Boolean) {
    val colors = MaterialTheme.colorScheme
    val sender = bulletin.createdBy?.name?.takeIf { it.isNotEmpty() }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.surfaceContainerHighest.copy(alpha = 0.3f), MaterialTheme.shapes.small)
            .border(BorderStroke(1.dp, colors.outlineVariant), MaterialTheme.shapes.small)
            .padding(Spacing.small),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Fact(
                label = stringResource(R.string.visible_to),
                value = PolicyAudience.of(bulletin.targetType)?.let { stringResource(it.labelRes) } ?: "-",
                modifier = Modifier.weight(1f),
            )
            Fact(label = stringResource(R.string.created_at), value = createdAt(bulletin, zone), modifier = Modifier.weight(1f))
        }
        if (inSheet) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Label(stringResource(R.string.status))
                    BulletinStatusChip(bulletin)
                }
                if (sender != null) Fact(label = stringResource(R.string.sent_by), value = sender, modifier = Modifier.weight(1f))
            }
        }
        if (bulletin.roleCodes.isNotEmpty()) {
            Label(stringResource(R.string.roles))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                bulletin.roleCodes.forEach { role ->
                    Text(
                        text = if (role.equals(PolicyRoles.ALL, ignoreCase = true)) stringResource(R.string.all) else role,
                        modifier = Modifier
                            .background(colors.primary.copy(alpha = 0.15f), MaterialTheme.shapes.small)
                            .padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
        }
        if (!inSheet && showsSender && sender != null) Fact(label = stringResource(R.string.sent_by), value = sender)
        if (!inSheet && bulletin.documents.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    painter = painterResource(R.drawable.ic_link),
                    contentDescription = null,
                    modifier = Modifier.size(14.dp),
                    tint = colors.onSurfaceVariant,
                )
                Text(
                    text = "${bulletin.documents.size} ${stringResource(R.string.documents).lowercase(currentLocale)}",
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                    color = colors.onSurfaceVariant,
                )
            }
        }
    }
}

/** When the item was made, on the company's clock: `10 Nov 2026, 12:30 PM`; `-` when unknown. */
@Composable
private fun createdAt(bulletin: Bulletin, zone: ZoneId): String {
    val created = bulletin.createdAt ?: return "-"
    return created.at(zone).format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", currentLocale))
}

/** The order of the language tabs of the details sheet, as in the Flutter sheet. */
private val SHEET_LANGUAGES = listOf(AppLanguage.ENGLISH, AppLanguage.HINDI, AppLanguage.ARABIC, AppLanguage.URDU)

/**
 * An item in full: its facts, then its title and description in each of the four languages,
 * then its files, which open on a tap.
 *
 * @param fileUrl the address of a stored file.
 */
@Composable
internal fun BulletinDetailsSheet(
    kind: BulletinKind,
    bulletin: Bulletin,
    zone: ZoneId,
    fileUrl: (String?) -> String?,
    onUnavailable: () -> Unit,
    onDismiss: () -> Unit,
) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    var opened by rememberSaveable { mutableStateOf<String?>(null) }
    val language = SHEET_LANGUAGES[tab]
    val files = bulletin.documents.mapNotNull { it.item(fileUrl) }
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(kind.viewTitle)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            BulletinFacts(bulletin, zone, showsSender = true, inSheet = true)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Text(
                text = stringResource(R.string.content_by_language),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleSmall,
            )
            PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.surfaceContainerLow) {
                SHEET_LANGUAGES.forEachIndexed { index, item ->
                    Tab(selected = index == tab, onClick = { tab = index }, text = { Text(item.code.uppercase()) })
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Label(stringResource(R.string.title))
                Text(
                    text = bulletin.title.resolve(language.code).ifEmpty { "-" },
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium, localeList = LocaleList(language.code)),
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Label(stringResource(R.string.description))
                val description = bulletin.description.resolve(language.code)
                if (description.isEmpty()) {
                    Text("-", style = MaterialTheme.typography.bodyMedium)
                } else {
                    RichTextView(html = description, style = MaterialTheme.typography.bodyMedium.copy(localeList = LocaleList(language.code)))
                }
            }
            if (files.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Label(stringResource(R.string.documents))
                AttachmentTiles(items = files, onOpen = { opened = it.location })
            }
        }
    }
    files.firstOrNull { it.location == opened }?.let { item ->
        AttachmentViewer(item = item, onDismiss = { opened = null }, onUnavailable = onUnavailable)
    }
}

/** A stored file as a tile shows it; null without an address. */
internal fun AttachedFile.item(addressOf: (String?) -> String?): AttachmentItem? =
    addressOf(fileUrl)?.let { AttachmentItem.of(it, name) }
