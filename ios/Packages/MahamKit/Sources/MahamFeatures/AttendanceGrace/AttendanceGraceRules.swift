import Foundation
import MahamCore

/// Who may open "Attendance Grace Settings" and who may change it, as the server's routes
/// require: the owner always, a Company role with the view key to read and with the view
/// and update keys to change anything.
public enum AttendanceGraceRules {
    public static let view = AccessRule.company(.key(.graceSettingView))
    public static let update = AccessRule.company(.all([.graceSettingView, .graceSettingUpdate]))

    /// The minutes a rule may hold, as the Flutter field and the server check them.
    public static var minutesRange: ClosedRange<Int> { 0...240 }

    /// The Flutter app's page size.
    static var pageSize: Int { PagedList<GraceOption>.defaultPageSize }

    /// A picker reads at most this many pages of choices, as the Flutter picker does.
    static var pickerPageLimit: Int { 30 }

    /// The minutes typed in a field, or nil when the text is not a whole number from 0 to
    /// 240.
    public static func minutes(in text: String) -> Int? {
        guard let value = Int(text.trimmingCharacters(in: .whitespacesAndNewlines)), minutesRange.contains(value) else {
            return nil
        }
        return value
    }

    /// The message under a minutes field.
    public static func minutesError(for text: String) -> DisplayText? {
        minutes(in: text) == nil ? .key(.graceMinutesRange) : nil
    }

    /// The text trimmed, or nil when nothing is left.
    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    /// The second line of a person: `#badge · email`, or nil when they have neither.
    static func personSubtitle(number: String?, email: String?) -> String? {
        var parts: [String] = []
        if let number = filled(number) { parts.append("#" + number) }
        if let email = filled(email) { parts.append(email) }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    /// A site by its name, else its email, else its id.
    static func siteName(_ site: Site) -> String {
        filled(site.name) ?? site.email ?? site.id
    }

    /// An employee by their name, else their email.
    static func employeeName(_ employee: Employee) -> String {
        filled(employee.name) ?? filled(employee.email) ?? ""
    }

    /// A site supervisor by their name, else their email, else their id.
    static func supervisorName(_ supervisor: SiteSupervisor) -> String {
        filled(supervisor.name) ?? filled(supervisor.email) ?? supervisor.id
    }
}

/// The parts of the screen, in the Flutter tab order.
public enum GraceSection: String, Sendable, Hashable, CaseIterable, Identifiable {
    case company
    case sites
    case groups
    /// The single employees or site supervisors.
    case people
    case preview

    public var id: String { rawValue }

    public func title(for workforce: GraceWorkforce) -> LKey {
        switch self {
        case .company: return .graceTabCompany
        case .sites: return .graceTabSites
        case .groups: return .graceTabGroups
        case .people: return workforce == .siteSupervisors ? .siteSupervisors : .employees
        case .preview: return .graceTabPreview
        }
    }
}

extension GraceWorkforce: Identifiable {
    public var id: Int { rawValue }

    public var title: LKey {
        switch self {
        case .employees: return .employees
        case .siteSupervisors: return .siteSupervisors
        }
    }
}

/// A site, group or person to choose in a picker.
public struct GraceOption: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let subtitle: String?

    public init(id: String, name: String, subtitle: String? = nil) {
        self.id = id
        self.name = name
        self.subtitle = subtitle
    }

    /// The name with the subtitle on a second line, as the Flutter picker lists a choice.
    public var label: String {
        guard let subtitle = AttendanceGraceRules.filled(subtitle) else { return name }
        return name + "\n" + subtitle
    }
}

/// One page of choices, and whether there are more.
struct GraceOptionPage: Sendable {
    let items: [GraceOption]
    let hasMore: Bool
}

/// A site with its own rule, if it has one.
public struct SiteGraceRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String?
    public let grace: GraceConfig?

    public init(id: String, name: String, email: String? = nil, grace: GraceConfig? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.grace = grace
    }
}

/// An employee or a site supervisor with their own rule, if they have one.
public struct PersonGraceRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String?
    /// The badge or supervisor number.
    public let number: String?
    public let grace: GraceConfig?

    public init(id: String, name: String, email: String? = nil, number: String? = nil, grace: GraceConfig? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.number = number
        self.grace = grace
    }
}

/// What the minutes form is opened for: the company default, a new override whose target
/// is chosen on the form, or the rule of a given site, group or person.
public struct GraceMinutesRequest: Sendable, Hashable, Identifiable {
    public let id: UUID
    public let scope: GraceScope
    /// The site, group or person the rule is for; nil when it is chosen on the form.
    public let target: GraceOption?
    /// The rule being changed; nil when a new one is created.
    public let configID: String?
    public let lateMinutes: Int
    public let earlyMinutes: Int

    public init(
        scope: GraceScope,
        target: GraceOption? = nil,
        configID: String? = nil,
        lateMinutes: Int,
        earlyMinutes: Int
    ) {
        self.id = UUID()
        self.scope = scope
        self.target = target
        self.configID = AttendanceGraceRules.filled(configID)
        self.lateMinutes = lateMinutes
        self.earlyMinutes = earlyMinutes
    }
}

