import Foundation
import MahamCore

/// A tile on Home that leads to a module.
public struct HomeShortcut: Sendable, Hashable, Identifiable {
    /// Where a tile leads: a screen pushed on Home, or another bottom bar destination.
    public enum Target: Sendable, Hashable {
        case route(Route)
        case destination(MainDestination)
    }

    public let id: String
    public let title: LKey
    public let icon: MenuIcon
    public let target: Target
    /// What a Company role needs to see the tile. Other account types see every tile of
    /// their Home.
    let requirement: PermissionRequirement

    init(_ id: String, _ title: LKey, _ icon: MenuIcon, _ route: Route, needs permission: PermissionKey? = nil) {
        self.init(id, title, icon, route, needing: permission.map(PermissionRequirement.key) ?? .none)
    }

    init(_ id: String, _ title: LKey, _ icon: MenuIcon, _ route: Route, needing requirement: PermissionRequirement) {
        self.id = id
        self.title = title
        self.icon = icon
        self.target = .route(route)
        self.requirement = requirement
    }

    init(_ id: String, _ title: LKey, _ icon: MenuIcon, destination: MainDestination) {
        self.id = id
        self.title = title
        self.icon = icon
        self.target = .destination(destination)
        self.requirement = .none
    }
}

/// The tiles of each account type's Home, in the Flutter app's order.
public enum HomeShortcuts {
    /// "Main Features" of a company and its staff. A staff member sees the modules their
    /// role may list. The Flutter tiles come first; "Payroll" and "News" follow, for those
    /// who run the payroll and write the news, so that neither is a search through the
    /// menu. Their menu rows stay.
    public static func company(for access: AccessControl) -> [HomeShortcut] {
        let all: [HomeShortcut] = [
            HomeShortcut("site", .site, .site, .sites, needs: .siteList),
            HomeShortcut("siteSupervisor", .siteSupervisorList, .multiPerson, .siteSupervisors, needs: .siteSupervisorList),
            HomeShortcut("employee", .employee, .profile, .employees, needs: .employeeList),
            HomeShortcut("shifting", .shifting, .shift, .shiftings, needs: .shiftingList),
            HomeShortcut("scheduling", .schedulingListTitle, .calendar, .schedules, needs: .schedulingList),
            HomeShortcut("task", .task, .task, .taskList, needs: .taskMainList),
            HomeShortcut("penalties", .penalties, .pay, .penalties, needs: .penaltyList),
            HomeShortcut("leave", .leave, .leave, .leaves, needs: .leaveList),
            HomeShortcut("delivery", .deliveryTitle, .uploadDocument, .deliveries, needs: .deliveryList),
            HomeShortcut(
                "deliveryTypes", .deliveryTypes, .uploadDocument, .deliveryTypes,
                needing: DeliveryTypeRules.list.requirement
            ),
            // The month dashboard of the payroll, which needs what releasing payslips needs.
            HomeShortcut("payroll", .payroll, .pay, .managePayslips(.employees), needing: PayrollRules.manage.requirement),
            HomeShortcut("news", .newsTitle, .notification, .manageNews, needs: .newsCreateList),
        ]
        return all.filter { (shortcut: HomeShortcut) -> Bool in
            access.allows(shortcut.requirement)
        }
    }

    /// "Main Features" of a site supervisor.
    public static let siteSupervisor: [HomeShortcut] = [
        HomeShortcut("task", .task, .task, .taskList),
        HomeShortcut("taskPenalties", .taskPenalties, .task, .taskPenalties),
        HomeShortcut("leave", .leave, .leave, .leaves),
        HomeShortcut("visitor", .visitorLog, .visitorLog, .visitorLog),
        HomeShortcut("delivery", .deliveryTitle, .uploadDocument, .deliveries),
        HomeShortcut("shifting", .shifting, .shift, .shiftings),
        HomeShortcut("scheduling", .schedulingListTitle, .calendar, .schedules),
    ]

    /// The nine buttons of a guard's Home, by how often a guard needs them. The tasks are
    /// the Tasks tab, so they have no button; "More" opens the profile menu, where every
    /// row stays.
    public static let `guard`: [HomeShortcut] = [
        HomeShortcut("leave", .leave, .leave, .leaves),
        HomeShortcut("payslips", .payslips, .pay, .payslips),
        HomeShortcut("news", .newsTitle, .notification, .myNews),
        HomeShortcut("visitorLog", .visitornlog, .visitorLog, .visitorLog),
        HomeShortcut("delivery", .deliveryTitle, .uploadDocument, .deliveries),
        HomeShortcut("incidentReports", .incidentReport, .note, .incidentReports),
        HomeShortcut("chat", .chat, .chat, .chat),
        HomeShortcut("assets", .assets, .task, .assets),
        HomeShortcut("more", .moreActions, .more, .profileMenu),
    ]

    /// A tile's label on one line: some catalog texts carry a line break, written as a
    /// real one or as the two characters `\n`, that was meant for the Flutter layout.
    public static func singleLine(_ text: String) -> String {
        text.replacingOccurrences(of: "\\n", with: " ")
            .split(whereSeparator: { $0.isWhitespace || $0.isNewline })
            .joined(separator: " ")
    }
}
