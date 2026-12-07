import MahamFeatures
import SwiftUI

/// A day, a time, or both, in a field the shape of a text field. The whole field, at least
/// 56 points tall, opens a sheet with the system calendar (or the time wheel) and a large
/// "OK" button. It replaces the system's compact date picker, whose capsule is only about
/// 34 points tall. The day is chosen and shown in the time zone given, with Western
/// digits, as the rest of the app shows dates. `showsTitle` writes the title before the
/// value, for a field without a label above it.
///
/// ```swift
/// MahamDatePickerField(localizer(.fromDate), date: day, in: range, timeZone: clock.timeZone) { (chosen: Date) in
///     model.setFromDate(chosen)
/// }
/// ```
struct MahamDatePickerField: View {
    enum Kind {
        case day
        case time
        case dayAndTime

        var components: DatePickerComponents {
            switch self {
            case .day: return [.date]
            case .time: return [.hourAndMinute]
            case .dayAndTime: return [.date, .hourAndMinute]
            }
        }

        var pattern: String {
            switch self {
            case .day: return "d MMM yyyy"
            case .time: return "hh:mm a"
            case .dayAndTime: return "d MMM yyyy, hh:mm a"
            }
        }

        var systemImage: String {
            self == .time ? "clock" : "calendar"
        }
    }

    private let title: String
    private let date: Date
    private let range: ClosedRange<Date>?
    private let kind: Kind
    private let timeZone: TimeZone
    private let showsTitle: Bool
    private let onChange: (Date) -> Void

    @State private var isPicking: Bool = false
    @Environment(Localizer.self) private var localizer

    init(
        _ title: String,
        date: Date,
        in range: ClosedRange<Date>? = nil,
        kind: Kind = .day,
        timeZone: TimeZone,
        showsTitle: Bool = false,
        onChange: @escaping (Date) -> Void
    ) {
        self.title = title
        self.date = date
        self.range = range
        self.kind = kind
        self.timeZone = timeZone
        self.showsTitle = showsTitle
        self.onChange = onChange
    }

    var body: some View {
        Button {
            isPicking = true
        } label: {
            FieldValueLabel(text: showsTitle ? title + ": " + valueText : valueText, placeholder: title, systemImage: kind.systemImage)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .accessibilityValue(valueText)
        .sheet(isPresented: $isPicking) {
            DatePickerSheet(
                title: title,
                initial: date,
                range: range,
                kind: kind,
                timeZone: timeZone,
                onChange: onChange
            )
        }
    }

    private var valueText: String {
        MahamDateText.text(date, pattern: kind.pattern, timeZone: timeZone, languageCode: localizer.language.code)
    }
}

/// Dates written for a field: in a given zone, with the language's month names and Western
/// digits, as `CompanyClock.text` writes them.
enum MahamDateText {
    nonisolated static func calendar(in timeZone: TimeZone) -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        return calendar
    }

    nonisolated static func text(_ date: Date, pattern: String, timeZone: TimeZone, languageCode: String) -> String {
        let formatter = DateFormatter()
        formatter.calendar = calendar(in: timeZone)
        formatter.timeZone = timeZone
        let code: String = languageCode.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        formatter.locale = code.isEmpty || code == "en"
            ? Locale(identifier: "en_US_POSIX")
            : Locale(identifier: code + "@numbers=latn")
        formatter.dateFormat = pattern
        return formatter.string(from: date)
    }
}

/// The sheet of `MahamDatePickerField`. Every change is passed on at once; "OK" and the
/// close button only close the sheet.
private struct DatePickerSheet: View {
    let title: String
    let range: ClosedRange<Date>?
    let kind: MahamDatePickerField.Kind
    let timeZone: TimeZone
    let onChange: (Date) -> Void

    @State private var selection: Date
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(
        title: String,
        initial: Date,
        range: ClosedRange<Date>?,
        kind: MahamDatePickerField.Kind,
        timeZone: TimeZone,
        onChange: @escaping (Date) -> Void
    ) {
        self.title = title
        self.range = range
        self.kind = kind
        self.timeZone = timeZone
        self.onChange = onChange
        _selection = State(initialValue: initial)
    }

    var body: some View {
        MahamSheet(title, detents: detents) {
            VStack(spacing: MahamSpacing.large) {
                picker
                    .labelsHidden()
                    .environment(\.timeZone, timeZone)
                    .environment(\.calendar, MahamDateText.calendar(in: timeZone))
                    .frame(maxWidth: .infinity)
                MahamButton(localizer(.ok), systemImage: "checkmark", size: .key) {
                    dismiss()
                }
            }
        }
        .onChange(of: selection) { _, newValue in
            onChange(newValue)
        }
    }

    private var detents: Set<PresentationDetent> {
        kind == .time ? [.medium, .large] : [.large]
    }

    @ViewBuilder
    private var picker: some View {
        if let range {
            styled(DatePicker(title, selection: $selection, in: range, displayedComponents: kind.components))
        } else {
            styled(DatePicker(title, selection: $selection, displayedComponents: kind.components))
        }
    }

    @ViewBuilder
    private func styled(_ picker: DatePicker<Text>) -> some View {
        if kind == .time {
            picker.datePickerStyle(.wheel)
        } else {
            picker.datePickerStyle(.graphical)
        }
    }
}