/// The main action of a part of the screen, at its bottom.
public enum GraceMainAction: Sendable, Hashable {
    case setDefault
    case editDefault
    case addSiteOverride
    case createGroup
    case addPersonOverride

    public func title(for workforce: GraceWorkforce) -> LKey {
        let supervisors = workforce == .siteSupervisors
        switch self {
        case .setDefault: return .graceSetDefault
        case .editDefault: return .graceEditDefault
        case .addSiteOverride: return .graceAddSiteOverride
        case .createGroup: return supervisors ? .graceCreateGroupSiteSupervisor : .graceCreateGroup
        case .addPersonOverride: return supervisors ? .graceAddGuardOverrideSiteSupervisor : .graceAddGuardOverride
        }
    }
}

/// An action on a card.
public enum GraceCardAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    /// A rule for a site or person that has none.
    case override
    /// Change the site's or person's rule.
    case edit
    /// Delete the site's or person's rule.
    case remove
    case members
    case setGroupGrace
    case editGroupGrace
    /// Delete the group's rule.
    case resetGroupGrace
    case editGroup
    case deleteGroup

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .override: return .graceOverride
        case .edit, .editGroup: return .edit
        case .remove: return .graceRemove
        case .members: return .graceMembers
        case .setGroupGrace: return .graceSetGrace
        case .editGroupGrace: return .graceEditGrace
        case .resetGroupGrace: return .reset
        case .deleteGroup: return .delete
        }
    }

    /// Drawn in the error colour, apart from the others, and asked about first.
    public var isDestructive: Bool {
        switch self {
        case .remove, .resetGroupGrace, .deleteGroup: return true
        case .override, .edit, .members, .setGroupGrace, .editGroupGrace, .editGroup: return false
        }
    }
}

/// The label of a card: whether it has its own rule.
public struct GraceBadge: Sendable, Hashable {
    public let text: DisplayText
    /// The card's own rule, drawn in the brand colour.
    public let isHighlighted: Bool
}

/// What a site's or person's card shows.
public struct GraceCard: Sendable, Hashable {
    public let title: String
    /// The badge number and the email, each on its own line.
    public let details: [String]
    public let badge: GraceBadge
    /// The late and the early minutes.
    public let lines: [ComposedText]
    public let actions: [GraceCardAction]
}

/// What a group's card shows.
public struct GraceGroupCard: Sendable, Hashable {
    public let title: String
    public let description: String?
    public let members: ComposedText
    /// The group's own minutes; nil when it inherits.
    public let badge: GraceBadge?
    /// Shown instead of the badge when the group has no rule.
    public let inheritsNote: LKey?
    public let actions: [GraceCardAction]
}

/// The heading of a list part of the screen.
public struct GraceListHeader: Sendable, Hashable {
    public let title: LKey
    public let description: LKey
    public let searchPrompt: LKey
}

/// What an empty list says. It offers no button of its own: the screen's bottom button
/// ("Create group", "Add override") is the one way to add, in one fixed place.
public struct GraceEmptyState: Sendable, Hashable {
    public let title: LKey
    public let message: LKey?

    public init(title: LKey, message: LKey? = nil) {
        self.title = title
        self.message = message
    }
}

/// What the company part of the screen shows.
public struct GraceCompanySummary: Sendable, Hashable {
    public let title: LKey
    public let description: LKey
    /// No company rule is saved; the minutes are the system's fallback.
    public let showsFallbackNote: Bool
    public let lateMinutes: Int
    public let earlyMinutes: Int
}

/// The question asked before a rule or a group is deleted.
public struct GraceQuestion: Sendable, Hashable {
    public let title: DisplayText
    public let message: DisplayText
    public let confirmTitle: LKey
}

/// One line of the policy preview.
public struct GracePreviewLine: Sendable, Hashable, Identifiable {
    public let label: LKey
    public let value: ComposedText

    public var id: String { label.rawValue }
}

/// The rule a person gets, as the preview shows it.
public struct GracePreviewCard: Sendable, Hashable {
    public let badge: GraceBadge
    public let lines: [GracePreviewLine]
    /// Three sentences: where the rule comes from, which site was used, and the group.
    public let explanation: [ComposedText]
}

/// The message after a change.
enum GraceFeedback: Sendable, Hashable {
    case created
    case updated
    case removed
    case groupCreated
    case groupUpdated
    case groupDeleted
    case membersSaved(Int)

    var text: DisplayText {
        switch self {
        case .created: return .key(.graceGraceCreated)
        case .updated: return .key(.graceGraceUpdated)
        case .removed: return .key(.graceOverrideRemoved)
        case .groupCreated: return .key(.graceGroupCreated)
        case .groupUpdated: return .key(.graceGroupUpdated)
        case .groupDeleted: return .key(.graceGroupDeleted)
        case .membersSaved(let count): return .key(.graceMembersSaved, [String(count)])
        }
    }
}
