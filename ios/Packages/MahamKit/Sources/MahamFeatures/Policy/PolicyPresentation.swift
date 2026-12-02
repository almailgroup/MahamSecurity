import Foundation
import Observation
import MahamCore

public extension PolicyAudience {
    var title: LKey {
        switch self {
        case .company: return .company
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .employee
        }
    }

    /// The order of the "Visible To" choices.
    static let formOrder: [PolicyAudience] = [.company, .siteManagement, .siteSupervisor, .employee]
}

/// Who may do what with the company's policies. Only a Company role is checked against its
/// permission keys; the owner may do everything.
public enum PolicyAccess {
    public static let listKeys: [PermissionKey] = [.policyCreateList, .policyList, .policyListAlt]

    /// The company's own policies are for the owner and its staff.
    public static func canManage(_ access: AccessControl) -> Bool {
        access.allows(AccessRule.company(.any(listKeys)))
    }

    public static func canAdd(_ access: AccessControl) -> Bool {
        canManage(access) && access.allows(.addPolicy)
    }

    public static func canEdit(_ access: AccessControl) -> Bool {
        canManage(access) && access.allows(.editPolicy)
    }

    public static func canDelete(_ access: AccessControl) -> Bool {
        canManage(access) && access.allows(.deletePolicy)
    }

    public static func canChangeStatus(_ access: AccessControl) -> Bool {
        canManage(access) && access.allowsAny(of: [.policyStatus, .policyStatusAlt])
    }
}

/// Tells the company's policy list that a policy was saved on the form above it, so that
/// the list loads again when the user comes back.
@MainActor
@Observable
public final class PolicyChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What one policy's card shows, in the language of the app.
public struct PolicyCard: Sendable, Hashable {
    public let title: String
    /// The name of the template it was made from; nil when there is none.
    public let templateTitle: String?
    public let isActive: Bool
    /// Nil when the description is empty.
    public let text: RichTextDocument?
    /// Nil for a `targetType` the app does not know; the card shows a dash.
    public let audience: PolicyAudience?
    /// `01 Dec 2026, 09:30 AM` in the company's time zone; a dash when unknown.
    public let createdText: String
    public let roleNames: [String]

    public init(policy: Policy, language: AppLanguage, clock: CompanyClock) {
        title = policy.title.text(for: language.code)
        let template = policy.template?.title.text(for: language.code) ?? ""
        templateTitle = template.isEmpty ? nil : template
        isActive = policy.isActive
        let document = RichTextDocument(html: policy.details.text(for: language.code))
        text = document.hasText ? document : nil
        audience = policy.audience
        createdText = Self.createdText(policy.createdAt, clock: clock)
        roleNames = policy.roleCodes.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    }

    static func createdText(_ date: Date?, clock: CompanyClock) -> String {
        date.map { clock.text($0, pattern: "dd MMM yyyy, hh:mm a") } ?? "-"
    }
}

/// A policy in full, in the bottom sheet a card opens: its facts, and its title and text
/// in each of the four languages.
public struct PolicyDetails: Sendable, Hashable, Identifiable {
    public struct Content: Sendable, Hashable {
        /// A dash when the language has no title.
        public let title: String
        /// Nil when the language has no text.
        public let text: RichTextDocument?
    }

    public struct Attachment: Sendable, Hashable, Identifiable {
        public let id: Int
        public let name: String
        /// Nil when the address cannot be read.
        public let url: URL?
    }

    /// The language tabs of the sheet, in the Flutter app's order.
    public static let languages: [AppLanguage] = [.english, .hindi, .arabic, .urdu]

    public let id: String
    public let audience: PolicyAudience?
    public let createdText: String
    public let templateTitle: String?
    public let isActive: Bool
    public let roleNames: [String]
    public let attachments: [Attachment]
    private let contents: [AppLanguage: Content]

    public init(policy: Policy, appLanguage: AppLanguage, clock: CompanyClock, configuration: AppConfiguration?) {
        id = policy.id ?? UUID().uuidString
        audience = policy.audience
        createdText = PolicyCard.createdText(policy.createdAt, clock: clock)
        let template = policy.template?.title.text(for: appLanguage.code) ?? ""
        templateTitle = template.isEmpty ? nil : template
        isActive = policy.isActive
        roleNames = policy.roleCodes.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        attachments = policy.documents.enumerated().map { index, document in
            Attachment(id: index, name: document.displayName, url: Self.url(of: document, configuration: configuration))
        }
        var contents: [AppLanguage: Content] = [:]
        for language in Self.languages {
            let title = policy.title.text(for: language.code)
            let document = RichTextDocument(html: policy.details.text(for: language.code))
            contents[language] = Content(title: title.isEmpty ? "-" : title, text: document.hasText ? document : nil)
        }
        self.contents = contents
    }

    public func content(in language: AppLanguage) -> Content {
        contents[language] ?? Content(title: "-", text: nil)
    }

    /// A complete address as it is; a path inside the media bucket made complete.
    static func url(of document: PolicyDocument, configuration: AppConfiguration?) -> URL? {
        guard let reference = document.fileURL?.trimmingCharacters(in: .whitespacesAndNewlines), !reference.isEmpty else {
            return nil
        }
        if reference.lowercased().hasPrefix("http") { return URL(string: reference) }
        return configuration?.mediaURL(forPath: reference)
    }
}

public extension AppLanguage {
    /// The two letters on a language tab: `EN`, `AR`, `HI`, `UR`.
    var tabLabel: String { code.uppercased() }
}

/// What the search field of the policy lists does with the typed text.
enum PolicySearch {
    /// The company's list trims and lower-cases; the user's own list only trims, as in the
    /// Flutter blocs.
    static func normalize(_ text: String, lowercased: Bool) -> String {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return lowercased ? trimmed.lowercased() : trimmed
    }
}
