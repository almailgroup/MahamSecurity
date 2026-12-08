import Foundation
import Observation
import MahamCore

/// Tells a legal page that it was saved in the editor above it, so that the page loads
/// again when the user comes back to it.
@MainActor
@Observable
public final class LegalDocumentChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// Why one language of a legal page cannot be saved.
public enum LegalTextFailure: Sendable, Hashable {
    /// Nothing to read: no text and no picture.
    case required
    /// More text than the server keeps.
    case tooLong
}

/// The editor of one legal page (Flutter `AddLegalDataView`): the page's rich text in each of
/// the four languages, behind language tabs, saved together.
///
/// The Flutter editor sends one language at a time, which the server no longer accepts: it
/// takes the four languages in one request, each with something to read and at most 5,000
/// characters of text, as the web panel sends them. The editor follows the server.
@MainActor
@Observable
public final class LegalDocumentEditorModel {
    /// The language tabs, in the Flutter editor's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]
    /// The most text one language may have, counted as the server counts it.
    public nonisolated static let maxLength = 5000

    public let type: LegalDocumentType
    /// The language whose text is shown.
    public var language: AppLanguage = .english
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Set by the first "Save": from then on every language shows what is wrong with it,
    /// and each tap on an unfinished page is felt.
    public private(set) var check = FormCheck<AppLanguage>()
    /// Raised when the texts are replaced by what the server holds, so that the editor
    /// shows them.
    public private(set) var revision = 0

    private var documents: [AppLanguage: RichTextDocument] = [:]
    private var edited: Set<AppLanguage> = []
    /// The HTML each language was loaded with. It is sent back unchanged for a language
    /// whose text was not touched, so that formatting the editor cannot show is not lost.
    @ObservationIgnored private var originals: [AppLanguage: String] = [:]

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let legal: any LegalRepository
    @ObservationIgnored private let changes: LegalDocumentChangeLog

    public init(
        type: LegalDocumentType,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        legal: any LegalRepository,
        changes: LegalDocumentChangeLog
    ) {
        self.type = type
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.legal = legal
        self.changes = changes
    }

    /// The same rule as the page's "Edit" button.
    public var canEdit: Bool {
        LegalAccess.canRead(session.access) && LegalAccess.canEdit(session.access)
    }

    public var canSave: Bool { canEdit && phase == .loaded && !isSaving }

    // MARK: Loading

    /// Loads the page once, when the screen appears.
    public func start() async {
        guard canEdit, phase == .idle else { return }
        await load()
    }

    public func load() async {
        guard canEdit else { return }
        phase = .loading
        do {
            let translations = try await legal.translations(type)
            for language in Self.languages {
                let html = translations.description(for: language.code)
                originals[language] = html
                documents[language] = RichTextDocument(html: html)
            }
            edited = []
            check.reset()
            revision += 1
            phase = .loaded
        } catch {
            let failure = (error as? APIError) ?? .transport(String(describing: Swift.type(of: error)))
            phase = failure.isSilent ? .idle : .failed(failure.summary)
        }
    }

    // MARK: The texts

    public func document(for language: AppLanguage) -> RichTextDocument {
        documents[language] ?? RichTextDocument()
    }

    public func setDocument(_ document: RichTextDocument, for language: AppLanguage) {
        guard phase == .loaded, !isSaving, document != documents[language] else { return }
        documents[language] = document
        edited.insert(language)
    }

    /// What is sent for a language: the loaded HTML while it is untouched, else the
    /// editor's text.
    func html(for language: AppLanguage) -> String {
        if !edited.contains(language), let original = originals[language] {
            return original
        }
        return document(for: language).html
    }

    public func failure(for language: AppLanguage) -> LegalTextFailure? {
        Self.failure(of: html(for: language))
    }

    /// The server's two checks of a language's HTML.
    nonisolated static func failure(of html: String) -> LegalTextFailure? {
        if !LegalHTML.hasContent(html) { return .required }
        if LegalHTML.textLength(of: html) > maxLength { return .tooLong }
        return nil
    }

    /// The message under the editor, once the language was changed or saving was tried.
    public func error(for language: AppLanguage) -> DisplayText? {
        guard edited.contains(language) || check.showsAllErrors, let failure = failure(for: language) else { return nil }
        switch failure {
        case .required: return .key(.errorExtraInputRequired)
        case .tooLong: return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(Self.maxLength)])
        }
    }

    /// Whether a language tab is marked as needing attention.
    public func hasError(in language: AppLanguage) -> Bool {
        error(for: language) != nil
    }

    // MARK: Saving

    /// Checks the four languages and sends them. A language with a mistake is brought to
    /// the front. On success the screen goes back to the page, which loads again.
    public func save() async {
        guard canSave else { return }
        let incomplete = Self.languages.filter { (language: AppLanguage) in failure(for: language) != nil }
        guard check.attempt(incomplete) else {
            language = incomplete[0]
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            try await legal.save(type, descriptions: descriptions)
            messages.showSuccess(.key(.successfullyUpdatedData))
            changes.recordChange()
            leave()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// What "Save" sends, by language code.
    var descriptions: [String: String] {
        var byCode: [String: String] = [:]
        for language in Self.languages {
            byCode[language.code] = html(for: language)
        }
        return byCode
    }

    private func leave() {
        guard navigation.path(for: navigation.selection).last == .legalDocumentEditor(type) else { return }
        navigation.pop()
    }
}
