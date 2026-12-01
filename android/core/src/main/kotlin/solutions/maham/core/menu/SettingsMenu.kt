package solutions.maham.core.menu

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.session.Access

enum class SettingsSection {
    PRIVACY_SECURITY,
    APP_SETTINGS,
    HELP_LEGAL,
}

/** Every line the settings menu can show; [SettingsMenu] decides who sees which. */
enum class SettingsMenuItem {
    /** A switch, not a destination: on when two-factor is on for the account. */
    TWO_FACTOR,
    COMMON_SETTING,
    ATTENDANCE_GRACE_SETTINGS,
    COMPANY_SETTINGS,
    SELFIE_REMINDER_SETTINGS,
    HOLIDAY_SETTING,
    SEND_NOTIFICATION,
    SEND_EMAIL,

    /** Group of the company: [CREATE_POLICY] and [MY_POLICY]. */
    POLICY,
    CREATE_POLICY,
    MY_POLICY,

    /** The leave policy a guard may read when the company allows it. */
    LEAVE_POLICY,
    LANGUAGE,
    CHANGE_PASSWORD,
    CHANGE_THEME,
    SUPPORT,
    GIVE_FEEDBACK,
    LEGAL,
}

typealias SettingsMenuEntry = MenuEntry<SettingsMenuItem>

data class SettingsMenuSection(val section: SettingsSection, val entries: List<SettingsMenuEntry>)

/**
 * The settings menu of each account type, in the Flutter order. A company role loses the lines
 * its role has no permission for; the other account types are decided by the type alone.
 */
object SettingsMenu {

    /**
     * @param user the signed-in user; null while none is loaded, which leaves only the first
     *   section.
     * @param summary the waiting counts, for the badge of the support line.
     */
    fun sections(access: Access, user: User?, summary: DashboardSummary?): List<SettingsMenuSection> {
        val security = SettingsMenuSection(SettingsSection.PRIVACY_SECURITY, listOf(row(SettingsMenuItem.TWO_FACTOR)))
        val appSettings = when (access.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> companySettings(access)
            AccountType.SITE_SUPERVISOR, AccountType.GUARD -> staffSettings(access, user)
            else -> return listOf(security)
        }
        val common = listOf(
            row(SettingsMenuItem.LANGUAGE),
            row(SettingsMenuItem.CHANGE_PASSWORD),
            row(SettingsMenuItem.CHANGE_THEME),
        )
        val help = listOfNotNull(
            row(SettingsMenuItem.SUPPORT, summary?.pendingSupportTicketsMenuCount ?: 0),
            row(SettingsMenuItem.GIVE_FEEDBACK),
            row(SettingsMenuItem.LEGAL).onlyIf(access.allows(Permission.COMPANY_CMS_PAGE_VIEW)),
        )
        return listOf(
            security,
            SettingsMenuSection(SettingsSection.APP_SETTINGS, appSettings + common),
            SettingsMenuSection(SettingsSection.HELP_LEGAL, help),
        )
    }

    private fun companySettings(access: Access): List<SettingsMenuEntry> = listOfNotNull(
        row(SettingsMenuItem.COMMON_SETTING).onlyIf(access.allows(Permission.COMMON_SETTING_VIEW)),
        row(SettingsMenuItem.ATTENDANCE_GRACE_SETTINGS).onlyIf(access.allows(Permission.GRACE_SETTING_VIEW)),
        row(SettingsMenuItem.COMPANY_SETTINGS).onlyIf(access.allows(Permission.COMPANY_SETTING_VIEW)),
        row(SettingsMenuItem.SELFIE_REMINDER_SETTINGS).onlyIf(access.allows(Permission.SELFIE_REMINDER_SETTING_VIEW)),
        row(SettingsMenuItem.HOLIDAY_SETTING).onlyIf(access.allows(Permission.HOLIDAY_SETTING_VIEW)),
        row(SettingsMenuItem.SEND_NOTIFICATION).onlyIf(access.allows(Permission.COMPANY_SEND_NOTIFICATION_LIST)),
        row(SettingsMenuItem.SEND_EMAIL).onlyIf(access.allows(Permission.COMPANY_SEND_EMAIL_LIST)),
        MenuEntry(
            item = SettingsMenuItem.POLICY,
            children = listOfNotNull(
                row(SettingsMenuItem.CREATE_POLICY).onlyIf(
                    access.allowsAny(Permission.POLICY_CREATE_LIST, Permission.POLICY_LIST, Permission.POLICY_LIST_ALT),
                ),
                row(SettingsMenuItem.MY_POLICY),
            ),
        ),
    )

    private fun staffSettings(access: Access, user: User?): List<SettingsMenuEntry> = listOfNotNull(
        row(SettingsMenuItem.MY_POLICY),
        row(SettingsMenuItem.LEAVE_POLICY)
            .onlyIf(access.accountType == AccountType.GUARD && user?.guardLeavePolicyVisible == true),
    )

    private fun row(item: SettingsMenuItem, badge: Int = 0): SettingsMenuEntry = MenuEntry(item, badge)
}
