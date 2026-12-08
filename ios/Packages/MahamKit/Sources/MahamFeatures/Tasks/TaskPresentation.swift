import Foundation
import Observation
import MahamCore

/// The colour of a task's badge or status. The Flutter app names most of them as
/// `0xRRGGBB`; the others follow the theme.
public enum TaskTint: Sendable, Hashable {
    case hex(ColorHex)
    /// The accent colour.
    case brand
    /// Secondary text.
    case muted
    /// The theme's error colour.
    case danger
}

/// The Flutter app's status colours (`AppColors`).
public enum TaskColors {
    public static let yellow: ColorHex = 0xF5AF19
    public static let blue: ColorHex = 0x008EFB
    public static let green: ColorHex = 0x00AA73
    public static let red: ColorHex = 0xF1023B
    public static let purple: ColorHex = 0x9C27B0
    public static let grey: ColorHex = 0xC2BAC8
    /// The reschedule button and the reschedule reason.
    public static let gold: ColorHex = 0xE5A638
}

public extension TaskKind {
    var title: LKey {
        switch self {
        case .daily: return .daily
        case .weekly: return .weekly
        case .oneTime: return .taskTypeOneTime
        }
    }

    /// The order of the form's and the filters' choices.
    static let formOrder: [TaskKind] = [.daily, .weekly, .oneTime]
}

public extension TaskPriority {
    var title: LKey {
        switch self {
        case .low: return .taskPriorityLow
        case .medium: return .taskPriorityMedium
        case .high: return .taskPriorityHigh
        case .urgent: return .taskPriorityUrgent
        }
    }

    var tint: TaskTint {
        switch self {
        case .low: return .hex(0x4CAF50)
        case .medium: return .hex(0x2196F3)
        case .high: return .hex(0xFF9800)
        case .urgent: return .hex(0xF44336)
        }
    }
}

public extension TaskDayStatus {
    var title: LKey {
        switch self {
        case .pending: return .pending
        case .inProgress: return .inprogress
        case .completed: return .complete
        case .canceled: return .cancel
        case .rescheduled: return .rescheduled
        }
    }

    var tint: TaskTint {
        switch self {
        case .pending: return .hex(TaskColors.yellow)
        case .inProgress: return .hex(TaskColors.blue)
        case .completed: return .hex(TaskColors.green)
        case .canceled: return .hex(TaskColors.red)
        case .rescheduled: return .hex(TaskColors.purple)
        }
    }
}

public extension TaskApproval {
    var title: LKey {
        switch self {
        case .pending: return .pending
        case .approved: return .approved
        case .rejected: return .rejected
        }
    }

    var tint: TaskTint {
        switch self {
        case .pending: return .hex(TaskColors.yellow)
        case .approved: return .hex(TaskColors.green)
        case .rejected: return .hex(TaskColors.red)
        }
    }
}

public extension TaskSkipReason {
    var title: LKey {
        switch self {
        case .leave: return .taskSkipOnLeave
        case .holiday: return .taskSkipHoliday
        case .weekOff: return .taskSkipWeekOff
        }
    }

    var tint: TaskTint {
        switch self {
        case .leave: return .hex(TaskColors.yellow)
        case .holiday: return .hex(TaskColors.grey)
        case .weekOff: return .brand
        }
    }
}

public extension TaskActivity {
    var title: LKey {
        switch self {
        case .active: return .active
        case .inactive: return .inActive
        }
    }

    var tint: TaskTint {
        switch self {
        case .active: return .hex(TaskColors.green)
        case .inactive: return .hex(TaskColors.red)
        }
    }
}

public extension Workforce {
    /// The name of one person of the workforce, as the task form labels the assignee.
    var assigneeTitle: LKey {
        switch self {
        case .employees: return .employee
        case .siteSupervisors: return .siteSupervisor
        }
    }
}

/// The days of the week as the server numbers them, Sunday first.
public enum TaskWeekday {
    public static let all: [Int] = [0, 1, 2, 3, 4, 5, 6]

    public static func title(of day: Int) -> LKey {
        switch day {
        case 0: return .sunday
        case 1: return .monday
        case 2: return .tuesday
        case 3: return .wednesday
        case 4: return .thursday
        case 5: return .friday
        default: return .saturday
        }
    }
}

/// A task as a row of a list.
public struct TaskEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var task: TaskSummary

    public init(id: String, task: TaskSummary) {
        self.id = id
        self.task = task
    }
}

/// A task day as a row of a list.
public struct TaskDayEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var day: TaskDay

    public init(id: String, day: TaskDay) {
        self.id = id
        self.day = day
    }
}

/// A file of a task or of a day, ready to show and to open.
public struct TaskAttachment: Sendable, Hashable, Identifiable {
    public enum Kind: Sendable, Hashable {
        case image
        case video
        /// A PDF or anything else that is opened as a page.
        case document
    }

