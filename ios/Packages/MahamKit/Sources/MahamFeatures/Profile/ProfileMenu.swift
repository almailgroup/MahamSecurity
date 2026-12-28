import Foundation
import MahamCore

/// The rows of the profile menu, in the Flutter app's order for each account type.
///
/// A company's staff member (Company role) gets the company's menu without the rows the
/// role does not include. Site supervisors and guards have fixed menus. Badges come from
/// the dashboard summary; without one, or with a zero, a row shows none.
public enum ProfileMenu {
    public static func entries(
        for access: AccessControl,
        summary: DashboardSummary?,
        unreadChats: Int = 0
    ) -> [MenuEntry] {
        let menu = Rows(builder: MenuBuilder(access: access), summary: summary, unreadChats: unreadChats)
        switch access.accountType {
        case .company, .companyRole:
            return menu.company(includesStaffDeletions: access.accountType == .company)
        case .siteSupervisor:
            return menu.siteSupervisor()
        case .guard:
            return menu.securityGuard()
        case .siteManagement:
            return [menu.myNews, menu.myAnnouncements, menu.chat].compactMap { $0 }
        case .admin, .subAdmin, .unknown:
            return []
        }
    }
}

private struct Rows {
    let builder: MenuBuilder
    let summary: DashboardSummary?
    let unreadChats: Int

    // MARK: Menus

