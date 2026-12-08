import Foundation
import Observation
import MahamCore

/// The reader of the items addressed to the user: one screen with a tab for news and one
/// for announcements. "My News" and "My Announcements" each open it on their own tab.
public enum BulletinReader {
    public static let tabs: [BulletinKind] = [.news, .announcement]

    /// The tab a route opens the reader on; nil for a route that is not the reader.
    public static func tab(for route: Route) -> BulletinKind? {
        switch route {
        case .myNews: return .news
        case .myAnnouncements: return .announcement
        default: return nil
        }
    }
}

/// The texts that differ between news and announcements.
public extension BulletinKind {
    /// The reader's tab: "News" or "Announcements".
    var tabTitle: LKey {
        switch self {
        case .news: return .newsTitle
        case .announcement: return .announcementsTab
        }
    }

    /// The company's list ("Create News", "Create Announcement").
    var manageTitle: LKey {
        switch self {
        case .news: return .createNews
        case .announcement: return .createAnnouncement
        }
    }

    /// The user's own list ("My News", "My Announcements").
    var ownTitle: LKey {
        switch self {
        case .news: return .myNews
        case .announcement: return .myAnnouncements
        }
    }

    var emptyTitle: LKey {
        switch self {
        case .news: return .noNewsFound
        case .announcement: return .noAnnouncementsFound
        }
    }

    /// The filter sheet's subtitle names the list it filters.
    var filterSubtitle: LKey {
        switch self {
        case .news: return .newsTitle
        case .announcement: return .announcement
        }
    }

    /// The title of the sheet that shows one item in full.
    var detailsTitle: LKey {
        switch self {
        case .news: return .viewNews
        case .announcement: return .viewAnnouncement
        }
    }

    func formTitle(isEditing: Bool) -> LKey {
        switch self {
        case .news: return isEditing ? .updateNews : .addNews
        case .announcement: return isEditing ? .updateAnnouncement : .addAnnouncement
        }
    }

    func savedMessage(isEditing: Bool) -> LKey {
        switch self {
        case .news: return isEditing ? .newsUpdatedSuccessfully : .newsAdded
        case .announcement: return isEditing ? .announcementUpdatedSuccessfully : .announcementAdded
        }
    }

    var deletedMessage: LKey {
        switch self {
        case .news: return .newsDeletedSuccessfully
        case .announcement: return .announcementDeletedSuccessfully
        }
    }

    /// The question before an item is switched on or off.
    func statusQuestion(isActive: Bool) -> LKey {
        switch self {
        case .news: return isActive ? .newsInactiveConfirmDesc : .newsActiveConfirmDesc
        case .announcement: return isActive ? .announcementInactiveConfirmDesc : .announcementActiveConfirmDesc
        }
    }
}

/// Who may do what with the company's news and announcements. Only a Company role is
/// checked against its permission keys; the owner may do everything.
public enum BulletinAccess {
    public static func listKey(_ kind: BulletinKind) -> PermissionKey {
        kind == .news ? .newsCreateList : .announcementCreateList
    }

    /// The company's own items are for the owner and its staff.
    public static func canManage(_ kind: BulletinKind, _ access: AccessControl) -> Bool {
        access.allows(AccessRule.company(.key(listKey(kind))))
    }

    public static func canAdd(_ kind: BulletinKind, _ access: AccessControl) -> Bool {
        canManage(kind, access) && access.allows(kind == .news ? .addNews : .addAnnouncement)
    }

    public static func canEdit(_ kind: BulletinKind, _ access: AccessControl) -> Bool {
        canManage(kind, access) && access.allows(kind == .news ? .editNews : .editAnnouncement)
    }

    public static func canDelete(_ kind: BulletinKind, _ access: AccessControl) -> Bool {
        canManage(kind, access) && access.allows(kind == .news ? .deleteNews : .deleteAnnouncement)
    }

    public static func canChangeStatus(_ kind: BulletinKind, _ access: AccessControl) -> Bool {
        canManage(kind, access) && access.allows(kind == .news ? .newsStatus : .announcementStatus)
    }
}

/// Tells a company's list that an item was saved on the form above it, so that the list
/// loads again when the user comes back.
@MainActor
@Observable
public final class BulletinChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// One item in a list.
public struct BulletinEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var bulletin: Bulletin

    public init(id: String, bulletin: Bulletin) {
        self.id = id
        self.bulletin = bulletin
    }
}

