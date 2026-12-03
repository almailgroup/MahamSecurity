package solutions.maham.feature.chat

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.ui.res.stringResource
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.chat.ChatContentLabel
import solutions.maham.core.chat.ChatGroupError
import solutions.maham.core.chat.ChatInboxFilter
import solutions.maham.core.chat.ChatName
import solutions.maham.core.chat.ChatPreview
import solutions.maham.core.chat.ChatReplyLabel
import solutions.maham.core.chat.ChatStopNotice
import solutions.maham.core.chat.ChatSystemLine
import solutions.maham.core.model.AccountType
import solutions.maham.core.time.toJavaInstant

/** The role under a person's name (`chatRoleLabel`); null for an unknown account type. */
@StringRes
internal fun chatRoleLabelRes(userType: Int?): Int? = when (AccountType.entries.firstOrNull { it.value == userType }) {
    AccountType.GUARD -> R.string.employee
    AccountType.SITE_SUPERVISOR -> R.string.site_supervisor
    AccountType.SITE_MANAGEMENT -> R.string.sites_management
    AccountType.COMPANY -> R.string.chat_company
    AccountType.COMPANY_ROLE -> R.string.company_role
    AccountType.ADMIN -> R.string.admin
    AccountType.SUB_ADMIN -> R.string.sub_admin
    else -> null
}

/** The heading of a section of a contact list (`chatGroupTitle`). */
@StringRes
internal fun chatSectionTitleRes(type: AccountType): Int = when (type) {
    AccountType.GUARD -> R.string.chat_guards
    AccountType.SITE_SUPERVISOR -> R.string.chat_site_supervisors
    AccountType.SITE_MANAGEMENT -> R.string.sites_management
    AccountType.COMPANY -> R.string.chat_company
    AccountType.COMPANY_ROLE -> R.string.chat_company_roles
    AccountType.ADMIN -> R.string.admin
    AccountType.SUB_ADMIN -> R.string.sub_admin
    AccountType.UNKNOWN -> R.string.chat_unknown
}

@StringRes
internal fun ChatInboxFilter.labelRes(): Int = when (this) {
    ChatInboxFilter.ALL -> R.string.all
    ChatInboxFilter.UNREAD -> R.string.chat_unread
    ChatInboxFilter.GROUPS -> R.string.chat_groups
    ChatInboxFilter.EMPLOYEE -> R.string.employee
    ChatInboxFilter.SUPERVISOR -> R.string.supervisor
    ChatInboxFilter.MANAGEMENT -> R.string.sites_management
    ChatInboxFilter.ADMIN -> R.string.admin
    ChatInboxFilter.SUB_ADMIN -> R.string.sub_admin
}

@StringRes
internal fun ChatContentLabel.labelRes(): Int = when (this) {
    ChatContentLabel.PHOTO -> R.string.chat_photo
    ChatContentLabel.VIDEO -> R.string.chat_video
    ChatContentLabel.AUDIO -> R.string.chat_audio
    ChatContentLabel.PDF -> R.string.chat_pdf
    ChatContentLabel.DOCUMENT -> R.string.chat_document
    ChatContentLabel.MEDIA -> R.string.chat_media
    ChatContentLabel.LOCATION -> R.string.location
}

@StringRes
internal fun ChatStopNotice.textRes(): Int = when (this) {
    ChatStopNotice.GUARD_SELF -> R.string.chat_stop_guard_self
    ChatStopNotice.GUARD -> R.string.chat_stop_guard
    ChatStopNotice.SUPERVISOR_SELF -> R.string.chat_stop_supervisor_self
    ChatStopNotice.SUPERVISOR -> R.string.chat_stop_supervisor
    ChatStopNotice.DEACTIVATED -> R.string.chat_stop_deactivated
    ChatStopNotice.DELETED -> R.string.chat_stop_deleted
}

@Composable
@ReadOnlyComposable
private fun ChatName.text(): String = when (this) {
    ChatName.You -> stringResource(R.string.chat_you)
    is ChatName.Person -> name
}

