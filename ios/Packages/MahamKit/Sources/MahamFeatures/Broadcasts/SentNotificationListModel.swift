import Foundation
import Observation
import MahamCore

/// "Send Notification" under Settings (Flutter `SendNotificationListView`): the
/// notifications the company sent, newest first and searched by text. A card opens its
/// details; "Resend" sends it again after a question, for those who may send.
@MainActor
@Observable
public final class SentNotificationListModel {
    public let list: PagedList<SentNotification>
    /// The notification being resent; the screen shows the blocking loader meanwhile.
    public private(set) var busyNotificationID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let broadcasts: any BroadcastRepository
    @ObservationIgnored private let changes: BroadcastChangeLog
    @ObservationIgnored private let criteria: SharedValue<String?>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private let now: @Sendable () -> Date
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        broadcasts: any BroadcastRepository,
        changes: BroadcastChangeLog,
        timekeeper: Timekeeper = .system,
        now: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.broadcasts = broadcasts
        self.changes = changes
        self.now = now
        self.seenRevision = changes.revision
        let criteria = SharedValue<String?>(nil)
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<SentNotification> { page, limit in
            let answer = try await broadcasts.sentNotifications(search: criteria.current, page: page, limit: limit)
            return Page(items: answer.notifications, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(BroadcastRules.notificationList) }

    public var canSend: Bool { session.access.allows(BroadcastRules.notificationAdd) }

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
        criteria.current = query.isEmpty ? nil : query
        await list.reload()
    }

    // MARK: Cards

    /// The card of a loaded notification, numbered by its place in the list.
    public func card(for notification: SentNotification, languageCode: String) -> SentNotificationCard {
        let index = list.items.firstIndex { $0.id == notification.id } ?? 0
        return card(for: notification, at: index, languageCode: languageCode)
    }

    /// The card at a place in the list, in the app's language.
    public func card(for notification: SentNotification, at index: Int, languageCode: String) -> SentNotificationCard {
        let title = notification.title(languageCode: languageCode)
        let description = notification.description(languageCode: languageCode)
        return SentNotificationCard(
            id: notification.id,
            number: "#\(index + 1)",
            title: title.isEmpty ? BroadcastText.dash : title,
            targetTitle: (notification.target ?? .company).title,
            description: description.isEmpty ? BroadcastText.dash : description,
            sentAt: sentAtText(notification.createdAt, languageCode: languageCode),
            canResend: canSend
        )
    }

    /// What "View Notification" shows for a card.
    public func details(for notification: SentNotification, languageCode: String) -> SentNotificationDetails {
        let target = notification.target ?? .company
        let groupTitle: LKey
        switch target {
        case .employee: groupTitle = .employee
        case .company: groupTitle = .roles
        case .siteManagement, .siteSupervisor: groupTitle = target.title
        }
        let groupNames = notification.selectedTargets
            .map { $0.name ?? $0.id ?? "" }
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
        let recipientNames = notification.recipients
            .compactMap(\.name)
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
        return SentNotificationDetails(
            notification: notification,
            targetTitle: target.title,
            groupTitle: groupTitle,
            groupNames: groupNames.isEmpty ? nil : groupNames,
            recipientCount: notification.recipientCount,
            recipientNames: recipientNames,
            sentAt: sentAtText(notification.createdAt, languageCode: languageCode)
        )
    }

    private func sentAtText(_ date: Date?, languageCode: String) -> String {
        guard let date else { return BroadcastText.dash }
        return session.companyClock(now: now).text(date, pattern: BroadcastRules.sentAtPattern, languageCode: languageCode)
    }

    // MARK: Sending

    public func add() {
        guard canSend else { return }
        navigation.push(.sendNotificationForm)
    }

    public var resendQuestion: EmployeeQuestion {
        EmployeeQuestion(
            title: .key(.resendNotificationConfirmationTitle),
            message: .key(.resendNotificationConfirmationDesc),
            confirmTitle: .okay,
            isDestructive: false
        )
    }

    /// Sends a notification again after the user confirmed; the list loads again, as the
    /// server stores the resend as a new notification.
    public func resend(_ notification: SentNotification) async {
        guard canSend, busyNotificationID == nil, !notification.id.isEmpty else { return }
        busyNotificationID = notification.id
        defer { busyNotificationID = nil }
        do {
            try await broadcasts.resendNotification(id: notification.id)
            messages.showSuccess(.key(.notificationResentSuccessfully))
            await list.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
