import Foundation
import Observation
import MahamCore

/// Who may see and change the company's holidays. The keys are the Flutter app's
/// (`holiday_list_view.dart`); the server (`holidaySettingRouter.ts`) asks both keys of a
/// Company role for a change.
public enum HolidayRules {
    public static let view = AccessRule.company(.key(.holidaySettingView))
    /// Adding and removing a holiday.
    public static let update = AccessRule.company(.all([.holidaySettingView, .holidaySettingUpdate]))

    /// The Flutter field takes at most fifty characters.
    public static let titleLimit = 50
    /// The title as the Flutter form checks it (`ExtraInput.dirty(atleastOneLetter: true)`).
    public nonisolated static let titleRule = ExtraInputRule(requiresLetter: true)

    /// Letters and spaces only. The Flutter field lets letters, marks and white space
    /// through; the server accepts letters, marks, digits and the plain space, so other
    /// white space is left out here.
    public static func filteredTitle(_ text: String) -> String {
        let kept = text.unicodeScalars.filter { (scalar: Unicode.Scalar) in
            switch scalar.properties.generalCategory {
            case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter,
                 .nonspacingMark, .spacingMark, .enclosingMark:
                return true
            default:
                return scalar == " "
            }
        }
        return String(String(String.UnicodeScalarView(kept)).prefix(titleLimit))
    }
}

/// What the holiday form is opened with: the days the list already holds, which cannot be
/// chosen again.
public struct HolidayFormArguments: Sendable, Hashable {
    /// `yyyy-MM-dd` in the company's zone.
    public let takenDays: Set<String>

    public init(takenDays: Set<String>) {
        self.takenDays = takenDays
    }
}

/// One holiday as its card shows it.
public struct HolidayCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    /// The short month on the calendar leaf, `Jan`.
    public let month: String
    /// The day of the month under it, `26`.
    public let dayOfMonth: String
    /// `2026-01-26`.
    public let date: String
    /// `Monday`.
    public let weekday: String
    public let canDelete: Bool
}

/// Tells the holiday list that a holiday was added above it.
@MainActor
@Observable
public final class HolidayChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
