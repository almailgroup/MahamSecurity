import Foundation
import Observation
import MahamCore

/// "Send Email" under Settings (Flutter `SendEmailListView`): the emails the company sent,
/// newest first, searched by text and filtered by audience and days. A card opens the
/// email; "Send Email" at the bottom writes a new one, for those who may send.
@MainActor
@Observable
public final class SentEmailListModel {
    public let list: PagedList<SentEmail>
    public private(set) var filters = SentEmailFilters()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let emails: any SendEmailRepository
    @ObservationIgnored private let changes: SendEmailChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let criteria: SharedValue<SentEmailQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private let now: @Sendable () -> Date
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        emails: any SendEmailRepository,
        changes: SendEmailChangeLog,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system,
        now: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.session = session
        self.navigation = navigation
        self.emails = emails
        self.changes = changes
        self.configuration = configuration
        self.now = now
        self.seenRevision = changes.revision
        let criteria = SharedValue(SentEmailQuery())
        let remembered = session.filterMemory.recall(SentEmailFilters.self, in: SentEmailListModel.self) ?? SentEmailFilters()
        criteria.current.target = remembered.target
        criteria.current.fromDate = remembered.fromDate
        criteria.current.toDate = remembered.toDate
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<SentEmail> { page, limit in
            let answer = try await emails.sentEmails(criteria.current, page: page, limit: limit)
            return Page(items: answer.emails, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(SendEmailRules.emailList) }

    public var canSend: Bool { canView && session.access.allows(SendEmailRules.emailAdd) }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a send.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func refresh() async {
        guard canView else { return }
        await list.refresh()
    }

    /// Searches once the typing settles, as the Flutter list waits half a second.
    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    // MARK: Filters

    public var isFilterApplied: Bool { filters.isApplied }

    public func makeFilterDraft() -> SentEmailFilterDraft {
        SentEmailFilterDraft(applied: filters, canClear: isFilterApplied, clock: session.companyClock(now: now))
    }

    public func apply(_ draft: SentEmailFilterDraft) async {
        await use(draft.selection)
    }

    public func clearFilters() async {
        await use(SentEmailFilters())
    }

    private func use(_ chosen: SentEmailFilters) async {
        guard canView else { return }
        filters = chosen
        session.filterMemory.remember(chosen, in: SentEmailListModel.self, unfiltered: SentEmailFilters())
        criteria.current.target = chosen.target
        criteria.current.fromDate = chosen.fromDate
        criteria.current.toDate = chosen.toDate
        await list.reload()
    }

    // MARK: Cards

    /// The card of a loaded email, numbered by its place in the list.
    public func card(for email: SentEmail, languageCode: String) -> SentEmailCard {
        let index = list.items.firstIndex { $0.id == email.id } ?? 0
        return card(for: email, at: index, languageCode: languageCode)
    }

    /// The card at a place in the list, in the app's language.
    public func card(for email: SentEmail, at index: Int, languageCode: String) -> SentEmailCard {
        let subject = email.subject(languageCode: languageCode)
        let html = email.description(languageCode: languageCode)
        let preview = html.isEmpty ? "" : Self.preview(of: html)
        return SentEmailCard(
            id: email.id,
            number: "#\(index + 1)",
            subject: subject.isEmpty ? BroadcastText.dash : subject,
            targetTitle: (email.target ?? .company).title,
            preview: preview.isEmpty ? BroadcastText.dash : preview,
            attachmentCount: email.attachments.count,
            sentAt: sentAtText(email.createdAt, languageCode: languageCode)
        )
    }

    /// The words of an HTML text on one line, as the card shows two lines of it.
    nonisolated static func preview(of html: String) -> String {
        RichTextDocument(html: html).plainText
            .split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
            .joined(separator: " ")
    }

    /// What "View Email" shows for a card.
    public func details(for email: SentEmail, languageCode: String) -> SentEmailDetails {
        let target = email.target ?? .company
        let groupNames = email.selectedTargets
            .map { $0.name ?? $0.id ?? "" }
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
        let recipientNames = email.recipients
            .compactMap(\.name)
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
        let attachments = email.attachments.enumerated().compactMap { index, file -> TaskAttachment? in
            guard let path = file.path?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else { return nil }
            return TaskAttachment.make(
                id: "\(email.id)-file-\(index)",
                reference: path,
                name: file.fileName,
                thumbnail: nil,
                configuration: configuration
            )
        }
        return SentEmailDetails(
            email: email,
            targetTitle: target.title,
            groupTitle: target == .company ? .roles : target.title,
            groupNames: groupNames.isEmpty ? nil : groupNames,
            recipientCount: email.recipientCount,
            recipientNames: recipientNames,
            sentAt: sentAtText(email.createdAt, languageCode: languageCode),
            attachments: attachments
        )
    }

    private func sentAtText(_ date: Date?, languageCode: String) -> String {
        guard let date else { return BroadcastText.dash }
        return session.companyClock(now: now).text(date, pattern: SendEmailRules.sentAtPattern, languageCode: languageCode)
    }

    // MARK: Sending

    public func add() {
        guard canSend else { return }
        navigation.push(.sendEmailForm)
    }
}
