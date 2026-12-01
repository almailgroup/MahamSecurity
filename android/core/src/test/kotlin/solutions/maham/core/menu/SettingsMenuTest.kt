package solutions.maham.core.menu

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.menu.SettingsMenuItem as Item
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.session.Access

class SettingsMenuTest {

    private fun sections(
        type: AccountType,
        vararg permissions: Permission,
        user: User = User(id = "u", accountType = type),
        summary: DashboardSummary? = null,
    ) = SettingsMenu.sections(Access(type, permissions.map { it.key }.toSet()), user, summary)

    private fun List<SettingsMenuSection>.items(section: SettingsSection) =
        first { it.section == section }.entries.map { it.item }

    @Test
    fun `every account starts with the two-factor switch`() {
        AccountType.entries.filter { it.allowsMobileAppLogin }.forEach { type ->
            assertEquals(type.name, listOf(Item.TWO_FACTOR), sections(type).items(SettingsSection.PRIVACY_SECURITY))
        }
    }

    @Test
    fun `the company sees the company settings, then language, password and theme`() {
        val sections = sections(AccountType.COMPANY)

        assertEquals(
            listOf(SettingsSection.PRIVACY_SECURITY, SettingsSection.APP_SETTINGS, SettingsSection.HELP_LEGAL),
            sections.map { it.section },
        )
        assertEquals(
            listOf(
                Item.COMMON_SETTING, Item.ATTENDANCE_GRACE_SETTINGS, Item.COMPANY_SETTINGS,
                Item.SELFIE_REMINDER_SETTINGS, Item.HOLIDAY_SETTING, Item.SEND_NOTIFICATION, Item.SEND_EMAIL,
                Item.POLICY, Item.LANGUAGE, Item.CHANGE_PASSWORD, Item.CHANGE_THEME,
            ),
            sections.items(SettingsSection.APP_SETTINGS),
        )
        val policy = sections[1].entries.first { it.item == Item.POLICY }
        assertEquals(listOf(Item.CREATE_POLICY, Item.MY_POLICY), policy.children?.map { it.item })
        assertEquals(listOf(Item.SUPPORT, Item.GIVE_FEEDBACK, Item.LEGAL), sections.items(SettingsSection.HELP_LEGAL))
    }

    @Test
    fun `a company role without permissions keeps the policy group, language, password, theme, support and feedback`() {
        val sections = sections(AccountType.COMPANY_ROLE)

        assertEquals(
            listOf(Item.POLICY, Item.LANGUAGE, Item.CHANGE_PASSWORD, Item.CHANGE_THEME),
            sections.items(SettingsSection.APP_SETTINGS),
        )
        assertEquals(
            listOf(Item.MY_POLICY),
            sections[1].entries.first { it.item == Item.POLICY }.children?.map { it.item },
        )
        assertEquals(listOf(Item.SUPPORT, Item.GIVE_FEEDBACK), sections.items(SettingsSection.HELP_LEGAL))
    }

    @Test
    fun `each company line of a role needs its view permission`() {
        val needs = mapOf(
            Item.COMMON_SETTING to Permission.COMMON_SETTING_VIEW,
            Item.ATTENDANCE_GRACE_SETTINGS to Permission.GRACE_SETTING_VIEW,
            Item.COMPANY_SETTINGS to Permission.COMPANY_SETTING_VIEW,
            Item.SELFIE_REMINDER_SETTINGS to Permission.SELFIE_REMINDER_SETTING_VIEW,
            Item.HOLIDAY_SETTING to Permission.HOLIDAY_SETTING_VIEW,
            Item.SEND_NOTIFICATION to Permission.COMPANY_SEND_NOTIFICATION_LIST,
            Item.SEND_EMAIL to Permission.COMPANY_SEND_EMAIL_LIST,
        )
        val base = sections(AccountType.COMPANY_ROLE).items(SettingsSection.APP_SETTINGS).toSet()

        needs.forEach { (item, permission) ->
            assertEquals(
                permission.key,
                base + item,
                sections(AccountType.COMPANY_ROLE, permission).items(SettingsSection.APP_SETTINGS).toSet(),
            )
        }
        assertTrue(
            Item.LEGAL in sections(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_PAGE_VIEW).items(SettingsSection.HELP_LEGAL),
        )
    }

