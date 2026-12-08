import Foundation
import Observation
import MahamCore

/// Who may read and who may edit the company's legal pages.
public enum LegalAccess {
    /// A Company role needs `company_cms_page_view`; everyone else may read.
    public static func canRead(_ access: AccessControl) -> Bool {
        access.allows(.companyCmsPageView)
    }

    /// The server's rule for saving (`/cms/add-cms`): the company, and a Company role with
    /// `company_cms_update`. Flutter also offered the editor to site supervisors, whose
    /// save the server refuses.
    public static func canEdit(_ access: AccessControl) -> Bool {
        switch access.accountType {
        case .company, .companyRole:
            return access.allows(.companyCmsUpdate)
        default:
            return false
        }
    }
}

/// One legal page of the company, readable in each of the four languages. It opens in the
/// language of the app.
@MainActor
@Observable
public final class LegalDocumentModel {
    public let type: LegalDocumentType

    public private(set) var language: AppLanguage
    public private(set) var phase: LoadPhase = .idle
    /// The page of the selected language as HTML. Nil when it has not been written.
    public private(set) var html: String?
    /// A link of the page that was tapped and waits for the user's confirmation.
    public private(set) var pendingLink: URL?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let legal: any LegalRepository
    @ObservationIgnored private let changes: LegalDocumentChangeLog
    /// The editor's saves this page has shown.
    @ObservationIgnored private var seenRevision: Int
    /// Counts requests, so that only the answer for the latest language is shown.
    @ObservationIgnored private var request = 0

    public init(
        type: LegalDocumentType,
        language: AppLanguage,
        session: SessionStore,
        navigation: NavigationState,
        legal: any LegalRepository,
        changes: LegalDocumentChangeLog
    ) {
        self.type = type
        self.language = language
        self.session = session
        self.navigation = navigation
        self.legal = legal
        self.changes = changes
        self.seenRevision = changes.revision
    }

    public var languages: [AppLanguage] { AppLanguage.allCases }

    public var canView: Bool { LegalAccess.canRead(session.access) }

    public var canEdit: Bool { canView && LegalAccess.canEdit(session.access) }

    /// The whole page to hand to the web view, or nil when there is nothing to show.
    public var page: String? {
        html.map { LegalHTML.page(body: $0, language: language) }
    }

    /// Loads the page once, when the screen appears.
    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// Call whenever the screen appears: after a save in the editor the page loads again,
    /// so that it shows the new text.
    public func reappeared() async {
        guard changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await load()
    }

    /// Shows the page in another language. The same language again is not fetched twice.
    public func select(_ newLanguage: AppLanguage) async {
        guard newLanguage != language else { return }
        language = newLanguage
        await load()
    }

    public func load() async {
        guard canView else { return }
        request += 1
        let current = request
        phase = .loading
        html = nil
        do {
            let document = try await legal.document(type, languageCode: language.code)
            guard current == request else { return }
            html = LegalHTML.hasContent(document.description) ? document.description : nil
            phase = .loaded
        } catch {
            guard current == request else { return }
            // The repository throws `APIError` only; anything else has no text of its own.
            let failure = (error as? APIError) ?? .invalidRequest("The legal page could not be loaded.")
            phase = failure.isSilent ? .idle : .failed(failure.summary)
        }
    }

    public func openEditor() {
        guard canEdit else { return }
        navigation.push(.legalDocumentEditor(type))
    }

    // MARK: Links

    /// A link was tapped. Web, mail and phone links ask before they open; anything else
    /// is ignored.
    public func linkTapped(_ url: URL) {
        guard LegalHTML.isOpenable(url) else { return }
        pendingLink = url
    }

    /// The user answered, either way.
    public func dismissLink() {
        pendingLink = nil
    }
}

/// Prepares a legal page, which the company writes as rich text and the server stores as
/// HTML, for display.
public enum LegalHTML {
    /// Whether the stored HTML has anything to read: text, or a picture with an address.
    public static func hasContent(_ html: String?) -> Bool {
        guard let html, !html.isEmpty else { return false }
        if html.range(of: #"<img\b[^>]*\bsrc\s*=\s*["']?[^\s"'>]+"#, options: [.regularExpression, .caseInsensitive]) != nil {
            return true
        }
        let text = html
            .replacingOccurrences(of: "<[^>]*>", with: "", options: .regularExpression)
            .replacingOccurrences(of: "&nbsp;", with: " ", options: .caseInsensitive)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return !text.isEmpty
    }

    /// The length of a page's text as the server measures it before saving: the tags
    /// removed, `&nbsp;` read as a space, trimmed, in UTF-16 code units as JavaScript counts.
    public static func textLength(of html: String) -> Int {
        html
            .replacingOccurrences(of: "<[^>]*>", with: "", options: .regularExpression)
            .replacingOccurrences(of: "&nbsp;", with: " ", options: .caseInsensitive)
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .utf16.count
    }

    /// Only these leave the app, and only after the user agreed.
    public static func isOpenable(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased() else { return false }
        return ["https", "http", "mailto", "tel"].contains(scheme)
    }

    /// The stored fragment as a whole page: sized for a phone, in the reading direction of
    /// its language, in the system font at the user's text size, and in the colours of the
    /// light or dark appearance. Scripts and remote styles are shut out, because the text
    /// was written by someone else.
    public static func page(body: String, language: AppLanguage) -> String {
        """
        <!DOCTYPE html>
        <html lang="\(language.code)" dir="\(language.isRightToLeft ? "rtl" : "ltr")">
        <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'">
        <style>
        :root { color-scheme: light dark; }
        body { font: -apple-system-body; color: #161616; background: transparent; margin: 16px; overflow-wrap: break-word; }
        a { color: #3D3D3D; }
        img, table { max-width: 100%; height: auto; }
        @media (prefers-color-scheme: dark) {
          body { color: #FFFFFF; }
          a { color: #D3D3D3; }
        }
        </style>
        </head>
        <body>\(body)</body>
        </html>
        """
    }
}
