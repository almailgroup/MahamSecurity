import Foundation
import Observation
import MahamCore

/// Tells the attendance list that a day was changed on a screen above it, so that the
/// list loads again when the user comes back.
@MainActor
@Observable
public final class AttendanceChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// Keeps a downloaded export where the share sheet can pick it up.
public protocol ExportFileStore: Sendable {
    /// Writes the file and returns where it is.
    func save(_ data: Data, named fileName: String) throws -> URL
}

/// Exports go to the temporary folder: the user decides in the share sheet where a copy
/// is kept.
public struct TemporaryExportFileStore: ExportFileStore {
    public init() {}

    public func save(_ data: Data, named fileName: String) throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("Exports", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(fileName)
        try data.write(to: file, options: .atomic)
        return file
    }
}

/// A file that was just exported and waits to be shared.
public struct ExportedFile: Sendable, Hashable, Identifiable {
    public let id = UUID()
    public let url: URL

    public init(url: URL) {
        self.url = url
    }
}

public extension AttendanceExportFormat {
    /// The product names, which are not translated.
    var title: String {
        switch self {
        case .excel: return "Excel"
        case .pdf: return "PDF"
        }
    }
}

/// Which attendance screen the menu's "Attendance" row opens for an account type.
public enum AttendanceScreenKind: Sendable, Hashable {
    /// The user's own days: a guard.
    case own
    /// The days of the people the user looks after: the owner, company staff and site
    /// supervisors.
    case employees

    public init?(for accountType: AccountType) {
        switch accountType {
        case .guard: self = .own
        case .company, .companyRole, .siteSupervisor: self = .employees
        default: return nil
        }
    }
}

/// One requested selfie in the list a day's card opens.
public struct SelfieReminderRow: Sendable, Hashable, Identifiable {
    public let id: String
    /// Counted from 1, oldest first.
    public let number: Int
    public let source: LKey
    /// `09:05 AM`, or `--:--` when the time is not known.
    public let sentTime: String
    public let uploadedTime: String
    public let imagePath: String?

    public static func rows(for day: DailyAttendance, clock: CompanyClock) -> [SelfieReminderRow] {
        day.selfieReminders.enumerated().map { index, reminder in
            SelfieReminderRow(
                id: reminder.id ?? "reminder-\(index)",
                number: index + 1,
                source: source(reminder.source),
                sentTime: time(reminder.sentAt, clock: clock),
                uploadedTime: time(reminder.uploadedAt, clock: clock),
                imagePath: reminder.imagePath
            )
        }
    }

    private static func source(_ value: Int?) -> LKey {
        switch value {
        case 1: return .scheduled
        case 2: return .manual
        default: return .unknown
        }
    }

    private static func time(_ date: Date?, clock: CompanyClock) -> String {
        date.map { clock.text($0, pattern: "hh:mm a") } ?? "--:--"
    }
}

public extension AppConfiguration {
    /// The address of an attendance photo. The server stores a path inside the bucket,
    /// and for some older records a complete address.
    func attendancePhotoURL(_ reference: String?) -> URL? {
        guard let reference = reference?.trimmingCharacters(in: .whitespacesAndNewlines), !reference.isEmpty else {
            return nil
        }
        return reference.hasPrefix("http") ? URL(string: reference) : mediaURL(forPath: reference)
    }
}
