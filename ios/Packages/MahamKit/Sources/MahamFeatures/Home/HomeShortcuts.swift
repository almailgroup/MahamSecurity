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
    let permission: PermissionKey?

    init(_ id: String, _ title: LKey, _ icon: MenuIcon, _ route: Route, needs permission: PermissionKey? = nil) {
        self.id = id
        self.title = title
        self.icon = icon
        self.target = .route(route)
        self.permission = permission
    }

    init(_ id: String, _ title: LKey, _ icon: MenuIcon, destination: MainDestination) {
        self.id = id
        self.title = title
        self.icon = icon
        self.target = .destination(destination)
        self.permission = nil
    }
}

/// The tiles of each account type's Home, in the Flutter app's order.
public enum HomeShortcuts {
    /// "Main Features" of a company and its staff. A staff member sees the modules their
    /// role may list.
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
            HomeShortcut("deliveryTypes", .deliveryTypes, .uploadDocument, .deliveryTypes, needs: .deliveryTypeList),
        ]
        return all.filter { shortcut in
            guard let permission = shortcut.permission else { return true }
            return access.allows(permission)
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

    /// The six buttons of a guard's Home, three to a row.
    public static let `guard`: [HomeShortcut] = [
        HomeShortcut("tasks", .tasksAndnlogs, .task, destination: .tasks),
        HomeShortcut("incidentReports", .incidentReport, .note, .incidentReports),
        HomeShortcut("visitorLog", .visitornlog, .profile, .visitorLog),
        HomeShortcut("chat", .chat, .chat, .chat),
        HomeShortcut("assets", .assets, .task, .assets),
        HomeShortcut("delivery", .deliveryTitle, .uploadDocument, .deliveries),
    ]

    /// A tile's label on one line: some catalog texts carry a line break, written as a
    /// real one or as the two characters `\n`, that was meant for the Flutter layout.
    public static func singleLine(_ text: String) -> String {
        text.replacingOccurrences(of: "\\n", with: " ")
            .split(whereSeparator: { $0.isWhitespace || $0.isNewline })
            .joined(separator: " ")
    }
}