/** A group membership change in words. */
@Composable
@ReadOnlyComposable
internal fun ChatSystemLine.text(): String = when (this) {
    is ChatSystemLine.Plain -> text
    is ChatSystemLine.Added -> stringResource(R.string.chat_system_member_added, actor.text(), targets.map { it.text() }.joinToString(", "))
    is ChatSystemLine.Removed -> stringResource(R.string.chat_system_member_removed, actor.text(), target?.text().orEmpty())
    is ChatSystemLine.Left -> stringResource(R.string.chat_system_member_left, actor.text())
}

@Composable
@ReadOnlyComposable
internal fun ChatPreview.text(): String = when (this) {
    is ChatPreview.Stopped -> stringResource(notice.textRes())
    is ChatPreview.System -> line.text()
    is ChatPreview.Text -> text
    is ChatPreview.Label -> stringResource(label.labelRes())
    ChatPreview.None -> ""
}

@Composable
@ReadOnlyComposable
internal fun ChatReplyLabel.text(): String = when (this) {
    is ChatReplyLabel.Text -> text
    is ChatReplyLabel.Label -> stringResource(label.labelRes())
    ChatReplyLabel.None -> ""
}

@Composable
@ReadOnlyComposable
internal fun ChatGroupError.text(): String = stringResource(
    when (this) {
        ChatGroupError.NAME_REQUIRED -> R.string.chat_group_name_required
        ChatGroupError.NAME_MIN -> R.string.chat_group_name_min
        ChatGroupError.NAME_MAX -> R.string.chat_group_name_max
        ChatGroupError.DESCRIPTION_MAX -> R.string.chat_group_description_max
        ChatGroupError.MIN_MEMBERS -> R.string.chat_group_min_members
    },
)

/** The kind of day of a time label: today, yesterday, or a date. */
internal enum class ChatDay { TODAY, YESTERDAY, THIS_YEAR, EARLIER }

/** Which day [moment] is, in [zone], as seen on [today]. */
internal fun chatDayOf(moment: Instant, today: LocalDate, zone: ZoneId): ChatDay {
    val day = moment.toJavaInstant().atZone(zone).toLocalDate()
    return when {
        day == today -> ChatDay.TODAY
        day == today.minusDays(1) -> ChatDay.YESTERDAY
        day.year == today.year -> ChatDay.THIS_YEAR
        else -> ChatDay.EARLIER
    }
}

/**
 * Times of the chat, in the phone's own time zone as the Flutter chat shows them: the clock of
 * a message, the time or day of an inbox row, and the day over a run of messages.
 */
internal class ChatFormats(private val zone: ZoneId, locale: Locale, private val today: () -> LocalDate) {
    private val clock = DateTimeFormatter.ofPattern("h:mm a", locale)
    private val shortDay = DateTimeFormatter.ofPattern("MMM d", locale)
    private val fullDay = DateTimeFormatter.ofPattern("MMM d, yyyy", locale)

    fun clock(moment: Instant): String = clock.format(moment.toJavaInstant().atZone(zone))

    fun day(moment: Instant): LocalDate = moment.toJavaInstant().atZone(zone).toLocalDate()

    /** `chatTimeLabel`: the time today, "Yesterday", a day this year, or a full date. */
    @Composable
    @ReadOnlyComposable
    fun inboxTime(moment: Instant): String = when (chatDayOf(moment, today(), zone)) {
        ChatDay.TODAY -> clock(moment)
        ChatDay.YESTERDAY -> stringResource(R.string.yesterday)
        ChatDay.THIS_YEAR -> shortDay.format(moment.toJavaInstant().atZone(zone))
        ChatDay.EARLIER -> fullDay.format(moment.toJavaInstant().atZone(zone))
    }

    /** `chatDateChip`: "Today", "Yesterday" or a full date. */
    @Composable
    @ReadOnlyComposable
    fun dateChip(moment: Instant): String = when (chatDayOf(moment, today(), zone)) {
        ChatDay.TODAY -> stringResource(R.string.today)
        ChatDay.YESTERDAY -> stringResource(R.string.yesterday)
        else -> fullDay.format(moment.toJavaInstant().atZone(zone))
    }
}