    @Test
    fun `create policy shows for any of the three policy permissions, including the misspelt one`() {
        listOf(Permission.POLICY_CREATE_LIST, Permission.POLICY_LIST, Permission.POLICY_LIST_ALT).forEach { permission ->
            val policy = sections(AccountType.COMPANY_ROLE, permission)[1].entries.first { it.item == Item.POLICY }
            assertEquals(permission.key, listOf(Item.CREATE_POLICY, Item.MY_POLICY), policy.children?.map { it.item })
        }
    }

    @Test
    fun `a site supervisor sees my policy, then language, password and theme`() {
        val sections = sections(AccountType.SITE_SUPERVISOR)

        assertEquals(
            listOf(Item.MY_POLICY, Item.LANGUAGE, Item.CHANGE_PASSWORD, Item.CHANGE_THEME),
            sections.items(SettingsSection.APP_SETTINGS),
        )
        assertEquals(listOf(Item.SUPPORT, Item.GIVE_FEEDBACK, Item.LEGAL), sections.items(SettingsSection.HELP_LEGAL))
    }

    @Test
    fun `a guard sees the leave policy only when the company shows it`() {
        val hidden = sections(AccountType.GUARD)
        val shown = sections(
            AccountType.GUARD,
            user = User(id = "g", accountType = AccountType.GUARD, guardLeavePolicyVisible = true),
        )

        assertEquals(
            listOf(Item.MY_POLICY, Item.LANGUAGE, Item.CHANGE_PASSWORD, Item.CHANGE_THEME),
            hidden.items(SettingsSection.APP_SETTINGS),
        )
        assertEquals(
            listOf(Item.MY_POLICY, Item.LEAVE_POLICY, Item.LANGUAGE, Item.CHANGE_PASSWORD, Item.CHANGE_THEME),
            shown.items(SettingsSection.APP_SETTINGS),
        )
        assertEquals(listOf(Item.SUPPORT, Item.GIVE_FEEDBACK, Item.LEGAL), shown.items(SettingsSection.HELP_LEGAL))
    }

    @Test
    fun `the leave policy flag means nothing for a site supervisor`() {
        val sections = sections(
            AccountType.SITE_SUPERVISOR,
            user = User(id = "s", accountType = AccountType.SITE_SUPERVISOR, guardLeavePolicyVisible = true),
        )

        assertFalse(Item.LEAVE_POLICY in sections.items(SettingsSection.APP_SETTINGS))
    }

    @Test
    fun `without a user only the first section is shown`() {
        val sections = SettingsMenu.sections(Access.NONE, user = null, summary = null)

        assertEquals(listOf(SettingsSection.PRIVACY_SECURITY), sections.map { it.section })
    }

    @Test
    fun `the support line carries the waiting tickets`() {
        val split = DashboardSummary(
            pendingEmployeeSupportTickets = 2,
            pendingSiteSupportTickets = 50,
            pendingSiteManagementSupportTickets = 3,
            pendingSiteSupervisorSupportTickets = 4,
        )
        val combined = DashboardSummary(pendingEmployeeSupportTickets = 2, pendingSiteSupportTickets = 5)
        fun supportBadge(summary: DashboardSummary?) =
            sections(AccountType.COMPANY, summary = summary)[2].entries.first { it.item == Item.SUPPORT }.badge

        assertEquals(2 + 3 + 4, supportBadge(split))
        assertEquals(2 + 5, supportBadge(combined))
        assertEquals(0, supportBadge(null))
    }
}
