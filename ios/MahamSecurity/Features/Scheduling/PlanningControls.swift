import MahamCore
import MahamFeatures
import SwiftUI

// The controls the shift, instruction, schedule and availability screens share: large
// buttons with words, as the owner asks for people who rarely use a smartphone.

/// A label with the mark of a field that must be filled in.
func planningRequired(_ text: String) -> String {
    text + " *"
}

/// "Filter" in a toolbar, with its word next to the symbol. A filled symbol marks a list
/// that is filtered, so the state does not rest on colour alone.
struct LabeledFilterButton: View {
    let isApplied: Bool
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            Label(
                localizer(.filter),
                systemImage: isApplied ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle"
            )
            .labelStyle(.titleAndIcon)
        }
        .accessibilityLabel(localizer(.filter))
        .accessibilityAddTraits(isApplied ? .isSelected : [])
    }
}

/// The main action of a screen, full width at its bottom, with a symbol and its word.
struct BottomActionButton: View {
    let title: String
    let systemImage: String
    var isLoading: Bool = false
    var isEnabled: Bool = true
    let action: () -> Void

    var body: some View {
        MahamButton(title, systemImage: systemImage, isLoading: isLoading, action: action)
            .disabled(!isEnabled)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
    }
}

/// One action of a card.
struct PlanningActionItem: Identifiable {
    let id: String
    let title: String
    let systemImage: String
    var isDestructive: Bool = false
    let perform: () -> Void
}

/// The actions of a card as buttons: the safe ones first, the destructive ones apart below
/// them in the error colour. Buttons sit side by side while their words fit on one line,
/// and stack otherwise.
struct PlanningCardActions: View {
    let items: [PlanningActionItem]

    var body: some View {
        let safe: [PlanningActionItem] = items.filter { (item: PlanningActionItem) in !item.isDestructive }
        let destructive: [PlanningActionItem] = items.filter { (item: PlanningActionItem) in item.isDestructive }
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if !safe.isEmpty {
                row(safe)
            }
            if !safe.isEmpty && !destructive.isEmpty {
                MahamRowDivider()
            }
            if !destructive.isEmpty {
                row(destructive)
            }
        }
    }

    private func row(_ items: [PlanningActionItem]) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.medium) {
                buttons(items)
            }
            VStack(spacing: MahamSpacing.medium) {
                buttons(items)
            }
        }
    }

    private func buttons(_ items: [PlanningActionItem]) -> some View {
        ForEach(items) { (item: PlanningActionItem) in
            MahamButton(
                item.title,
                systemImage: item.systemImage,
                kind: .secondary,
                role: item.isDestructive ? .destructive : nil,
                action: item.perform
            )
        }
    }
}

/// A field that opens a list to choose one value from. While `blockedMessage` is set the
/// field says why it cannot be chosen yet instead of opening.
struct ChoiceField: View {
    let label: String
    let listTitle: String
    let value: String?
    let placeholder: String
    let options: [OptionChoice]
    let selectedID: String?
    let emptyTitle: String
    var isEnabled: Bool = true
    var blockedMessage: LKey? = nil
    var error: String? = nil
    let onSelect: (String) -> Void

    @Environment(MessageCenter.self) private var messages

