import Foundation
import Observation
import MahamCore

/// The notification list: pages of notifications grouped by age, marking them read,
/// deleting them, and opening what a notification is about.
@MainActor
@Observable
public final class NotificationsModel {
    /// The notifications of one age band, in the list's order.
    public struct Group: Sendable, Identifiable {
        public let label: LKey
        public let notifications: [AppNotification]

        public var id: String { label.rawValue }
    }

    public let list: PagedList<AppNotification>
    /// True while "read all" or a deletion is being sent; the screen blocks input.
    public private(set) var isWorking = false

    @ObservationIgnored private let repository: any NotificationRepository
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let timekeeper: Timekeeper
    /// The notifications whose "read" call is on its way, so that a second tap does not
    /// send it again.
    @ObservationIgnored private var marking: Set<String> = []

    public init(
        repository: any NotificationRepository,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        timekeeper: Timekeeper = .system
    ) {
        self.repository = repository
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.timekeeper = timekeeper
        self.list = PagedList<AppNotification> { page, limit in
            let answer = try await repository.notifications(page: page, limit: limit)
            return Page(items: answer.notifications, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// "Read all" and "Delete all" are offered while there is something to apply them to.
    public var showsMenu: Bool { !list.items.isEmpty }

    /// What the list's texts are written with, in the language the screen shows.
    public func text(languageCode: String, localize: @escaping NotificationText.Localize) -> NotificationText {
        NotificationText(
            viewerID: session.user?.id,
            viewerType: session.accountType,
            languageCode: languageCode,
            clock: clock,
            localize: localize
        )
    }

    // MARK: Grouping

    /// The loaded notifications by age: today, yesterday, the last seven days, the last
    /// thirty days, older. A group appears where its first notification is in the list.
    public var groups: [Group] {
        let clock = clock
        var order: [LKey] = []
        var members: [LKey: [AppNotification]] = [:]
        for notification in list.items {
            let label = Self.ageBand(of: notification, clock: clock)
            if members[label] == nil { order.append(label) }
            members[label, default: []].append(notification)
        }
        return order.map { Group(label: $0, notifications: members[$0] ?? []) }
    }

    static func ageBand(of notification: AppNotification, clock: CompanyClock) -> LKey {
        guard let createdAt = notification.createdAt else { return .older }
        let days = clock.daysSince(createdAt)
        if days == 0 { return .today }
        if days == 1 { return .yesterday }
        if days <= 7 { return .lastSevenDays }
        if days <= 30 { return .lastThirtyDays }
        return .older
    }

    /// How long ago the notification arrived. Nil when it carries no time.
    public func age(of notification: AppNotification) -> DisplayText? {
        notification.createdAt.map { clock.age(of: $0).displayText }
    }

    /// A message of more than two lines or so is shown shortened, with "Read more".
    public static func isLong(_ message: String) -> Bool {
        message.count > longMessageLength || message.contains(where: \.isNewline)
    }

    public static let longMessageLength = 90

    // MARK: Opening

    /// Opens what the notification is about and marks it read. A notification that leads
    /// nowhere is only marked read.
    public func open(_ notification: AppNotification) async {
        switch NotificationRouter.action(for: notification, viewer: session.accountType) {
        case .push(let route):
            navigation.push(route)
        case .open(let route, in: let destination):
            navigation.open(route, in: destination)
        case .none:
            break
        }
        await markRead(notification)
    }

    /// Marks one notification read on the server and then in the list. Also called when
    /// its text is expanded.
    public func markRead(_ notification: AppNotification) async {
        guard !notification.isRead, !marking.contains(notification.id) else { return }
        marking.insert(notification.id)
        defer { marking.remove(notification.id) }
        do {
            try await repository.markRead(id: notification.id)
            guard var current = list.items.first(where: { $0.id == notification.id }) else { return }
            current.isRead = true
            list.update(current)
        } catch {
            messages.showFailure(error)
        }
    }

    // MARK: Whole-list actions

    public func markAllRead() async {
        await work {
            try await self.repository.markAllRead()
            for var notification in self.list.items where !notification.isRead {
                notification.isRead = true
                self.list.update(notification)
            }
            self.messages.showSuccess(.key(.allNotificationReadSuccessfully))
        }
    }

    /// Deletes one notification. The screen asks for confirmation first.
    public func delete(_ notification: AppNotification) async {
        await work {
            try await self.repository.delete(id: notification.id)
            self.list.remove(id: notification.id)
            self.messages.showSuccess(.key(.notificationDeleteSuccessfully))
        }
    }

    /// Deletes every notification. The screen asks for confirmation first.
    public func deleteAll() async {
        await work {
            try await self.repository.deleteAll()
            self.list.removeAll()
            self.messages.showSuccess(.key(.allNotificationDeleteSuccessfully))
        }
    }

    private func work(_ operation: @MainActor () async throws -> Void) async {
        guard !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            try await operation()
        } catch {
            messages.showFailure(error)
        }
    }
}