    func company(includesStaffDeletions: Bool) -> [MenuEntry] {
        let rows: [MenuEntry?] = [
            builder.row("dashboard", MenuTitle(.dashboardTitle), icon: .home, action: .returnToDashboard),
            builder.row(
                "guardType", .employeeType, icon: .multiPerson,
                needs: .key(.employeeTypeList), opens: .employeeTypes
            ),
            employees(needs: .key(.employeeList)),
            builder.row("site", .site, icon: .site, needs: .key(.siteList), opens: .sites),
            builder.row(
                "siteSupervisor", .siteSupervisorList, icon: .multiPerson,
                needs: .key(.siteSupervisorList), opens: .siteSupervisors
            ),
            shifting(needs: .key(.shiftingList)),
            instruction(needs: .key(.instructionList)),
            builder.group(
                "schedulingModule", .schedulingTitle, icon: .calendar,
                needs: .any([.schedulingList, .employeeAvailabilityList]),
                children: [
                    builder.row(
                        "assignGuard", .schedulingListTitle,
                        needs: .key(.schedulingList), opens: .schedules
                    ),
                    builder.row(
                        "employeeAvailability", .employeeAvailability,
                        needs: .key(.employeeAvailabilityList), opens: .employeeAvailability
                    ),
                ]
            ),
            builder.group(
                "leaveModule", .leaveManagementTitle, icon: .leave,
                // The group's badge counts leave requests, so it follows the leave list.
                badge: builder.access.allows(.leaveList) ? summary?.pendingLeaveRequestsCount : nil,
                needs: .any([.leaveList, .leavePolicyList]),
                children: [
                    builder.row(
                        "leavePolicy", .leavePolicy,
                        needs: .key(.leavePolicyList), opens: .leavePolicies
                    ),
                    builder.row(
                        "leave", .leave, badge: summary?.pendingLeaveRequestsCount,
                        needs: .key(.leaveList), opens: PendingList.leaves.route(count: summary?.pendingLeaveRequestsCount)
                    ),
                ]
            ),
            builder.row(
                "payroll", .payroll, icon: .pay,
                needs: .key(.payrollSettingList), opens: .companyPayroll
            ),
            penalties(needs: .key(.penaltyList)),
            builder.row(
                "penaltyOptions", .penaltyOptions, icon: .pay,
                needs: .key(.penaltyOptionList), opens: .penaltyOptions
            ),
            builder.group(
                "assetsModule", .assets, icon: .task,
                needs: .any([.assetList, .assetCategoryList]),
                children: [
                    builder.row("assets", .assets, needs: .key(.assetList), opens: .assets),
                    builder.row(
                        "assetCategories", .assetCategories,
                        needs: .key(.assetCategoryList), opens: .assetCategories
                    ),
                ]
            ),
            builder.row(
                "incidentReports", .incidentReports, icon: .note,
                badge: summary?.pendingIncidentReportsMenuCount,
                needs: .key(.incidentReportList),
                opens: PendingList.incidentReports.route(count: summary?.pendingIncidentReportsMenuCount)
            ),
            builder.group(
                "deliveryModule", .deliveryMenu, icon: .uploadDocument,
                needs: .any([.deliveryList, .deliveryTypeList, .deliveryTypeAdd]),
                children: [
                    builder.row("delivery", .deliveryMenu, needs: .key(.deliveryList), opens: .deliveries),
                    builder.row(
                        "deliveryTypes", .deliveryTypes,
                        needs: DeliveryTypeRules.list.requirement, opens: .deliveryTypes
                    ),
                ]
            ),
            visitor(needs: .key(.visitorList)),
            attendanceGroup(
                needs: .any([.attendanceList, .attendanceApprovalList, .manualEntryList]),
                forSiteSupervisor: false
            ),
            missedSelfieActions(needs: .key(.missedSelfieList)),
            peerVerification(needs: .key(.peerVerificationList)),
            taskGroup(needs: .key(.taskMainList)),
            builder.group(
                "complaint", .complaints, icon: .info,
                badge: summary?.pendingComplaintsMenuCount,
                needs: .key(.complaintList),
                children: [
                    builder.row(
                        "employee", .employee, badge: summary?[.pendingEmployeeComplaints],
                        opens: .complaintList(
                            ComplaintListArguments(subject: .employee)
                                .onPending(when: summary?[.pendingEmployeeComplaints])
                        )
                    ),
                    builder.row(
                        "siteManagement", .sitesManagement,
                        badge: summary?.pendingSiteManagementComplaintsCount,
                        opens: .complaintList(
                            ComplaintListArguments(subject: .siteManagement, creator: .siteManagement)
                                .onPending(when: summary?.pendingSiteManagementComplaintsCount)
                        )
                    ),
                    builder.row(
                        "siteSupervisor", .siteSupervisor,
                        badge: summary?.pendingSiteSupervisorComplaintsCount,
                        opens: .complaintList(
                            ComplaintListArguments(subject: .siteSupervisor, creator: .siteSupervisor)
                                .onPending(when: summary?.pendingSiteSupervisorComplaintsCount)
                        )
                    ),
                ]
            ),
            sosAlertHistory(needs: .key(.sosList)),
            employeeNotes(needs: .any([.employeeListNotes, .addNotes, .editNotes, .deleteNotes])),
            profileUpdateRequests(needs: .key(.profileUpdateRequestList)),
            builder.group(
                "accountDeleteRequests", .accountDeleteRequest, icon: .deleteAccount,
                badge: summary?.pendingAccountDeleteRequestsMenuCount(includingCompanyRole: includesStaffDeletions),
                needs: .key(.accountDeleteRequestList),
                children: [
                    deletionRequests("employee", .employee, .guard, .pendingAccountDeleteRequestsEmployee),
                    deletionRequests(
                        "siteManagement", .sitesManagement, .siteManagement,
                        .pendingAccountDeleteRequestsSiteManagement
                    ),
                    deletionRequests(
                        "siteSupervisor", .siteSupervisor, .siteSupervisor,
                        .pendingAccountDeleteRequestsSiteSupervisor
                    ),
                    includesStaffDeletions
                        ? deletionRequests(
                            "companyRole", .companyRole, .companyRole,
                            .pendingAccountDeleteRequestsCompanyRole
                        )
                        : nil,
                ]
            ),
            builder.group(
                "news", .newsTitle, icon: .note,
                children: [
                    builder.row("create", .createNews, needs: .key(.newsCreateList), opens: .manageNews),
                    builder.row("myNews", .myNews, opens: .myNews),
                ]
            ),
            builder.group(
                "announcements", .announcement, icon: .info,
                children: [
                    builder.row(
                        "create", .createAnnouncement,
                        needs: .key(.announcementCreateList), opens: .manageAnnouncements
                    ),
                    builder.row("myAnnouncements", .myAnnouncements, opens: .myAnnouncements),
                ]
            ),
            chat,
            builder.row(
                "rolePermission", .rolePermission, icon: .privacyPolicy,
                needs: .any([.supervisorRoleList, .supervisorList]), opens: .rolePermission
            ),
            deleteAccount,
            logOut,
        ]
        return rows.compactMap { $0 }
    }