/// The filters of the company's list.
public struct BulletinFilters: Sendable, Hashable {
    /// Nil for every audience.
    public var audience: PolicyAudience?
    /// `Bulletin.activeStatus` or `Bulletin.inactiveStatus`; nil for both.
    public var status: Int?

    public init(audience: PolicyAudience? = nil, status: Int? = nil) {
        self.audience = audience
        self.status = status
    }

    public var isApplied: Bool { audience != nil || status != nil }

    /// The status choices of the filter sheet, after "All".
    public static let statuses: [Int] = [Bulletin.activeStatus, Bulletin.inactiveStatus]

    public static func title(ofStatus status: Int) -> LKey {
        status == Bulletin.activeStatus ? .active : .inActive
    }
}

/// What one item's card shows, in the language of the app.
public struct BulletinCard: Sendable, Hashable {
    /// A dash when the language has no title.
    public let title: String
    public let isActive: Bool
    /// Nil when the description is empty.
    public let text: RichTextDocument?
    /// Nil for a `targetType` the app does not know; the card shows a dash.
    public let audience: PolicyAudience?
    /// `01 Dec 2026, 09:30 AM` in the company's time zone; a dash when unknown.
    public let createdText: String
    public let roleNames: [String]
    /// Nil when the server names no author.
    public let authorName: String?
    public let documentCount: Int

    public init(bulletin: Bulletin, language: AppLanguage, clock: CompanyClock) {
        let shown = bulletin.title.text(for: language.code)
        title = shown.isEmpty ? "-" : shown
        isActive = bulletin.isActive
        let document = RichTextDocument(html: bulletin.details.text(for: language.code))
        text = document.hasText ? document : nil
        audience = bulletin.audience
        createdText = PolicyCard.createdText(bulletin.createdAt, clock: clock)
        roleNames = bulletin.roleCodes.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        authorName = Self.filled(bulletin.createdBy?.name)
        documentCount = bulletin.documents.count
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

/// An item in full, in the sheet a card opens: its facts, its title and text in each of the
/// four languages, and its files.
public struct BulletinDetails: Sendable, Hashable, Identifiable {
    /// The language tabs of the sheet, in the Flutter app's order.
    public static let languages: [AppLanguage] = [.english, .hindi, .arabic, .urdu]

    public let id: String
    public let kind: BulletinKind
    public let audience: PolicyAudience?
    public let createdText: String
    public let isActive: Bool
    public let authorName: String?
    public let roleNames: [String]
    public let attachments: [TaskAttachment]
    private let contents: [AppLanguage: PolicyDetails.Content]

    public init(kind: BulletinKind, bulletin: Bulletin, clock: CompanyClock, configuration: AppConfiguration?) {
        id = bulletin.id ?? UUID().uuidString
        self.kind = kind
        audience = bulletin.audience
        createdText = PolicyCard.createdText(bulletin.createdAt, clock: clock)
        isActive = bulletin.isActive
        authorName = BulletinCard.filled(bulletin.createdBy?.name)
        roleNames = bulletin.roleCodes.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        attachments = bulletin.documents.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration)
        }
        var contents: [AppLanguage: PolicyDetails.Content] = [:]
        for language in Self.languages {
            let title = bulletin.title.text(for: language.code)
            let document = RichTextDocument(html: bulletin.details.text(for: language.code))
            contents[language] = PolicyDetails.Content(title: title.isEmpty ? "-" : title, text: document.hasText ? document : nil)
        }
        self.contents = contents
    }

    public func content(in language: AppLanguage) -> PolicyDetails.Content {
        contents[language] ?? PolicyDetails.Content(title: "-", text: nil)
    }
}

/// Sends picked files to storage in the folder of news or announcements.
enum BulletinUploads {
    static func upload(_ files: [PickedFile], kind: BulletinKind, with uploads: any UploadRepository) async throws -> [BulletinFile] {
        var stored: [BulletinFile] = []
        for file in files {
            let saved = try await uploads.upload(
                file.data,
                fileName: file.fileName,
                contentType: file.contentType,
                folder: kind.uploadFolder
            )
            stored.append(BulletinFile(
                fileURL: saved.key,
                name: file.fileName,
                fileType: file.contentType,
                fileSize: file.data.count,
                thumbnail: saved.thumbnailKey
            ))
        }
        return stored
    }
}
