import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Profile menu rows")
struct ProfileMenuTests {
    private static let companyOrder = [
        "dashboard", "guardType", "guard", "site", "siteSupervisor", "shifting", "instruction",
        "schedulingModule", "leaveModule", "payroll", "penalties", "penaltyOptions", "assetsModule",
        "incidentReports", "deliveryModule", "visitor", "attendanceModule", "missedSelfieActions",
        "peerVerification", "task", "complaint", "sosAlertHistory", "employeeNotes",
        "profileUpdateRequests", "accountDeleteRequests", "news", "announcements", "chat",
        "rolePermission", "deActiveAccount", "logOut",
    ]

    private func menu(
        _ accountType: AccountType,
        _ permissions: [PermissionKey] = [],
        summary: DashboardSummary? = nil,
        unreadChats: Int = 0
    ) -> [MenuEntry] {
        ProfileMenu.entries(
            for: MenuSample.access(accountType, permissions),
            summary: summary,
            unreadChats: unreadChats
        )
    }

    // MARK: Guard

    @Test("a guard's menu, in order, with plain rows only")
    func guardMenu() {
        let entries = menu(.guard)

        #expect(entries.ids == [
            "attendance", "peerVerification", "penalties", "leave", "complaint", "support", "incidentReports",
            "delivery", "assets", "visitor", "sos", "sosAlertHistory", "payslips", "mark", "myNews",
            "myAnnouncements", "chat", "deActiveAccount", "logOut",
        ])
        #expect(entries.allSatisfy { $0.children.isEmpty })
        #expect(entries.map(\.title) == [
            MenuTitle(.attendance), MenuTitle(.peerVerification), MenuTitle(.penalties), MenuTitle(.leave),
            MenuTitle(.complaints), MenuTitle(.support), MenuTitle(.incidentReports), MenuTitle(.deliveryTitle),
            MenuTitle(.assets), MenuTitle(.visitorLog), MenuTitle(.sos), MenuTitle(.sosAlertsTitle),
            MenuTitle(.payslips), MenuTitle(.notes), MenuTitle(.myNews), MenuTitle(.myAnnouncements),
            MenuTitle(.chat), MenuTitle(.deactiveAccount), MenuTitle(.logout),
        ])
    }

    @Test("a guard's rows lead to the guard's screens")
    func guardRoutes() {
        let entries = menu(.guard)

        #expect(entries.entry("attendance")?.route == .attendance)
        #expect(entries.entry("penalties")?.route == .penalties)
        #expect(entries.entry("complaint")?.route == .complaints)
        #expect(entries.entry("support")?.route == .supportTickets)
        #expect(entries.entry("mark")?.route == .employeeNotes)
        #expect(entries.entry("sos")?.route == .sos)
        #expect(entries.entry("payslips")?.route == .payslips)
        #expect(entries.entry("chat")?.route == .chat)
        #expect(entries.entry("deActiveAccount")?.action == .askToDeleteAccount)
        #expect(entries.entry("logOut")?.action == .askToSignOut)
    }

    @Test("permissions never change a guard's or a site supervisor's menu",
          arguments: [AccountType.guard, .siteSupervisor])
    func fixedMenus(accountType: AccountType) {
        #expect(menu(accountType) == menu(accountType, MenuSample.everyMenuPermission))
    }

    // MARK: Site supervisor

    @Test("a site supervisor's menu, in order")
    func siteSupervisorMenu() {
        #expect(menu(.siteSupervisor).ids == [
            "guard", "shifting", "assignGuard", "instruction", "leave", "attendanceModule",
            "missedSelfieActions", "penalties", "peerVerification", "assets", "delivery", "task",
            "visitor", "incidentReports", "complaint", "support", "sos", "sosAlertHistory", "employeeNotes",
            "profileUpdateRequests", "accountDeleteRequests", "myNews", "myAnnouncements", "chat",
            "payslips", "deActiveAccount", "logOut",
        ])
    }

    @Test("Support sits under Complaints for guards and site supervisors, with the settings row's count",
          arguments: [AccountType.guard, .siteSupervisor])
    func supportUnderComplaints(accountType: AccountType) {
        let entries = menu(accountType)
        let ids = entries.ids
        #expect(ids.firstIndex(of: "support") == ids.firstIndex(of: "complaint").map { $0 + 1 })
        #expect(entries.entry("support")?.route == .supportTickets)
        #expect(entries.entry("support")?.title == MenuTitle(.support))
        #expect(!menu(.company).ids.contains("support"))
    }

    @Test("a site supervisor has their own attendance next to their employees'")
    func siteSupervisorAttendance() {
        let group = menu(.siteSupervisor).entry("attendanceModule")

        #expect(group?.children.ids == [
            "attendanceModule.myAttendance", "attendanceModule.attendance",
            "attendanceModule.attendanceApproval", "attendanceModule.manualEntryList",
        ])
        #expect(group?.children.map(\.route) == [.ownAttendance, .attendance, .attendanceApproval, .manualEntries])
        #expect(group?.children.map(\.title) == [
            MenuTitle(.attendance), MenuTitle(.employee, .attendance), MenuTitle(.attendanceApproval),
            MenuTitle(.attendanceApprovalManualEntry),
        ])
    }

    @Test("every account names the complaints row Complaints and the notes row Notes")
    func oneWordForOneThing() {
        let company = menu(.company)
        #expect(company.entry("complaint")?.title == MenuTitle(.complaints))
        #expect(company.entry("employeeNotes")?.title == MenuTitle(.notes))
        let supervisor = menu(.siteSupervisor)
        #expect(supervisor.entry("complaint")?.title == MenuTitle(.complaints))
        #expect(supervisor.entry("employeeNotes")?.title == MenuTitle(.notes))
        let guardMenu = menu(.guard)
        #expect(guardMenu.entry("complaint")?.title == MenuTitle(.complaints))
        #expect(guardMenu.entry("mark")?.title == MenuTitle(.notes))
    }

    @Test("the buttons say what they open, in the same words on both apps")
    func buttonWords() {
        #expect(ProfileHeader.editProfileTitle == .editProfile)
        #expect(HomeModel.attendanceDetailsTitle == .viewDetails)
        #expect(HomeModel.shiftDetailsTitle == .shiftDetails)
    }

    @Test("a site supervisor sees their own complaints and the ones assigned to them")
    func siteSupervisorComplaints() {
        let group = menu(.siteSupervisor).entry("complaint")

        #expect(group?.children.map(\.title) == [MenuTitle(.siteSupervisor), MenuTitle(.employee)])
        #expect(group?.children.map(\.route) == [
            .complaintList(ComplaintListArguments(subject: .siteSupervisor, scope: .own)),
            .complaintList(ComplaintListArguments(subject: .employee, scope: .assigned)),
        ])
    }

    @Test("a site supervisor's other rows")
    func siteSupervisorRoutes() {
        let entries = menu(.siteSupervisor)

        #expect(entries.entry("assignGuard")?.route == .schedules)
        #expect(entries.entry("leave")?.route == .leaves)
        #expect(entries.entry("accountDeleteRequests")?.route == .accountDeleteRequests(requester: nil))
        #expect(entries.entry("accountDeleteRequests")?.children.isEmpty == true)
        #expect(entries.entry("task")?.children.map(\.route) == [.taskList, .taskPenalties])
        #expect(entries.entry("delivery")?.route == .deliveries)
    }

    @Test("a site supervisor's badges")
    func siteSupervisorBadges() {
        let summary = DashboardSummary([
            .pendingLeaveRequests: 2, .pendingLeaveRequestsSiteSupervisors: 1,
            .pendingApprovals: 4, .pendingManualEntries: 5,
            .pendingMissedSelfieActions: 6, .pendingPenalties: 7,
            .pendingSiteTasks: 1, .pendingEmployeeTasks: 1,
            .pendingSiteManagementIncidentReports: 100, .pendingSiteSupervisorIncidentReports: 3,
            .pendingGuardIncidentReports: 5,
            .pendingEmployeeComplaints: 9, .pendingSiteSupervisorComplaints: 1,
            .pendingProfileRequests: 11, .pendingAccountDeleteRequests: 12,
        ])
        let entries = menu(.siteSupervisor, summary: summary, unreadChats: 13)

        #expect(entries.entry("leave")?.badge == 3)
        #expect(entries.entry("attendanceModule")?.badge == 9)
        #expect(entries.entry("attendanceModule.attendanceApproval")?.badge == 4)
        #expect(entries.entry("attendanceModule.manualEntryList")?.badge == 5)
        #expect(entries.entry("attendanceModule.myAttendance")?.badge == nil)
        #expect(entries.entry("missedSelfieActions")?.badge == 6)
        #expect(entries.entry("penalties")?.badge == 7)
        #expect(entries.entry("task")?.badge == 2)
        #expect(entries.entry("incidentReports")?.badge == 8)
        #expect(entries.entry("complaint")?.badge == 10)
        #expect(entries.entry("complaint.employee")?.badge == 9)
        #expect(entries.entry("complaint.siteSupervisor")?.badge == nil)
        #expect(entries.entry("profileUpdateRequests")?.badge == 11)
        #expect(entries.entry("accountDeleteRequests")?.badge == 12)
        #expect(entries.entry("chat")?.badge == 13)
    }

    // MARK: Company

    @Test("the owner's menu, in order")
    func ownerMenu() {
        #expect(menu(.company).ids == Self.companyOrder)
    }

    @Test("the owner's groups and their children")
    func ownerGroups() {
        let entries = menu(.company)

        #expect(entries.filter { !$0.children.isEmpty }.ids == [
            "schedulingModule", "leaveModule", "assetsModule", "deliveryModule", "attendanceModule",
            "task", "complaint", "accountDeleteRequests", "news", "announcements",
        ])
        #expect(entries.entry("schedulingModule")?.children.map(\.route) == [.schedules, .employeeAvailability])
        #expect(entries.entry("leaveModule")?.children.map(\.route) == [.leavePolicies, .leaves])
        #expect(entries.entry("assetsModule")?.children.map(\.route) == [.assets, .assetCategories])
        #expect(entries.entry("deliveryModule")?.children.map(\.route) == [.deliveries, .deliveryTypes])
        #expect(entries.entry("attendanceModule")?.children.map(\.route) == [
            .attendance, .attendanceApproval, .manualEntries,
        ])
        #expect(entries.entry("attendanceModule.attendance")?.title == MenuTitle(.attendance))
        #expect(entries.entry("task")?.children.map(\.route) == [.taskList, .taskPenalties])
        #expect(entries.entry("news")?.children.map(\.route) == [.manageNews, .myNews])
        #expect(entries.entry("announcements")?.children.map(\.route) == [.manageAnnouncements, .myAnnouncements])
        #expect(entries.entry("complaint")?.children.map(\.route) == [
            .complaintList(ComplaintListArguments(subject: .employee)),
            .complaintList(ComplaintListArguments(subject: .siteManagement, creator: .siteManagement)),
            .complaintList(ComplaintListArguments(subject: .siteSupervisor, creator: .siteSupervisor)),
        ])
        #expect(entries.entry("accountDeleteRequests")?.children.map(\.route) == [
            .accountDeleteRequests(requester: .guard),
            .accountDeleteRequests(requester: .siteManagement),
            .accountDeleteRequests(requester: .siteSupervisor),
            .accountDeleteRequests(requester: .companyRole),
        ])
    }

    @Test("the owner's plain rows lead to the company's screens")
    func ownerRoutes() {
        let entries = menu(.company)

        #expect(entries.entry("dashboard")?.action == .returnToDashboard)
        #expect(entries.entry("guardType")?.route == .employeeTypes)
        #expect(entries.entry("guard")?.route == .employees)
        #expect(entries.entry("site")?.route == .sites)
        #expect(entries.entry("siteSupervisor")?.route == .siteSupervisors)
        #expect(entries.entry("siteSupervisor")?.title == MenuTitle(.siteSupervisorList))
        #expect(entries.entry("shifting")?.route == .shiftings)
        #expect(entries.entry("instruction")?.route == .instructions)
        #expect(entries.entry("payroll")?.route == .companyPayroll)
        #expect(entries.entry("penaltyOptions")?.route == .penaltyOptions)
        #expect(entries.entry("visitor")?.route == .visitorLog)
        #expect(entries.entry("missedSelfieActions")?.route == .missedSelfieActions)
        #expect(entries.entry("peerVerification")?.route == .peerVerifications)
        #expect(entries.entry("sosAlertHistory")?.route == .sosAlertHistory)
        #expect(entries.entry("employeeNotes")?.route == .employeeNotes)
        #expect(entries.entry("profileUpdateRequests")?.route == .profileUpdateRequests)
        #expect(entries.entry("rolePermission")?.route == .rolePermission)
    }

    @Test("the owner's badges")
    func ownerBadges() {
        let summary = DashboardSummary([
            .pendingLeaveRequests: 2, .pendingApprovals: 3, .pendingManualEntries: 4,
            .pendingPenalties: 5, .pendingPenaltyManualEntries: 1,
            .pendingSiteManagementIncidentReports: 1, .pendingGuardIncidentReports: 2,
            .pendingMissedSelfieActions: 6, .pendingSiteTasks: 7,
            .pendingEmployeeComplaints: 1, .pendingSiteManagementComplaints: 2, .pendingSiteSupervisorComplaints: 3,
            .pendingProfileRequests: 8,
            .pendingAccountDeleteRequestsEmployee: 1, .pendingAccountDeleteRequestsSiteManagement: 2,
            .pendingAccountDeleteRequestsSiteSupervisor: 3, .pendingAccountDeleteRequestsCompanyRole: 4,
        ])
        let entries = menu(.company, summary: summary)

        #expect(entries.entry("schedulingModule")?.badge == nil)
        #expect(entries.entry("leaveModule")?.badge == 2)
        #expect(entries.entry("leaveModule.leave")?.badge == 2)
        #expect(entries.entry("leaveModule.leavePolicy")?.badge == nil)
        #expect(entries.entry("penalties")?.badge == 6)
        #expect(entries.entry("incidentReports")?.badge == 3)
        #expect(entries.entry("attendanceModule")?.badge == 7)
        #expect(entries.entry("missedSelfieActions")?.badge == 6)
        #expect(entries.entry("task")?.badge == 7)
        #expect(entries.entry("complaint")?.badge == 6)
        #expect(entries.entry("complaint.employee")?.badge == 1)
        #expect(entries.entry("complaint.siteManagement")?.badge == 2)
        #expect(entries.entry("complaint.siteSupervisor")?.badge == 3)
        #expect(entries.entry("profileUpdateRequests")?.badge == 8)
        #expect(entries.entry("accountDeleteRequests")?.badge == 10)
        #expect(entries.entry("accountDeleteRequests.companyRole")?.badge == 4)
    }

    @Test("no summary means no badge anywhere", arguments: [AccountType.company, .siteSupervisor, .guard])
    func noSummary(accountType: AccountType) {
        let entries = menu(accountType)
        let badges = entries.flatMap { [$0] + $0.children }.filter { $0.id != "chat" }.compactMap(\.badge)
        #expect(badges.isEmpty)
    }

    // MARK: Company role

    @Test("a staff member without permissions keeps only the rows nobody needs a permission for")
    func staffWithoutPermissions() {
        let entries = menu(.companyRole)

        #expect(entries.ids == ["dashboard", "news", "announcements", "chat", "deActiveAccount", "logOut"])
        #expect(entries.entry("news")?.children.ids == ["news.myNews"])
        #expect(entries.entry("announcements")?.children.ids == ["announcements.myAnnouncements"])
    }

    @Test("a staff member with every permission sees the owner's menu, without the staff's deletion requests")
    func staffWithEveryPermission() {
        let entries = menu(.companyRole, MenuSample.everyMenuPermission)

        #expect(entries.ids == Self.companyOrder)
        #expect(entries.entry("accountDeleteRequests")?.children.ids == [
            "accountDeleteRequests.employee", "accountDeleteRequests.siteManagement",
            "accountDeleteRequests.siteSupervisor",
        ])
        let owner = menu(.company)
        #expect(entries.filter { $0.id != "accountDeleteRequests" } == owner.filter { $0.id != "accountDeleteRequests" })
    }

    @Test("each row appears with its own permission and with no other", arguments: [
        ("guardType", PermissionKey.employeeTypeList), ("guard", .employeeList), ("site", .siteList),
        ("siteSupervisor", .siteSupervisorList), ("shifting", .shiftingList), ("instruction", .instructionList),
        ("schedulingModule", .schedulingList), ("schedulingModule", .employeeAvailabilityList),
        ("leaveModule", .leaveList), ("leaveModule", .leavePolicyList), ("payroll", .payrollSettingList),
        ("penalties", .penaltyList), ("penaltyOptions", .penaltyOptionList), ("assetsModule", .assetList),
        ("assetsModule", .assetCategoryList), ("incidentReports", .incidentReportList),
        ("deliveryModule", .deliveryList), ("deliveryModule", .deliveryTypeList), ("visitor", .visitorList),
        ("attendanceModule", .attendanceList), ("attendanceModule", .attendanceApprovalList),
        ("attendanceModule", .manualEntryList), ("missedSelfieActions", .missedSelfieList),
        ("peerVerification", .peerVerificationList), ("task", .taskMainList), ("complaint", .complaintList),
        ("sosAlertHistory", .sosList), ("employeeNotes", .employeeListNotes), ("employeeNotes", .addNotes),
        ("employeeNotes", .editNotes), ("employeeNotes", .deleteNotes),
        ("profileUpdateRequests", .profileUpdateRequestList),
        ("accountDeleteRequests", .accountDeleteRequestList), ("rolePermission", .supervisorRoleList),
        ("rolePermission", .supervisorList),
    ])
    func staffRowGate(row: String, permission: PermissionKey) {
        let always: Set<String> = ["dashboard", "news", "announcements", "chat", "deActiveAccount", "logOut"]
        let entries = menu(.companyRole, [permission])

        #expect(Set(entries.ids) == always.union([row]))
    }

    @Test("a group shows only the children the role includes", arguments: [
        ("schedulingModule", PermissionKey.schedulingList, ["schedulingModule.assignGuard"]),
        ("schedulingModule", .employeeAvailabilityList, ["schedulingModule.employeeAvailability"]),
        ("leaveModule", .leavePolicyList, ["leaveModule.leavePolicy"]),
        ("leaveModule", .leaveList, ["leaveModule.leave"]),
        ("assetsModule", .assetList, ["assetsModule.assets"]),
        ("assetsModule", .assetCategoryList, ["assetsModule.assetCategories"]),
        ("deliveryModule", .deliveryList, ["deliveryModule.delivery"]),
        ("deliveryModule", .deliveryTypeList, ["deliveryModule.deliveryTypes"]),
        ("attendanceModule", .attendanceList, ["attendanceModule.attendance"]),
        ("attendanceModule", .attendanceApprovalList, ["attendanceModule.attendanceApproval"]),
        ("attendanceModule", .manualEntryList, ["attendanceModule.manualEntryList"]),
        ("task", .taskMainList, ["task.taskList"]),
        ("complaint", .complaintList, ["complaint.employee", "complaint.siteManagement", "complaint.siteSupervisor"]),
    ])
    func staffGroupChildren(group: String, permission: PermissionKey, children: [String]) {
        #expect(menu(.companyRole, [permission]).entry(group)?.children.ids == children)
    }

    @Test("children that need a second permission")
    func staffSecondPermission() {
        #expect(menu(.companyRole, [.taskMainList, .penaltyList]).entry("task")?.children.ids == [
            "task.taskList", "task.taskPenalties",
        ])
        #expect(menu(.companyRole, [.newsCreateList]).entry("news")?.children.ids == ["news.create", "news.myNews"])
        #expect(menu(.companyRole, [.announcementCreateList]).entry("announcements")?.children.ids == [
            "announcements.create", "announcements.myAnnouncements",
        ])
        // The penalty list alone shows the Penalties row but not the Task group.
        #expect(menu(.companyRole, [.penaltyList]).entry("task") == nil)
    }

    @Test("the leave badge of the group needs the leave list")
    func staffLeaveBadge() {
        let summary = DashboardSummary([.pendingLeaveRequests: 4])

        #expect(menu(.companyRole, [.leavePolicyList], summary: summary).entry("leaveModule")?.badge == nil)
        #expect(menu(.companyRole, [.leaveList], summary: summary).entry("leaveModule")?.badge == 4)
    }

    // MARK: Other account types

    @Test("an account type that cannot use the app has next to nothing")
    func otherAccountTypes() {
        #expect(menu(.siteManagement).ids == ["myNews", "myAnnouncements", "chat"])
        #expect(menu(.admin).isEmpty)
        #expect(menu(.subAdmin).isEmpty)
        #expect(menu(.unknown).isEmpty)
    }

    // MARK: Consistency

    @Test("ids are unique and every row that opens a screen has a title for it", arguments: [
        AccountType.company, .companyRole, .siteSupervisor, .guard,
    ])
    func consistency(accountType: AccountType) {
        let entries = menu(accountType, MenuSample.everyMenuPermission)
        let all = entries.flatMap { [$0] + $0.children }

        #expect(Set(all.ids).count == all.count)
        #expect(all.compactMap(\.route).allSatisfy { $0.title != nil })
        #expect(entries.allSatisfy { $0.icon != nil })
        #expect(entries.flatMap(\.children).allSatisfy { $0.icon == nil })
        // A group that shows always has something to open.
        #expect(entries.allSatisfy { $0.action != nil || !$0.children.isEmpty })
    }
}