    func siteSupervisor() -> [MenuEntry] {
        let rows: [MenuEntry?] = [
            employees(),
            shifting(),
            builder.row("assignGuard", .schedulingListTitle, icon: .multiPerson, opens: .schedules),
            instruction(),
            leave(badge: summary?.pendingLeaveRequestsCount),
            attendanceGroup(forSiteSupervisor: true),
            missedSelfieActions(),
            penalties(),
            peerVerification(),
            assets,
            delivery,
            taskGroup(),
            visitor(),
            builder.row(
                "incidentReports", .incidentReports, icon: .note,
                badge: summary?.pendingSupervisedIncidentReportsCount,
                opens: PendingList.incidentReports.route(count: summary?.pendingSupervisedIncidentReportsCount)
            ),
            builder.group(
                "complaint", .complaints, icon: .info,
                badge: summary?.pendingComplaintsMenuCount,
                children: [
                    builder.row(
                        "siteSupervisor", .siteSupervisor,
                        opens: .complaintList(ComplaintListArguments(subject: .siteSupervisor, scope: .own))
                    ),
                    builder.row(
                        "employee", .employee, badge: summary?[.pendingEmployeeComplaints],
                        opens: .complaintList(
                            ComplaintListArguments(subject: .employee, scope: .assigned)
                                .onPending(when: summary?[.pendingEmployeeComplaints])
                        )
                    ),
                ]
            ),
            support,
            sos,
            sosAlertHistory(),
            employeeNotes(),
            profileUpdateRequests(),
            builder.row(
                "accountDeleteRequests", .accountDeleteRequest, icon: .deleteAccount,
                badge: summary?[.pendingAccountDeleteRequests],
                opens: .accountDeleteRequests(requester: nil)
            ),
            myNews,
            myAnnouncements,
            chat,
            payslips,
            deleteAccount,
            logOut,
        ]
        return rows.compactMap { $0 }
    }

    func securityGuard() -> [MenuEntry] {
        let rows: [MenuEntry?] = [
            builder.row("attendance", .attendance, icon: .calendar, opens: .attendance),
            peerVerification(),
            penalties(),
            leave(badge: summary?.pendingLeaveRequestsCount),
            builder.row("complaint", .complaints, icon: .info, opens: .complaints),
            support,
            builder.row(
                "incidentReports", .incidentReports, icon: .note,
                badge: summary?.pendingIncidentReportsMenuCount,
                opens: PendingList.incidentReports.route(count: summary?.pendingIncidentReportsMenuCount)
            ),
            delivery,
            assets,
            visitor(),
            sos,
            sosAlertHistory(),
            payslips,
            builder.row("mark", .notes, icon: .note, opens: .employeeNotes),
            myNews,
            myAnnouncements,
            chat,
            deleteAccount,
            logOut,
        ]
        return rows.compactMap { $0 }
    }

    // MARK: Rows shared by several menus

    func employees(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row("guard", .employee, icon: .multiPerson, needs: requirement, opens: .employees)
    }

    func shifting(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row("shifting", .shifting, icon: .shift, needs: requirement, opens: .shiftings)
    }

    func instruction(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row("instruction", .instruction, icon: .instruction, needs: requirement, opens: .instructions)
    }

    func leave(badge: Int?) -> MenuEntry? {
        builder.row("leave", .leave, icon: .leave, badge: badge, opens: PendingList.leaves.route(count: badge))
    }

    func penalties(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row(
            "penalties", .penalties, icon: .pay,
            badge: summary?.pendingPenaltiesMenuCount, needs: requirement, opens: .penalties
        )
    }

    func visitor(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row("visitor", .visitorLog, icon: .visitorLog, needs: requirement, opens: .visitorLog)
    }

    func missedSelfieActions(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row(
            "missedSelfieActions", .missedSelfieActions, icon: .camera,
            badge: summary?[.pendingMissedSelfieActions], needs: requirement,
            opens: PendingList.missedSelfieActions.route(count: summary?[.pendingMissedSelfieActions])
        )
    }

    func peerVerification(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row(
            "peerVerification", .peerVerification, icon: .camera,
            needs: requirement, opens: .peerVerifications
        )
    }

