import MahamCore
import MahamFeatures
import SwiftUI

// The controls the shift, instruction, schedule and availability screens share. The
// buttons they use (`BottomActionButton`, `ListFilterButton`) live in the design system.

/// A label with the mark of a field that must be filled in.
func planningRequired(_ text: String) -> String {
    text + " *"
}

/// A field that opens a list to choose one value from. While `blockedMessage` is set the
/// field says why it cannot be chosen yet instead of opening. `hint` is shown under the
/// field, for example why a locked field cannot be chosen yet.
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
    var hint: String? = nil
    /// One option, chosen already: the value reads as fixed text with nothing to open.
    var isFixed: Bool = false
    let onSelect: (String) -> Void

    @Environment(MessageCenter.self) private var messages

    var body: some View {
        LabeledField(label) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                field
                if let error {
                    FieldErrorText(text: error)
                }
                if let hint {
                    FieldHintText(text: hint)
                }
            }
        }
    }

    @ViewBuilder
    private var field: some View {
        if isFixed, let value {
            FixedFieldValue(text: value)
                .accessibilityLabel(label)
                .accessibilityValue(value)
        } else if !isEnabled {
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
    var hint: String? = nil
    let onDone: ([String]) -> Void

    @Environment(MessageCenter.self) private var messages

    var body: some View {
        LabeledField(label) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                field
                if let error {
                    FieldErrorText(text: error)
                }
                if let hint {
                    FieldHintText(text: hint)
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

/// A line under a field that says why it cannot be used yet, always visible rather than
/// shown only after a tap.
struct FieldHintText: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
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
        CheckboxRowLabel(title: option.label, isChecked: selection.contains(option.id))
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
            MahamDatePickerField(label, date: time.pickerDate, kind: .time, timeZone: ShiftTime.pickerTimeZone) { (chosen: Date) in
                onPick(ShiftTime(pickerDate: chosen))
            }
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
