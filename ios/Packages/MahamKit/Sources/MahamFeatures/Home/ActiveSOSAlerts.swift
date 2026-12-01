import Foundation
import Observation
import MahamCore

/// The SOS alerts that are active right now, kept current over the socket.
///
/// The server answers `getActiveSosAlerts` with the whole list and pushes single alerts as
/// `sosAlert`. An alert is shown for ten minutes after it was raised, or until the server
/// says it was removed.
@MainActor
@Observable
public final class ActiveSOSAlerts {
    public static let lifetime: TimeInterval = 10 * 60
    public static let expiryCheckInterval: Duration = .seconds(30)

    /// Newest first.
    public private(set) var alerts: [SOSAlert] = []

    @ObservationIgnored private let realtime: RealtimeSession
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var isStarted = false
    /// True between asking for the list and its answer: the next answer replaces what is
    /// shown instead of being merged into it.
    @ObservationIgnored private var isAwaitingSnapshot = false
    @ObservationIgnored private var expiry: Task<Void, Never>?

    public init(realtime: RealtimeSession, session: SessionStore, timekeeper: Timekeeper = .system) {
        self.realtime = realtime
        self.timekeeper = timekeeper
        session.onStateChange { [weak self] state in
            guard state != .signedIn else { return }
            self?.alerts = []
            self?.isAwaitingSnapshot = false
        }
    }

    /// Starts listening. Safe to call every time Home appears.
    public func start() {
        if !isStarted {
            isStarted = true
            realtime.on(RealtimeEvent.activeSOSAlerts) { [weak self] payload in self?.receive(payload) }
            realtime.on(RealtimeEvent.sosAlert) { [weak self] payload in self?.receive(payload) }
            realtime.whenConnected { [weak self] in self?.requestSnapshot() }
            if realtime.isConnected { requestSnapshot() }
        }
        if expiry == nil { startExpiryChecks() }
    }

    /// Asks the server for the whole list again. For pull to refresh.
    public func requestSnapshot() {
        guard isStarted else { return }
        isAwaitingSnapshot = true
        realtime.emit(RealtimeEvent.activeSOSAlerts)
    }

    /// The alerts to show. With `senders`, only those raised by these account types.
    public func visible(from senders: Set<AccountType>? = nil) -> [SOSAlert] {
        guard let senders, !senders.isEmpty else { return alerts }
        return alerts.filter { alert in
            guard let type = alert.sender?.accountType else { return false }
            return senders.contains(type)
        }
    }

    /// Drops the alerts that are older than their lifetime.
    public func removeExpired() {
        let kept = alerts.filter { !isExpired($0) }
        if kept.count != alerts.count { alerts = kept }
    }

    // MARK: Incoming events

    func receive(_ payload: JSONValue) {
        if Self.isRemoval(payload) {
            let removed = Set(Self.alerts(in: payload["data"] ?? payload).map(\.id))
            guard !removed.isEmpty else { return }
            alerts = alerts.filter { !removed.contains($0.id) }
            return
        }

        let incoming = Self.alerts(in: payload)
        if isAwaitingSnapshot {
            isAwaitingSnapshot = false
            alerts = sorted(incoming.filter { !isExpired($0) })
            return
        }
        guard !incoming.isEmpty else { return }

        var merged: [String: SOSAlert] = [:]
        for alert in alerts { merged[alert.id] = alert }
        for alert in incoming { merged[alert.id] = alert }
        alerts = sorted(merged.values.filter { !isExpired($0) })
    }

    private static func isRemoval(_ payload: JSONValue) -> Bool {
        guard let type = payload["type"]?.stringValue?.lowercased() else { return false }
        return ["remove", "removed", "delete", "deleted"].contains(type)
    }

    /// The alerts in a payload: a list of them, one of them, or either under one of the
    /// names the server has used for it.
    static func alerts(in payload: JSONValue) -> [SOSAlert] {
        if let list = payload.arrayValue {
            return list.compactMap { $0.objectValue == nil ? nil : decode($0) }
        }
        guard let object = payload.objectValue else { return [] }
        for key in ["data", "alerts", "activeAlerts", "result"] {
            guard let nested = object[key], nested.arrayValue != nil || nested.objectValue != nil else { continue }
            let found = alerts(in: nested)
            if !found.isEmpty { return found }
        }
        if object["_id"] != nil || object["id"] != nil {
            return decode(payload).map { [$0] } ?? []
        }
        return []
    }

    private static func decode(_ value: JSONValue) -> SOSAlert? {
        guard let data = try? value.serialized() else { return nil }
        return try? JSONDecoder().decode(SOSAlert.self, from: data)
    }

    // MARK: Order and age

    private func sorted(_ alerts: [SOSAlert]) -> [SOSAlert] {
        alerts.sorted { left, right in
            switch (left.raisedAt, right.raisedAt) {
            case let (leftDate?, rightDate?):
                return leftDate == rightDate ? left.id < right.id : leftDate > rightDate
            case (nil, nil): return left.id < right.id
            // An alert without a time goes last.
            case (nil, _): return false
            case (_, nil): return true
            }
        }
    }

    private func isExpired(_ alert: SOSAlert) -> Bool {
        guard let raisedAt = alert.raisedAt else { return false }
        return timekeeper.now().timeIntervalSince(raisedAt) >= Self.lifetime
    }

    private func startExpiryChecks() {
        let timekeeper = timekeeper
        expiry = Task { [weak self] in
            while !Task.isCancelled {
                do {
                    try await timekeeper.sleep(Self.expiryCheckInterval)
                } catch {
                    break
                }
                guard let self else { return }
                self.removeExpired()
            }
            self?.expiry = nil
        }
    }
}

/// What an alert's card on Home shows.
public struct SOSAlertSummary: Sendable, Hashable {
    /// The sender's name with a capital first letter. Nil when the alert names nobody;
    /// the card then says "Someone".
    public let senderName: String?
    public let senderImagePath: String?
    /// The sender's employee type as the server names it ("Supervisor").
    public let roleTitle: String?
    /// The sender's account type, shown when there is no employee type.
    public let roleKey: LKey?
    /// Nil when the alert carries no text; the card then says "Emergency".
    public let message: String?
    public let address: String?
    /// When the alert was raised, in the company's time, for example
    /// "Nov 15, 2023 • 01:13 AM".
    public let time: String?
    public let age: DisplayText?

    public init(alert: SOSAlert, clock: CompanyClock, languageCode: String) {
        let name = NotificationText.filled(alert.sender?.name)
        senderName = name.map(NotificationText.capitalized)
        senderImagePath = NotificationText.filled(alert.sender?.profileImage)
        roleTitle = NotificationText.filled(alert.sender?.employeeTypeTitle)
        roleKey = alert.sender?.accountType?.localizationKey.map { LKey($0) }
        message = NotificationText.filled(alert.message)
        address = NotificationText.filled(alert.address?.fullAddress)
        time = alert.raisedAt.map {
            clock.text($0, pattern: "MMM dd, yyyy \u{2022} hh:mm a", languageCode: languageCode)
        }
        age = alert.raisedAt.map { clock.age(of: $0).displayText }
    }
}