    var body: some View {
        LabeledField(label) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                field
                if let error {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    @ViewBuilder
    private var field: some View {
        if !isEnabled {
            FieldValueLabel(text: value, placeholder: placeholder, isEnabled: false)
                .accessibilityElement(children: .combine)
                .accessibilityLabel(label)
                .accessibilityValue(value ?? placeholder)
        } else if let blockedMessage {
            Button {
                messages.show(.key(blockedMessage), kind: .error)
            } label: {
                FieldValueLabel(text: value, placeholder: placeholder)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
            .accessibilityValue(value ?? placeholder)
        } else {
            NavigationLink {
                OptionListScreen(
                    title: listTitle,
                    options: options,
                    selectedID: selectedID,
                    emptyTitle: emptyTitle
                ) { (id: String?) in
                    if let id {
                        onSelect(id)
                    }
                }
            } label: {
                FieldValueLabel(text: value, placeholder: placeholder)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
            .accessibilityValue(value ?? placeholder)
        }
    }
}

/// A field that opens a list to tick several values in.
struct MultiChoiceField: View {
    let label: String
    let listTitle: String
    let value: String?
    let placeholder: String
    let options: [OptionChoice]
    let selectedIDs: [String]
    let emptyTitle: String
    var isEnabled: Bool = true
    var blockedMessage: LKey? = nil
    var error: String? = nil
    let onDone: ([String]) -> Void

    @Environment(MessageCenter.self) private var messages

    var body: some View {
        LabeledField(label) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                field
                if let error {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    @ViewBuilder
    private var field: some View {
        if !isEnabled {
            FieldValueLabel(text: value, placeholder: placeholder, isEnabled: false)
                .accessibilityElement(children: .combine)
                .accessibilityLabel(label)
                .accessibilityValue(value ?? placeholder)
        } else if let blockedMessage {
            Button {
                messages.show(.key(blockedMessage), kind: .error)
            } label: {
                FieldValueLabel(text: value, placeholder: placeholder)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
            .accessibilityValue(value ?? placeholder)
        } else {
            NavigationLink {
                MultiChoiceListScreen(
                    title: listTitle,
                    options: options,
                    selectedIDs: selectedIDs,
                    emptyTitle: emptyTitle,
                    onDone: onDone
                )
            } label: {
                FieldValueLabel(text: value, placeholder: placeholder)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
            .accessibilityValue(value ?? placeholder)
        }
    }
}

/// A searchable list with a tick box on every row, and "Continue" to keep what is ticked
/// (Flutter's common list in its multiple choice form).
struct MultiChoiceListScreen: View {
    let title: String
    let options: [OptionChoice]
    let emptyTitle: String
    let onDone: ([String]) -> Void

    @State private var selection: [String]
    @State private var query: String = ""

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(
        title: String,
        options: [OptionChoice],
        selectedIDs: [String],
        emptyTitle: String,
        onDone: @escaping ([String]) -> Void
    ) {
        self.title = title
        self.options = options
        self.emptyTitle = emptyTitle
        self.onDone = onDone
        _selection = State(initialValue: selectedIDs)
    }

    var body: some View {
        List {
            ForEach(results) { (option: OptionChoice) in
                Button {
                    toggle(option.id)
                } label: {
                    row(option)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selection.contains(option.id) ? .isSelected : [])
            }
        }
        .listStyle(.plain)
        .overlay {
            if results.isEmpty {
                EmptyStateView(title: emptyTitle)
            }
        }
        .searchable(
            text: $query,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: Text(localizer(.search))
        )
        .autocorrectionDisabled()
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(title: localizer(.continueLabel), systemImage: "checkmark") {
                onDone(options.map(\.id).filter { (id: String) in selection.contains(id) })
                dismiss()
            }
        }
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private var results: [OptionChoice] {
        let needle: String = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !needle.isEmpty else { return options }
        return options.filter { (option: OptionChoice) in
            option.label.localizedCaseInsensitiveContains(needle)
        }
    }

    private func toggle(_ id: String) {
        if let index = selection.firstIndex(of: id) {
            selection.remove(at: index)
        } else {
            selection.append(id)
        }
    }

    private func row(_ option: OptionChoice) -> some View {
        let isSelected: Bool = selection.contains(option.id)
        return HStack(spacing: MahamSpacing.medium) {
            Image(systemName: isSelected ? "checkmark.square.fill" : "square")
                .font(MahamFont.heading)
                .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                .accessibilityHidden(true)
            Text(option.label)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(minHeight: MahamSize.control)
        .contentShape(Rectangle())
    }
}

/// A time of day picked with the system's wheel. Until a time is chosen the field shows
/// its placeholder; the first tap starts at the time now in the company's zone.
struct OptionalTimeField: View {
    let label: String
    let time: ShiftTime?
    let placeholder: String
    let clock: CompanyClock
    var isEnabled: Bool = true
    var blockedMessage: LKey? = nil
    var error: String? = nil
    let onPick: (ShiftTime) -> Void

    @Environment(MessageCenter.self) private var messages

    var body: some View {
        LabeledField(label) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                field
                if let error {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    @ViewBuilder
    private var field: some View {
        if let time, isEnabled {
            DatePicker(label, selection: selection(from: time), displayedComponents: .hourAndMinute)
                .labelsHidden()
                .environment(\.timeZone, ShiftTime.pickerTimeZone)
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(minHeight: MahamSize.control)
                .padding(.horizontal, MahamSpacing.small)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        } else {
            Button {
                if let blockedMessage {
                    messages.show(.key(blockedMessage), kind: .error)
                } else if isEnabled {
                    onPick(ShiftTime.current(in: clock))
                }
            } label: {
                FieldValueLabel(text: time?.twelveHourText, placeholder: placeholder, systemImage: "clock", isEnabled: isEnabled)
            }
            .buttonStyle(.plain)
            .disabled(!isEnabled && blockedMessage == nil)
            .accessibilityLabel(label)
            .accessibilityValue(time?.twelveHourText ?? placeholder)
        }
    }

    private func selection(from time: ShiftTime) -> Binding<Date> {
        Binding(
            get: { time.pickerDate },
            set: { (date: Date) in onPick(ShiftTime(pickerDate: date)) }
        )
    }
}

/// The access denied state of a screen that is a bottom bar destination for some accounts
/// and pushed for others: "Go back" only where there is somewhere to go back to.
struct PlanningAccessDenied: View {
    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if navigation.path(for: navigation.selection).isEmpty {
            AccessDeniedView()
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}
