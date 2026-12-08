import MahamFeatures
import SafariServices
import SwiftUI

/// "Filter" in a list's toolbar: the symbol and the word. A filled symbol marks a list
/// that is filtered, so the state does not rest on colour alone.
struct ListFilterButton: View {
    let isApplied: Bool
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamToolbarButton(
            localizer(.filter),
            systemImage: isApplied ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle",
            isSelected: isApplied,
            action: action
        )
    }
}

/// A labelled field of a filter sheet or a form, with the red line of its error under it
/// when there is one (a choice that is missing, for example).
struct LabeledField<Content: View>: View {
    let label: String
    let error: String?
    let content: Content

    init(_ label: String, error: String? = nil, @ViewBuilder content: () -> Content) {
        self.label = label
        self.error = error
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.fieldLabel)
                .foregroundStyle(MahamColor.textSecondary)
            content
            if let error, !error.isEmpty {
                FieldErrorText(text: error)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A day that may be left unset. Days are chosen in the company's time zone; a field that
/// is empty starts on `suggested` when the user begins to fill it.
struct OptionalDateField: View {
    let title: String
    let date: Date?
    let range: ClosedRange<Date>
    let suggested: Date
    let clock: CompanyClock
    let onChange: (Date?) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if let date {
            HStack(spacing: MahamSpacing.small) {
                MahamDatePickerField(title, date: date, in: range, timeZone: clock.timeZone) { (chosen: Date) in
                    onChange(chosen)
                }
                clearButton
            }
        } else {
            Button {
                onChange(suggested)
            } label: {
                FieldValueLabel(text: nil, placeholder: localizer(.selectDate), systemImage: "calendar")
            }
            .buttonStyle(.plain)
            .accessibilityLabel(title)
            .accessibilityValue(localizer(.selectDate))
        }
    }

    private var clearButton: some View {
        MahamIconButton(localizer(.clear) + " " + title, systemImage: "xmark.circle.fill", style: .plain) {
            onChange(nil)
        }
    }
}

/// What a date filter sheet is opened with.
struct DateRangeFilterRequest: Identifiable {
    let id = UUID()
    let draft: DateRangeDraft
}

/// The date filter of a list: "From date" and "To date", "Apply", and "Clear" while the
/// list is filtered. Nothing reaches the list until "Apply".
struct DateRangeFilterSheet: View {
    let subtitle: String
    let onApply: (DateRangeDraft) -> Void
    let onClear: () -> Void

    @State private var draft: DateRangeDraft

    @Environment(Localizer.self) private var localizer

    init(
        draft: DateRangeDraft,
        subtitle: String,
        onApply: @escaping (DateRangeDraft) -> Void,
        onClear: @escaping () -> Void
    ) {
        self.subtitle = subtitle
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(subtitle)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                fromField
                toField
                actions
            }
        }
    }

    private var fromField: some View {
        LabeledField(localizer(.fromDate)) {
            OptionalDateField(
                title: localizer(.fromDate),
                date: draft.fromDate,
                range: draft.fromRange,
                suggested: draft.suggestedDate(in: draft.fromRange),
                clock: draft.clock
            ) { (date: Date?) in
                draft.setFromDate(date)
            }
        }
    }

    private var toField: some View {
        LabeledField(localizer(.toDate)) {
            OptionalDateField(
                title: localizer(.toDate),
                date: draft.toDate,
                range: draft.toRange,
                suggested: draft.suggestedDate(in: draft.toRange),
                clock: draft.clock
            ) { (date: Date?) in
                draft.setToDate(date)
            }
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.apply), systemImage: "checkmark") {
                onApply(draft)
            }
            if draft.canClear {
                MahamButton(localizer(.clear), systemImage: "xmark", kind: .secondary, action: onClear)
            }
        }
        .padding(.top, MahamSpacing.small)
    }
}

/// A file or page on the web, shown in the system's in-app browser, which reads PDFs and
/// pictures and offers sharing.
struct WebDocumentView: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> SFSafariViewController {
        SFSafariViewController(url: url)
    }

    func updateUIViewController(_ controller: SFSafariViewController, context: Context) {}
}

/// A web address to show in `WebDocumentView`.
struct WebDocumentRequest: Identifiable {
    let id = UUID()
    let url: URL
}