    public let id: String
    public let name: String
    /// Nil when the stored reference cannot be made an address.
    public let url: URL?
    public let kind: Kind
    /// What the grid shows: the picture itself, or the server's small copy of a video.
    public let previewURL: URL?

    public init(id: String, name: String, url: URL?, kind: Kind, previewURL: URL?) {
        self.id = id
        self.name = name
        self.url = url
        self.kind = kind
        self.previewURL = previewURL
    }

    /// The kind follows the file's extension, as the Flutter viewer decides.
    public static func kind(of reference: String) -> Kind {
        let path = reference.split(separator: "?", omittingEmptySubsequences: false).first.map(String.init) ?? reference
        let parts = path.trimmingCharacters(in: .whitespacesAndNewlines).split(separator: ".")
        guard parts.count >= 2, let last = parts.last else { return .document }
        switch last.lowercased() {
        case "png", "jpeg", "jpg", "webp": return .image
        case "mov", "mp4", "mkv", "avi": return .video
        default: return .document
        }
    }

    static func make(
        id: String,
        reference: String,
        name: String?,
        thumbnail: String?,
        configuration: AppConfiguration?
    ) -> TaskAttachment {
        let kind = kind(of: reference)
        let url = address(of: reference, configuration: configuration)
        let preview: URL?
        switch kind {
        case .image: preview = url
        case .video: preview = thumbnail.flatMap { address(of: $0, configuration: configuration) }
        case .document: preview = nil
        }
        let shownName = name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let fallback = reference.split(separator: "/").last.map(String.init) ?? reference
        return TaskAttachment(
            id: id,
            name: shownName.isEmpty ? fallback : shownName,
            url: url,
            kind: kind,
            previewURL: preview
        )
    }

    /// A stored file of a task; nil when it has no path.
    public static func make(_ document: TaskDocument, index: Int, configuration: AppConfiguration?) -> TaskAttachment? {
        guard let reference = document.fileURL?.trimmingCharacters(in: .whitespacesAndNewlines), !reference.isEmpty else {
            return nil
        }
        return make(
            id: document.id ?? "file-\(index)",
            reference: reference,
            name: document.name,
            thumbnail: document.thumbnail,
            configuration: configuration
        )
    }

    /// A complete address as it is; a path inside the media bucket made complete.
    static func address(of reference: String, configuration: AppConfiguration?) -> URL? {
        let trimmed = reference.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if trimmed.lowercased().hasPrefix("http") { return URL(string: trimmed) }
        return configuration?.mediaURL(forPath: trimmed)
    }
}

/// How dates and amounts read on the task screens.
enum TaskText {
    /// A calendar day as the cards show it: `2026-12-01`, or a dash.
    static func day(_ date: Date?, clock: CompanyClock) -> String {
        date.map { clock.dayText($0) } ?? "-"
    }

    /// A moment: `01 Dec 2026, 09:30 AM`.
    static func moment(_ date: Date, clock: CompanyClock) -> String {
        clock.text(date, pattern: "dd MMM yyyy, hh:mm a")
    }

    /// An amount as Dart prints a number: `5`, `5.5`, `12.25`.
    static func amount(_ value: Double?) -> String {
        let value = value ?? 0
        if let whole = Int(exactly: value) { return String(whole) }
        return String(value)
    }

    /// The first letter in capitals, the rest as written; nil for nothing.
    static func capitalized(_ text: String?) -> String? {
        guard let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
        return text.prefix(1).uppercased() + text.dropFirst()
    }

    /// A badge count with the Flutter app's "99+" cap.
    static func badge(_ count: Int?) -> String? {
        guard let count, count > 0 else { return nil }
        return count > 99 ? "99+" : String(count)
    }
}

/// Tells the task screens that something changed on a screen above them: a task saved or
/// deleted (the task list loads again), or a day the assignee updated (the lists replace
/// that row, or load again when the new state could not be read).
@MainActor
@Observable
public final class TaskChangeLog {
    /// Raised when a task was created, changed or deleted.
    public private(set) var revision = 0
    /// Raised with every update of a day by its assignee.
    public private(set) var dayRevision = 0
    /// Raised when the assignee's lists must load again.
    public private(set) var dayListRevision = 0
    /// The last known state of each day the assignee updated in this session.
    public private(set) var updatedDays: [String: TaskDay] = [:]

    public init() {}

    public func recordChange() {
        revision += 1
    }

    public func recordUpdate(of day: TaskDay) {
        guard let id = day.id else {
            recordDayListChange()
            return
        }
        updatedDays[id] = day
        dayRevision += 1
    }

    public func recordDayListChange() {
        dayListRevision += 1
    }
}
