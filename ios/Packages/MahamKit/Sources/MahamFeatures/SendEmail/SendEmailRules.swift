import Foundation
import Observation
import MahamCore

/// Who may read and send the company's emails from Settings. The keys are the Flutter
/// app's (`send_email_list_view.dart`) and the server's (`sendEmailRoutes.ts`).
public enum SendEmailRules {
    public static let emailList = AccessRule.company(.key(.companySendEmailList))
    /// The server asks only for the add key; the Flutter list also asks for the list key,
    /// which the list screen needs anyway.
    public static let emailAdd = AccessRule.company(.key(.companySendEmailAdd))

    /// The date under each email, in the company's zone.
    public static let sentAtPattern = "dd MMM yyyy, hh:mm a"

    /// Where the files of an email are stored (Flutter `folderType`).
    public static let uploadFolder = "send-email"
}

/// The filters of the sent email list: the audience and a range of days.
public struct SentEmailFilters: Sendable, Hashable {
    public var target: BroadcastTarget?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(target: BroadcastTarget? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.target = target
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool { target != nil || fromDate != nil || toDate != nil }
}

/// The sent email filter sheet while the user is still choosing (Flutter
/// `showSendEmailFilterSheet`). Nothing reaches the list until "Apply".
public struct SentEmailFilterDraft: Sendable {
    /// "Visible To": all audiences first, then each one in the form's order.
    public nonisolated static let targets: [BroadcastTarget?] = [nil] + SendEmailFormModel.targets.map { Optional($0) }

    public var target: BroadcastTarget?
    public var dates: DateRangeDraft

    /// The days offered run from five years back to today, as the Flutter date fields do.
    public init(applied: SentEmailFilters, canClear: Bool, clock: CompanyClock) {
        target = applied.target
        let now = clock.now()
        let earliest = clock.calendar.date(byAdding: .year, value: -5, to: now) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
            canClear: canClear,
            clock: clock
        )
    }

    /// What "Apply" hands to the list.
    public var selection: SentEmailFilters {
        SentEmailFilters(target: target, fromDate: dates.fromDay, toDate: dates.toDay)
    }

    /// The name of a "Visible To" choice; nil is "All".
    public nonisolated static func title(of target: BroadcastTarget?) -> LKey {
        target?.title ?? .all
    }
}

/// One sent email as its card shows it.
public struct SentEmailCard: Sendable, Hashable, Identifiable {
    public let id: String
    /// Its place in the list, `#1`.
    public let number: String
    /// In the app's language, else a dash.
    public let subject: String
    public let targetTitle: LKey
    /// The words of the text in the app's language, else a dash.
    public let preview: String
    /// How many files went with it; zero hides the line.
    public let attachmentCount: Int
    public let sentAt: String
}

/// What "View Email" shows.
public struct SentEmailDetails: Sendable, Hashable {
    /// The tabs of the dialog, in the Flutter app's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]

    public let email: SentEmail
    public let targetTitle: LKey
    /// The heading of the chosen groups: "Roles" for the company's staff, else the
    /// audience.
    public let groupTitle: LKey
    /// The chosen roles or people, or nil when none is named.
    public let groupNames: String?
    public let recipientCount: Int
    /// The people reached, by name; empty hides the box.
    public let recipientNames: String
    public let sentAt: String
    /// The files that went with it, with a stored path.
    public let attachments: [TaskAttachment]

    public func subject(in language: AppLanguage) -> String {
        let text = email.subject(languageCode: language.code)
        return text.isEmpty ? BroadcastText.dash : text
    }

    /// The text of a language, or nil when it has none, which shows a dash.
    public func description(in language: AppLanguage) -> RichTextDocument? {
        let html = email.description(languageCode: language.code)
        guard !html.isEmpty else { return nil }
        let document = RichTextDocument(html: html)
        return document.hasText ? document : nil
    }
}

/// Counts sends, so that the list loads again when the form closes after one.
@MainActor
@Observable
public final class SendEmailChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
