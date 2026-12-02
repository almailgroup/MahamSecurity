import MahamFeatures
import SafariServices
import SwiftUI

/// The filter button of a list's toolbar, marked with a dot while a filter is applied.
struct ListFilterButton: View {
    let isApplied: Bool
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            Image(systemName: "line.3.horizontal.decrease")
                .overlay(alignment: .topTrailing) {
                    if isApplied {
                        Circle()
                            .fill(MahamColor.error)
                            .frame(width: 8, height: 8)
                            .offset(x: 4, y: -4)
                    }
                }
        }
        .accessibilityLabel(localizer(.filter))
        .accessibilityAddTraits(isApplied ? .isSelected : [])
    }
}

/// A labelled field of a filter sheet or a form.
struct LabeledField<Content: View>: View {
    let label: String
    let content: Content

    init(_ label: String, @ViewBuilder content: () -> Content) {
        self.label = label
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            content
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
        HStack(spacing: MahamSpacing.small) {
            if let date {
                DatePicker(title, selection: selection(from: date), in: range, displayedComponents: .date)
                    .labelsHidden()
                    .environment(\.timeZone, clock.timeZone)
                    .environment(\.calendar, clock.calendar)
                Spacer(minLength: 0)
                clearButton
            } else {
                Button {
                    onChange(suggested)
                } label: {
                    Label(localizer(.selectDate), systemImage: "calendar")
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .frame(minHeight: MahamSize.control)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }

    private var clearButton: some View {
        Button {
            onChange(nil)
        } label: {
            Image(systemName: "xmark.circle.fill")
                .foregroundStyle(MahamColor.textSecondary)
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: localizer(.clear) + " " + title))
    }

    private func selection(from date: Date) -> Binding<Date> {
        Binding(
            get: { date },
            set: { (chosen: Date) in onChange(chosen) }
        )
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
        VStack(spacing: MahamSpacing.small) {
            MahamButton(localizer(.apply)) {
                onApply(draft)
            }
            if draft.canClear {
                MahamButton(localizer(.clear), kind: .secondary, action: onClear)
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
