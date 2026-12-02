import Foundation
import MahamCore

/// Who sent an alert or an answer, as a line of text: the name with a capital first letter
/// ("Someone" when there is none) and, in brackets, the account type and the employee type.
public struct SOSPersonLine: Sendable, Hashable {
    /// Nil when the record names nobody; the view says "Someone".
    public let name: String?
    /// The account type's name, shown when the server sends a type the app knows.
    public let accountType: LKey?
    /// The employee type's name ("Supervisor"), next to the account type.
    public let employeeType: String?
    public let imagePath: String?

    public init(person: PersonSummary?) {
        name = NotificationText.filled(person?.name).map(NotificationText.capitalized)
        accountType = person?.accountType?.localizationKey.map { LKey($0) }
        employeeType = NotificationText.filled(person?.employeeTypeTitle)
        imagePath = NotificationText.filled(person?.profileImage)
    }
}

/// One alert in the SOS history.
public struct SOSHistoryRow: Sendable, Hashable, Identifiable {
    public let id: String
    /// Nil when the viewer raised the alert: the Flutter row then names nobody.
    public let sender: SOSPersonLine?
    /// Nil when the alert has no text; the row then says "Emergency".
    public let message: String?
    /// The address, or the position when there is no address.
    public let location: String?
    /// `09:05 PM` in the company's time.
    public let time: String?

    init(alert: SOSAlert, viewerID: String?, clock: CompanyClock, languageCode: String) {
        id = alert.id
        let senderID = alert.sender?.id
        sender = senderID != nil && senderID == viewerID ? nil : SOSPersonLine(person: alert.sender)
        message = NotificationText.filled(alert.message)
        location = SOSAlertText.location(of: alert)
        time = alert.raisedAt.map { clock.text($0, pattern: "hh:mm a", languageCode: languageCode) }
    }
}

/// The alerts of one day in the history, under "Today", "Yesterday" or the date.
public struct SOSHistorySection: Sendable, Hashable, Identifiable {
    public let id: String
    /// Nil for alerts without a time, which are listed without a heading.
    public let title: DisplayText?
    public let rows: [SOSHistoryRow]
}

/// An alert's row with the heading of its day when it is the first of that day.
public struct SOSHistoryEntry: Sendable, Hashable {
    public let heading: DisplayText?
    public let row: SOSHistoryRow
}

/// One answer under an alert.
public struct SOSReplyLine: Sendable, Hashable, Identifiable {
    public let id: String
    public let person: SOSPersonLine
    /// `Nov 15, 2023 • 01:13 AM`.
    public let time: String?
    /// "—" when the answer has no text, as in the Flutter tile.
    public let text: String
}

/// Everything the alert's own screen shows.
public struct SOSAlertDetails: Sendable, Hashable {
    /// Nil when the alert has no text; the screen then says "Emergency".
    public let message: String?
    /// `Nov 15, 2023 • 01:13 AM`.
    public let time: String?
    public let location: String?
    public let position: SOSPosition?
    public let sender: SOSPersonLine
    public let replies: [SOSReplyLine]

    init(alert: SOSAlert, clock: CompanyClock, languageCode: String) {
        message = NotificationText.filled(alert.message)
        time = alert.raisedAt.map { SOSAlertText.moment($0, clock: clock, languageCode: languageCode) }
        location = SOSAlertText.location(of: alert)
        position = alert.position
        sender = SOSPersonLine(person: alert.sender)
        replies = alert.replies.enumerated().map { index, reply in
            let text = reply.message?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return SOSReplyLine(
                id: reply.id ?? "reply-\(index)",
                person: SOSPersonLine(person: reply.user),
                time: reply.createdAt.map { SOSAlertText.moment($0, clock: clock, languageCode: languageCode) },
                text: text.isEmpty ? "\u{2014}" : text
            )
        }
    }
}

enum SOSAlertText {
    /// The address when the alert has one, otherwise its position.
    static func location(of alert: SOSAlert) -> String? {
        if let address = NotificationText.filled(alert.address?.fullAddress) { return address }
        return alert.position?.text
    }

    static func moment(_ date: Date, clock: CompanyClock, languageCode: String) -> String {
        clock.text(date, pattern: "MMM dd, yyyy \u{2022} hh:mm a", languageCode: languageCode)
    }

    /// Groups the history by the day each alert was raised, in the company's time zone,
    /// keeping the server's order.
    static func sections(
        _ alerts: [SOSAlert],
        viewerID: String?,
        clock: CompanyClock,
        languageCode: String
    ) -> [SOSHistorySection] {
        let calendar = clock.calendar
        let today = calendar.startOfDay(for: clock.now())
        let yesterday = calendar.date(byAdding: .day, value: -1, to: today) ?? today
        var order: [String] = []
        var titles: [String: DisplayText?] = [:]
        var rows: [String: [SOSHistoryRow]] = [:]
        for alert in alerts {
            let key: String
            let title: DisplayText?
            if let raisedAt = alert.raisedAt {
                let day = calendar.startOfDay(for: raisedAt)
                key = clock.dayText(day)
                if day == today {
                    title = .key(.today)
                } else if day == yesterday {
                    title = .key(.yesterday)
                } else {
                    title = .verbatim(clock.text(day, pattern: "dd MMM yyyy", languageCode: languageCode))
                }
            } else {
                key = ""
                title = nil
            }
            if rows[key] == nil {
                order.append(key)
                titles[key] = title
            }
            rows[key, default: []].append(
                SOSHistoryRow(alert: alert, viewerID: viewerID, clock: clock, languageCode: languageCode)
            )
        }
        return order.map { key in
            SOSHistorySection(id: key.isEmpty ? "undated" : key, title: titles[key] ?? nil, rows: rows[key] ?? [])
        }
    }
}

public extension SOSPosition {
    /// The position in the system's Maps app. The Flutter app opens Google Maps in the
    /// browser; the native app uses the platform's own.
    var mapsURL: URL? {
        let point = String(format: "%.6f,%.6f", latitude, longitude)
        return URL(string: "https://maps.apple.com/?ll=\(point)&q=\(point)")
    }
}

public extension AccessRule {
    /// The SOS history and an alert's details: everyone who signs in; staff need `sos_list`.
    static let sosHistory = AccessRule(
        accountTypes: [.company, .companyRole, .guard, .siteSupervisor],
        requirement: .key(.sosList)
    )
}