    func sosAlertHistory(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row(
            "sosAlertHistory", .sosAlertsTitle, icon: .notification,
            needs: requirement, opens: .sosAlertHistory
        )
    }

    func employeeNotes(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row("employeeNotes", .notes, icon: .note, needs: requirement, opens: .employeeNotes)
    }

    func profileUpdateRequests(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.row(
            "profileUpdateRequests", .profileUpdateRequests, icon: .profile,
            badge: summary?[.pendingProfileRequests], needs: requirement,
            opens: PendingList.profileUpdateRequests.route(count: summary?[.pendingProfileRequests])
        )
    }

    func attendanceGroup(
        needs requirement: PermissionRequirement = .none,
        forSiteSupervisor: Bool
    ) -> MenuEntry? {
        builder.group(
            "attendanceModule", .attendance, icon: .calendar,
            badge: summary?.pendingAttendanceMenuCount,
            needs: requirement,
            children: [
                // A site supervisor is also an employee with attendance of their own.
                forSiteSupervisor ? builder.row("myAttendance", .attendance, opens: .ownAttendance) : nil,
                builder.row(
                    "attendance",
                    forSiteSupervisor ? MenuTitle(.employee, .attendance) : MenuTitle(.attendance),
                    needs: .key(.attendanceList),
                    action: .open(.attendance)
                ),
                builder.row(
                    "attendanceApproval", .attendanceApproval,
                    badge: summary?.pendingApprovalsCount,
                    needs: .key(.attendanceApprovalList),
                    opens: PendingList.attendanceApproval.route(count: summary?.pendingApprovalsCount)
                ),
                builder.row(
                    "manualEntryList", .attendanceApprovalManualEntry,
                    badge: summary?.pendingManualEntriesCount,
                    needs: .key(.manualEntryList),
                    opens: Route.manualEntryList(pendingCount: summary?.pendingManualEntriesCount)
                ),
            ]
        )
    }

    func taskGroup(needs requirement: PermissionRequirement = .none) -> MenuEntry? {
        builder.group(
            "task", .task, icon: .task,
            badge: summary?.pendingTasksMenuCount,
            needs: requirement,
            children: [
                builder.row("taskList", .taskList, opens: .taskList),
                builder.row("taskPenalties", .taskPenalties, needs: .key(.penaltyList), opens: .taskPenalties),
            ]
        )
    }

    func deletionRequests(
        _ id: String,
        _ title: LKey,
        _ requester: AccountType,
        _ count: DashboardSummary.Field
    ) -> MenuEntry? {
        builder.row(id, title, badge: summary?[count], opens: .accountDeleteRequests(requester: requester))
    }

    var assets: MenuEntry? {
        builder.row("assets", .assets, icon: .task, opens: .assets)
    }

    var delivery: MenuEntry? {
        builder.row("delivery", .deliveryTitle, icon: .uploadDocument, opens: .deliveries)
    }

    var sos: MenuEntry? {
        builder.row("sos", .sos, icon: .sos, opens: .sos)
    }

    var payslips: MenuEntry? {
        builder.row("payslips", .payslips, icon: .pay, opens: .payslips)
    }

    /// "Support" under "Complaints" for guards and site supervisors: the screen of the
    /// settings menu's row, also found here where a person with a problem looks first.
    var support: MenuEntry? {
        builder.row(
            "support", .support, icon: .support,
            badge: summary?.pendingSupportTicketsMenuCount, opens: .supportTickets
        )
    }

    var myNews: MenuEntry? {
        builder.row("myNews", .myNews, icon: .notification, opens: .myNews)
    }

    var myAnnouncements: MenuEntry? {
        builder.row("myAnnouncements", .myAnnouncements, icon: .notification, opens: .myAnnouncements)
    }

    var chat: MenuEntry? {
        builder.row("chat", MenuTitle(.chat), icon: .chat, badge: unreadChats, action: .open(.chat))
    }

    var deleteAccount: MenuEntry? {
        builder.row(
            "deActiveAccount", MenuTitle(.deactiveAccount), icon: .deleteAccount,
            action: .askToDeleteAccount
        )
    }

    var logOut: MenuEntry? {
        builder.row("logOut", MenuTitle(.logout), icon: .logout, action: .askToSignOut)
    }
}