@Suite("Profile header")
struct ProfileHeaderTests {
    @Test("name, email, company and account type of the user")
    func filled() {
        let user = User(
            name: "Fahad Al-Mutairi",
            email: "fahad@example.com",
            profileImage: "profile/fahad.jpg",
            accountType: .guard,
            companyDetails: CompanyDetails(companyName: "Example Security")
        )
        let header = ProfileHeader(user: user, access: MenuSample.access(.guard))

        #expect(header.name == "Fahad Al-Mutairi")
        #expect(header.email == "fahad@example.com")
        #expect(header.companyName == "Example Security")
        #expect(header.imagePath == "profile/fahad.jpg")
        #expect(header.accountTypeLabel == LKey("securityEmployee"))
        #expect(header.showsEditProfile)
    }

    @Test("missing values show a dash, and a missing company or picture shows nothing")
    func empty() {
        let header = ProfileHeader(user: User(email: "  ", profileImage: ""), access: MenuSample.access(.unknown))

        #expect(header.name == "-")
        #expect(header.email == "-")
        #expect(header.companyName == nil)
        #expect(header.imagePath == nil)
        #expect(header.accountTypeLabel == nil)
        #expect(ProfileHeader(user: nil, access: MenuSample.access(.unknown)).name == "-")
    }

    @Test("each account type has its own label", arguments: [
        (AccountType.company, "companyManagement"), (.companyRole, "companyRole"),
        (.siteSupervisor, "siteSupervisor"), (.guard, "securityEmployee"),
    ])
    func labels(accountType: AccountType, key: String) {
        let header = ProfileHeader(user: Sample.user(accountType), access: MenuSample.access(accountType))
        #expect(header.accountTypeLabel == LKey(key))
    }

    @Test("a staff member needs the profile permission for the User Profile button")
    func editProfileGate() {
        let user = Sample.user(.companyRole)

        #expect(ProfileHeader(user: user, access: MenuSample.access(.companyRole)).showsEditProfile == false)
        #expect(ProfileHeader(user: user, access: MenuSample.access(.companyRole, [.companyProfileView])).showsEditProfile)
        #expect(ProfileHeader(user: Sample.user(.company), access: MenuSample.access(.company)).showsEditProfile)
        #expect(ProfileHeader(user: Sample.user(.siteSupervisor), access: MenuSample.access(.siteSupervisor)).showsEditProfile)
    }
}
