package solutions.maham.core.menu

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.menu.ProfileMenuItem as Item
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class ProfileMenuTest {

    private fun access(type: AccountType, vararg permissions: Permission) =
        Access(type, permissions.map { it.key }.toSet())

    private fun menu(type: AccountType, vararg permissions: Permission, summary: DashboardSummary? = null) =
        ProfileMenu.entries(access(type, *permissions), summary)

    private fun List<ProfileMenuEntry>.items() = map { it.item }

    private fun List<ProfileMenuEntry>.entry(item: Item) = first { it.item == item }

    private fun List<ProfileMenuEntry>.children(item: Item) = entry(item).children.orEmpty().map { it.item }

    @Test
    fun `the company sees every line in the Flutter order`() {
        val menu = menu(AccountType.COMPANY)

        assertEquals(
            listOf(
                Item.DASHBOARD, Item.EMPLOYEE_TYPE, Item.EMPLOYEE, Item.SITE, Item.SITE_SUPERVISORS, Item.SHIFTING,
                Item.INSTRUCTION, Item.SCHEDULING, Item.LEAVE_MANAGEMENT, Item.PAYROLL, Item.PENALTIES,
                Item.PENALTY_OPTIONS, Item.ASSETS_GROUP, Item.INCIDENT_REPORTS, Item.DELIVERIES_GROUP, Item.VISITOR,
                Item.ATTENDANCE_GROUP, Item.SELFIE_REQUEST, Item.PEER_VERIFICATION, Item.TASK, Item.COMPLAINT_GROUP,
                Item.SOS_ALERTS, Item.NOTES, Item.PROFILE_UPDATE_REQUESTS, Item.ACCOUNT_DELETE_REQUESTS, Item.NEWS,
                Item.ANNOUNCEMENT, Item.CHAT, Item.ROLE_PERMISSION, Item.DELETE_ACCOUNT, Item.LOGOUT,
            ),
            menu.items(),
        )
        assertEquals(listOf(Item.SCHEDULING_LIST, Item.AVAILABILITY), menu.children(Item.SCHEDULING))
        assertEquals(listOf(Item.LEAVE_POLICY, Item.LEAVE), menu.children(Item.LEAVE_MANAGEMENT))
        assertEquals(listOf(Item.ASSETS, Item.ASSET_CATEGORIES), menu.children(Item.ASSETS_GROUP))
        assertEquals(listOf(Item.DELIVERIES, Item.DELIVERY_TYPES), menu.children(Item.DELIVERIES_GROUP))
        assertEquals(
            listOf(Item.ATTENDANCE, Item.ATTENDANCE_APPROVAL, Item.MANUAL_ENTRY),
            menu.children(Item.ATTENDANCE_GROUP),
        )
        assertEquals(listOf(Item.TASK_LIST, Item.TASK_PENALTIES), menu.children(Item.TASK))
        assertEquals(
            listOf(Item.COMPLAINT_EMPLOYEE, Item.COMPLAINT_SITE_MANAGEMENT, Item.COMPLAINT_SITE_SUPERVISOR),
            menu.children(Item.COMPLAINT_GROUP),
        )
        assertEquals(
            listOf(
                Item.ACCOUNT_DELETE_EMPLOYEE,
                Item.ACCOUNT_DELETE_SITE_MANAGEMENT,
                Item.ACCOUNT_DELETE_SITE_SUPERVISOR,
                Item.ACCOUNT_DELETE_COMPANY_ROLE,
            ),
            menu.children(Item.ACCOUNT_DELETE_REQUESTS),
        )
        assertEquals(listOf(Item.CREATE_NEWS, Item.MY_NEWS), menu.children(Item.NEWS))
        assertEquals(listOf(Item.CREATE_ANNOUNCEMENT, Item.MY_ANNOUNCEMENTS), menu.children(Item.ANNOUNCEMENT))
    }

    @Test
    fun `a company role without permissions keeps only the lines that need none`() {
        val menu = menu(AccountType.COMPANY_ROLE)

        assertEquals(
            listOf(Item.DASHBOARD, Item.NEWS, Item.ANNOUNCEMENT, Item.CHAT, Item.DELETE_ACCOUNT, Item.LOGOUT),
            menu.items(),
        )
        assertEquals(listOf(Item.MY_NEWS), menu.children(Item.NEWS))
        assertEquals(listOf(Item.MY_ANNOUNCEMENTS), menu.children(Item.ANNOUNCEMENT))
    }

    @Test
    fun `each plain line of a company role needs its own list permission`() {
        val needs = mapOf(
            Item.EMPLOYEE_TYPE to Permission.EMPLOYEE_TYPE_LIST,
            Item.EMPLOYEE to Permission.EMPLOYEE_LIST,
            Item.SITE to Permission.SITE_LIST,
            Item.SITE_SUPERVISORS to Permission.SITE_SUPERVISOR_LIST,
            Item.SHIFTING to Permission.SHIFTING_LIST,
            Item.INSTRUCTION to Permission.INSTRUCTION_LIST,
            Item.PAYROLL to Permission.PAYROLL_SETTING_LIST,
            Item.PENALTIES to Permission.PENALTY_LIST,
            Item.PENALTY_OPTIONS to Permission.PENALTY_OPTION_LIST,
            Item.INCIDENT_REPORTS to Permission.INCIDENT_REPORT_LIST,
            Item.VISITOR to Permission.VISITOR_LIST,
            Item.SELFIE_REQUEST to Permission.MISSED_SELFIE_LIST,
            Item.PEER_VERIFICATION to Permission.PEER_VERIFICATION_LIST,
            Item.SOS_ALERTS to Permission.SOS_LIST,
            Item.PROFILE_UPDATE_REQUESTS to Permission.PROFILE_UPDATE_REQUEST_LIST,
        )
        val base = menu(AccountType.COMPANY_ROLE).items().toSet()

        needs.forEach { (item, permission) ->
            assertEquals("$item with ${permission.key}", base + item, menu(AccountType.COMPANY_ROLE, permission).items().toSet())
        }
    }

    @Test
    fun `a group of a company role shows with any of its permissions and only the allowed children`() {
        fun children(group: Item, vararg permissions: Permission) =
            menu(AccountType.COMPANY_ROLE, *permissions).firstOrNull { it.item == group }?.children?.map { it.item }

        assertEquals(listOf(Item.SCHEDULING_LIST), children(Item.SCHEDULING, Permission.SCHEDULING_LIST))
        assertEquals(listOf(Item.AVAILABILITY), children(Item.SCHEDULING, Permission.EMPLOYEE_AVAILABILITY_LIST))
        assertEquals(listOf(Item.LEAVE_POLICY), children(Item.LEAVE_MANAGEMENT, Permission.LEAVE_POLICY_LIST))
        assertEquals(listOf(Item.LEAVE), children(Item.LEAVE_MANAGEMENT, Permission.LEAVE_LIST))
        assertEquals(listOf(Item.ASSETS), children(Item.ASSETS_GROUP, Permission.ASSET_LIST))
        assertEquals(listOf(Item.ASSET_CATEGORIES), children(Item.ASSETS_GROUP, Permission.ASSET_CATEGORY_LIST))
        assertEquals(listOf(Item.DELIVERIES), children(Item.DELIVERIES_GROUP, Permission.DELIVERY_LIST))
        assertEquals(listOf(Item.DELIVERY_TYPES), children(Item.DELIVERIES_GROUP, Permission.DELIVERY_TYPE_LIST))
        // The server lists the types for a role that may only add them.
        assertEquals(listOf(Item.DELIVERY_TYPES), children(Item.DELIVERIES_GROUP, Permission.DELIVERY_TYPE_ADD))
        assertNull(children(Item.DELIVERIES_GROUP, Permission.DELIVERY_TYPE_UPDATE))
        assertEquals(listOf(Item.ATTENDANCE), children(Item.ATTENDANCE_GROUP, Permission.ATTENDANCE_LIST))
        assertEquals(
            listOf(Item.ATTENDANCE_APPROVAL),
            children(Item.ATTENDANCE_GROUP, Permission.ATTENDANCE_APPROVAL_LIST),
        )
        assertEquals(listOf(Item.MANUAL_ENTRY), children(Item.ATTENDANCE_GROUP, Permission.MANUAL_ENTRY_LIST))
        assertNull(children(Item.SCHEDULING))
        assertNull(children(Item.ATTENDANCE_GROUP, Permission.LEAVE_LIST))
    }

    @Test
    fun `task, complaints and account delete requests of a company role hang on one permission each`() {
        val tasks = menu(AccountType.COMPANY_ROLE, Permission.TASK_MAIN_LIST)
        assertEquals(listOf(Item.TASK_LIST), tasks.children(Item.TASK))
        assertEquals(
            listOf(Item.TASK_LIST, Item.TASK_PENALTIES),
            menu(AccountType.COMPANY_ROLE, Permission.TASK_MAIN_LIST, Permission.PENALTY_LIST).children(Item.TASK),
        )
        // The penalty permission alone does not bring the task group.
        assertFalse(Item.TASK in menu(AccountType.COMPANY_ROLE, Permission.PENALTY_LIST).items())

        assertEquals(
            listOf(Item.COMPLAINT_EMPLOYEE, Item.COMPLAINT_SITE_MANAGEMENT, Item.COMPLAINT_SITE_SUPERVISOR),
            menu(AccountType.COMPANY_ROLE, Permission.COMPLAINT_LIST).children(Item.COMPLAINT_GROUP),
        )

        assertEquals(
            "a company role never sees the requests of company roles",
            listOf(Item.ACCOUNT_DELETE_EMPLOYEE, Item.ACCOUNT_DELETE_SITE_MANAGEMENT, Item.ACCOUNT_DELETE_SITE_SUPERVISOR),
            menu(AccountType.COMPANY_ROLE, Permission.ACCOUNT_DELETE_REQUEST_LIST).children(Item.ACCOUNT_DELETE_REQUESTS),
        )
    }

    @Test
    fun `notes, role and permission, and the create lines of a company role`() {
        listOf(Permission.EMPLOYEE_LIST_NOTES, Permission.ADD_NOTES, Permission.EDIT_NOTES, Permission.DELETE_NOTES)
            .forEach { assertTrue(it.key, Item.NOTES in menu(AccountType.COMPANY_ROLE, it).items()) }
        listOf(Permission.SUPERVISOR_ROLE_LIST, Permission.SUPERVISOR_LIST)
            .forEach { assertTrue(it.key, Item.ROLE_PERMISSION in menu(AccountType.COMPANY_ROLE, it).items()) }

        assertEquals(
            listOf(Item.CREATE_NEWS, Item.MY_NEWS),
            menu(AccountType.COMPANY_ROLE, Permission.NEWS_CREATE_LIST).children(Item.NEWS),
        )
        assertEquals(
            listOf(Item.CREATE_ANNOUNCEMENT, Item.MY_ANNOUNCEMENTS),
            menu(AccountType.COMPANY_ROLE, Permission.ANNOUNCEMENT_CREATE_LIST).children(Item.ANNOUNCEMENT),
        )
    }

    @Test
    fun `the site supervisor list`() {
        val menu = menu(AccountType.SITE_SUPERVISOR)

        assertEquals(
            listOf(
                Item.EMPLOYEE, Item.SHIFTING, Item.SCHEDULING_LIST, Item.INSTRUCTION, Item.LEAVE, Item.ATTENDANCE_GROUP,
                Item.SELFIE_REQUEST, Item.PENALTIES, Item.PEER_VERIFICATION, Item.ASSETS, Item.DELIVERY, Item.TASK,
                Item.VISITOR, Item.INCIDENT_REPORTS, Item.COMPLAINT_GROUP, Item.SUPPORT, Item.SOS, Item.SOS_ALERTS, Item.NOTES,
                Item.PROFILE_UPDATE_REQUESTS, Item.ACCOUNT_DELETE_REQUESTS, Item.MY_NEWS, Item.MY_ANNOUNCEMENTS,
                Item.CHAT, Item.PAYSLIPS, Item.DELETE_ACCOUNT, Item.LOGOUT,
            ),
            menu.items(),
        )
        assertEquals(
            listOf(Item.MY_ATTENDANCE, Item.EMPLOYEE_ATTENDANCE, Item.ATTENDANCE_APPROVAL, Item.MANUAL_ENTRY),
            menu.children(Item.ATTENDANCE_GROUP),
        )
        assertEquals(listOf(Item.TASK_LIST, Item.TASK_PENALTIES), menu.children(Item.TASK))
        assertEquals(
            listOf(Item.COMPLAINT_OWN, Item.COMPLAINT_ASSIGNED_EMPLOYEES),
            menu.children(Item.COMPLAINT_GROUP),
        )
        assertFalse("a plain line for the supervisor", menu.entry(Item.ACCOUNT_DELETE_REQUESTS).isGroup)
    }

    @Test
    fun `the guard list has no groups`() {
        val menu = menu(AccountType.GUARD)

        assertEquals(
            listOf(
                Item.ATTENDANCE, Item.PEER_VERIFICATION, Item.PENALTIES, Item.LEAVE, Item.COMPLAINT, Item.SUPPORT,
                Item.INCIDENT_REPORTS, Item.DELIVERY, Item.ASSETS, Item.VISITOR, Item.SOS, Item.SOS_ALERTS,
                Item.PAYSLIPS, Item.MARK_OR_NOTE, Item.MY_NEWS, Item.MY_ANNOUNCEMENTS, Item.CHAT,
                Item.DELETE_ACCOUNT, Item.LOGOUT,
            ),
            menu.items(),
        )
        assertTrue(menu.none { it.isGroup })
    }

    @Test
    fun `nobody signed in and account types that cannot use the app get no menu`() {
        assertEquals(emptyList<ProfileMenuEntry>(), ProfileMenu.entries(Access.NONE, null))
        assertEquals(emptyList<ProfileMenuEntry>(), menu(AccountType.SITE_MANAGEMENT))
        assertEquals(emptyList<ProfileMenuEntry>(), menu(AccountType.ADMIN))
    }

    @Test
    fun `no badges before the summary has loaded`() {
        fun List<ProfileMenuEntry>.badges(): List<Int> = flatMap { listOf(it.badge) + it.children.orEmpty().badges() }

        listOf(AccountType.COMPANY, AccountType.SITE_SUPERVISOR, AccountType.GUARD).forEach { type ->
            assertTrue(type.name, menu(type).badges().all { it == 0 })
        }
    }

    private val summary = DashboardSummary(
        pendingApprovals = 1,
        pendingApprovalsSiteSupervisors = 2,
        pendingLeaveRequests = 3,
        pendingLeaveRequestsSiteSupervisors = 4,
        pendingManualEntries = 5,
        pendingManualEntriesSiteSupervisors = 6,
        pendingProfileRequests = 7,
        pendingEmployeeComplaints = 8,
        pendingSiteManagementComplaints = 9,
        pendingSiteSupervisorComplaints = 10,
        pendingPenalties = 11,
        pendingPenaltiesSiteSupervisors = 12,
        pendingPenaltyAttendanceApprovals = 13,
        pendingPenaltyManualEntries = 14,
        pendingMissedSelfieActions = 15,
        pendingAccountDeleteRequests = 100,
        pendingAccountDeleteRequestsEmployee = 16,
        pendingAccountDeleteRequestsSiteManagement = 17,
        pendingAccountDeleteRequestsSiteSupervisor = 18,
        pendingAccountDeleteRequestsCompanyRole = 19,
        pendingSiteManagementIncidentReports = 20,
        pendingSiteSupervisorIncidentReports = 21,
        pendingGuardIncidentReports = 22,
        pendingSiteTasks = 23,
        pendingEmployeeTasks = 24,
        pendingEmployeeSupportTickets = 25,
    )

    @Test
    fun `the badges of the company`() {
        val menu = ProfileMenu.entries(access(AccountType.COMPANY), summary, chatUnread = 5)
        fun badge(item: Item) = menu.entry(item).badge
        fun childBadge(group: Item, item: Item) = menu.entry(group).children.orEmpty().first { it.item == item }.badge

        assertEquals(3 + 4, badge(Item.LEAVE_MANAGEMENT))
        assertEquals(3 + 4, childBadge(Item.LEAVE_MANAGEMENT, Item.LEAVE))
        assertEquals(11 + 12 + 13 + 14, badge(Item.PENALTIES))
        assertEquals(20 + 21 + 22, badge(Item.INCIDENT_REPORTS))
        assertEquals(1 + 2 + 5 + 6, badge(Item.ATTENDANCE_GROUP))
        assertEquals(0, childBadge(Item.ATTENDANCE_GROUP, Item.ATTENDANCE))
        assertEquals(1 + 2, childBadge(Item.ATTENDANCE_GROUP, Item.ATTENDANCE_APPROVAL))
        assertEquals(5 + 6, childBadge(Item.ATTENDANCE_GROUP, Item.MANUAL_ENTRY))
        assertEquals(15, badge(Item.SELFIE_REQUEST))
        assertEquals(23 + 24, badge(Item.TASK))
        assertEquals(8 + 9 + 10, badge(Item.COMPLAINT_GROUP))
        assertEquals(8, childBadge(Item.COMPLAINT_GROUP, Item.COMPLAINT_EMPLOYEE))
        assertEquals(9, childBadge(Item.COMPLAINT_GROUP, Item.COMPLAINT_SITE_MANAGEMENT))
        assertEquals(10, childBadge(Item.COMPLAINT_GROUP, Item.COMPLAINT_SITE_SUPERVISOR))
        assertEquals(7, badge(Item.PROFILE_UPDATE_REQUESTS))
        assertEquals(16 + 17 + 18 + 19, badge(Item.ACCOUNT_DELETE_REQUESTS))
        assertEquals(19, childBadge(Item.ACCOUNT_DELETE_REQUESTS, Item.ACCOUNT_DELETE_COMPANY_ROLE))
        assertEquals(5, badge(Item.CHAT))
        assertEquals(0, badge(Item.SCHEDULING))
        assertEquals(0, badge(Item.EMPLOYEE))
    }

    @Test
    fun `a company role's account delete badge leaves the company roles out`() {
        val menu = ProfileMenu.entries(
            access(AccountType.COMPANY_ROLE, Permission.ACCOUNT_DELETE_REQUEST_LIST),
            summary,
        )

        assertEquals(16 + 17 + 18, menu.entry(Item.ACCOUNT_DELETE_REQUESTS).badge)
    }

    @Test
    fun `the leave group of a role that cannot open the leave list shows no count`() {
        val policyOnly = ProfileMenu.entries(access(AccountType.COMPANY_ROLE, Permission.LEAVE_POLICY_LIST), summary)
        val withList = ProfileMenu.entries(access(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST), summary)

        assertEquals(0, policyOnly.entry(Item.LEAVE_MANAGEMENT).badge)
        assertEquals(7, withList.entry(Item.LEAVE_MANAGEMENT).badge)
    }

    @Test
    fun `the badges of the site supervisor`() {
        val menu = ProfileMenu.entries(access(AccountType.SITE_SUPERVISOR), summary, chatUnread = 2)
        fun badge(item: Item) = menu.entry(item).badge
        fun childBadge(group: Item, item: Item) = menu.entry(group).children.orEmpty().first { it.item == item }.badge

        assertEquals(3 + 4, badge(Item.LEAVE))
        assertEquals(1 + 2 + 5 + 6, badge(Item.ATTENDANCE_GROUP))
        assertEquals(1 + 2, childBadge(Item.ATTENDANCE_GROUP, Item.ATTENDANCE_APPROVAL))
        assertEquals(5 + 6, childBadge(Item.ATTENDANCE_GROUP, Item.MANUAL_ENTRY))
        assertEquals(15, badge(Item.SELFIE_REQUEST))
        assertEquals(11 + 12 + 13 + 14, badge(Item.PENALTIES))
        assertEquals(23 + 24, badge(Item.TASK))
        assertEquals("own and guards, not site management", 21 + 22, badge(Item.INCIDENT_REPORTS))
        assertEquals(8 + 9 + 10, badge(Item.COMPLAINT_GROUP))
        assertEquals(0, childBadge(Item.COMPLAINT_GROUP, Item.COMPLAINT_OWN))
        assertEquals(8, childBadge(Item.COMPLAINT_GROUP, Item.COMPLAINT_ASSIGNED_EMPLOYEES))
        assertEquals("the same count as Support in Settings", 25, badge(Item.SUPPORT))
        assertEquals(7, badge(Item.PROFILE_UPDATE_REQUESTS))
        assertEquals("the combined count, not the split", 100, badge(Item.ACCOUNT_DELETE_REQUESTS))
        assertEquals(2, badge(Item.CHAT))
    }

    @Test
    fun `the user profile button needs a permission only for a company role`() {
        assertTrue(ProfileMenu.showsUserProfileButton(access(AccountType.COMPANY)))
        assertTrue(ProfileMenu.showsUserProfileButton(access(AccountType.GUARD)))
        assertTrue(ProfileMenu.showsUserProfileButton(access(AccountType.SITE_SUPERVISOR)))
        assertFalse(ProfileMenu.showsUserProfileButton(access(AccountType.COMPANY_ROLE)))
        assertTrue(
            ProfileMenu.showsUserProfileButton(access(AccountType.COMPANY_ROLE, Permission.COMPANY_PROFILE_VIEW)),
        )
    }
}
