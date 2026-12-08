import Foundation
import MahamCore

/// The picture of a menu row, named for what it shows. The names are the Flutter app's
/// icons; the app target gives each one a system symbol.
public enum MenuIcon: String, Sendable, Hashable, CaseIterable {
    case home
    case calendar
    case leave
    case visitorLog
    case sos
    case notification
    case instruction
    case pay
    case note
    case shift
    case logout
    case multiPerson
    case site
    case task
    case privacyPolicy
    case deleteAccount
    case profile
    case info
    case camera
    case uploadDocument
    case chat
    case language
    case security
    case theme
    case support
    case legal
    case setting
    case email
    /// "More": the rest of the menu.
    case more
}

/// The text of a menu row: one catalog string, or several joined by a space where the
/// Flutter app builds a title from two of them ("Employee" + "Attendance").
public struct MenuTitle: Sendable, Hashable {
    public let words: [LKey]

    public init(_ words: LKey...) {
        self.words = words
    }
}

/// What tapping a menu row does.
public enum MenuAction: Sendable, Hashable {
    case open(Route)
    /// The company's "Dashboard" row: back to Home.
    case returnToDashboard
    /// Opens the dialog that asks for the account to be deleted.
    case askToDeleteAccount
    /// Opens the sign-out confirmation.
    case askToSignOut
}

/// One row of the profile menu or the settings menu.
public struct MenuEntry: Sendable, Hashable, Identifiable {
    public enum Content: Sendable, Hashable {
        case action(MenuAction)
        /// A row that opens in place to show its children.
        case group([MenuEntry])
        /// The two-factor switch of Settings. It shows the server's value and never
        /// changes by itself: tapping it starts turning two-factor on or off.
        case twoFactorSwitch(isOn: Bool)
        /// "Change Theme": opens in place to show the appearance choices.
        case themeOptions
    }

    /// Stable within its menu: the Flutter menu item's name, with the parent's name in
    /// front for a child.
    public let id: String
    public let title: MenuTitle
    public let icon: MenuIcon?
    /// How many items wait behind the row. Nil and zero show no badge.
    public let badge: Int?
    public let content: Content

    public init(id: String, title: MenuTitle, icon: MenuIcon? = nil, badge: Int? = nil, content: Content) {
        self.id = id
        self.title = title
        self.icon = icon
        self.badge = badge
        self.content = content
    }

    public var children: [MenuEntry] {
        if case .group(let children) = content { return children }
        return []
    }

    public var action: MenuAction? {
        if case .action(let action) = content { return action }
        return nil
    }

    public var route: Route? {
        if case .action(.open(let route)) = content { return route }
        return nil
    }
}

/// Builds the rows of one menu for one user: a row is left out when the user's role does
/// not include what it needs. Only a Company role is ever limited that way.
struct MenuBuilder {
    let access: AccessControl

    func row(
        _ id: String,
        _ title: LKey,
        icon: MenuIcon? = nil,
        badge: Int? = nil,
        needs requirement: PermissionRequirement = .none,
        opens route: Route
    ) -> MenuEntry? {
        row(id, MenuTitle(title), icon: icon, badge: badge, needs: requirement, action: .open(route))
    }

    func row(
        _ id: String,
        _ title: MenuTitle,
        icon: MenuIcon? = nil,
        badge: Int? = nil,
        needs requirement: PermissionRequirement = .none,
        action: MenuAction
    ) -> MenuEntry? {
        guard access.allows(requirement) else { return nil }
        return MenuEntry(id: id, title: title, icon: icon, badge: badge, content: .action(action))
    }

    /// A group with the children the user may see. The children's ids are prefixed with
    /// the group's.
    func group(
        _ id: String,
        _ title: LKey,
        icon: MenuIcon,
        badge: Int? = nil,
        needs requirement: PermissionRequirement = .none,
        children: [MenuEntry?]
    ) -> MenuEntry? {
        guard access.allows(requirement) else { return nil }
        let visible = children.compactMap { $0 }.map { (child: MenuEntry) in
            MenuEntry(
                id: "\(id).\(child.id)",
                title: child.title,
                icon: child.icon,
                badge: child.badge,
                content: child.content
            )
        }
        return MenuEntry(id: id, title: MenuTitle(title), icon: icon, badge: badge, content: .group(visible))
    }
}
