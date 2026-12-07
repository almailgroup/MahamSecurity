import MahamFeatures
import SwiftUI

/// One selectable choice in a capsule, at least 48 points tall: a filter tab, a status
/// chip that can be tapped. The selected chip is filled with the brand colour and carries a
/// tick, so the state does not rest on colour alone.
///
/// ```swift
/// MahamChip(localizer(.pending), badge: "3", isSelected: tab == .pending) { tab = .pending }
/// ```
struct MahamChip: View {
    private let title: String
    private let badge: String?
    private let isSelected: Bool
    private let fillsWidth: Bool
    private let action: () -> Void

    init(
        _ title: String,
        badge: String? = nil,
        isSelected: Bool,
        fillsWidth: Bool = false,
        action: @escaping () -> Void
    ) {
        self.title = title
        self.badge = badge
        self.isSelected = isSelected
        self.fillsWidth = fillsWidth
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.small) {
                if isSelected {
                    Image(systemName: "checkmark")
                        .accessibilityHidden(true)
                }
                Text(title)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                if let badge {
                    CountBadge(badge)
                }
            }
            .font(MahamFont.button)
            .dynamicTypeSize(DynamicTypeSize.large...)
            .foregroundStyle(isSelected ? MahamColor.onBrand : MahamColor.textPrimary)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: fillsWidth ? .infinity : nil, minHeight: MahamSize.chip)
            .background(isSelected ? MahamColor.brand : MahamColor.surfaceMuted, in: Capsule())
            .overlay {
                Capsule()
                    .strokeBorder(isSelected ? Color.clear : MahamColor.outlineStrong.opacity(0.4), lineWidth: 1)
            }
            .contentShape(Capsule())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// A row of chips that scrolls sideways when the titles do not fit: the tabs of a list.
///
/// ```swift
/// MahamChipBar(tabs: LeaveTab.allCases, selection: model.tab, title: { localizer($0.title) }, onSelect: { model.select($0) })
/// ```
struct MahamChipBar<Tab: Hashable>: View {
    let tabs: [Tab]
    let selection: Tab
    let title: (Tab) -> String
    var badge: (Tab) -> String? = { _ in nil }
    let onSelect: (Tab) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.betweenButtons) {
                ForEach(tabs, id: \.self) { (tab: Tab) in
                    MahamChip(title(tab), badge: badge(tab), isSelected: tab == selection) {
                        onSelect(tab)
                    }
                }
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
    }
}

/// A choice of one value out of a few, in place of the system's segmented control, whose
/// segments are only 32 points tall. Each choice is a chip at least 48 points tall; they
/// sit side by side while their words fit on one line and stack otherwise, so nothing is
/// ever cut at the large text sizes or in a long translation.
///
/// ```swift
/// MahamSegmentedPicker(localizer(.status), selection: $status, options: ActiveStatusFilter.allCases) { (option: ActiveStatusFilter) in
///     localizer(option.title)
/// }
/// ```
struct MahamSegmentedPicker<Value: Hashable>: View {
    private let title: String
    @Binding private var selection: Value
    private let options: [Value]
    private let label: (Value) -> String

    init(
        _ title: String,
        selection: Binding<Value>,
        options: [Value],
        label: @escaping (Value) -> String
    ) {
        self.title = title
        self._selection = selection
        self.options = options
        self.label = label
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.betweenButtons) {
                chips
            }
            VStack(spacing: MahamSpacing.betweenButtons) {
                chips
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
    }

    private var chips: some View {
        ForEach(options, id: \.self) { (option: Value) in
            MahamChip(label(option), isSelected: option == selection, fillsWidth: true) {
                selection = option
            }
        }
    }
}

/// A switch that is hit together with its label: the whole row, at least 64 points tall,
/// turns it on and off. VoiceOver reads it as an ordinary switch.
///
/// ```swift
/// Toggle(localizer(.hasVehicle), isOn: $hasVehicle)
///     .toggleStyle(MahamSwitchToggleStyle())
/// ```
struct MahamSwitchToggleStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button {
            configuration.isOn.toggle()
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                configuration.label
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Toggle("", isOn: configuration.$isOn)
                    .toggleStyle(.switch)
                    .labelsHidden()
                    .tint(MahamColor.brand)
                    .allowsHitTesting(false)
            }
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) {
                configuration.label
            }
            .toggleStyle(.switch)
        }
    }
}

/// A tick box that is hit together with its label: the whole row, at least 64 points tall,
/// ticks and unticks it. VoiceOver reads it as a switch.
///
/// ```swift
/// Toggle(localizer(.selectAll), isOn: allDays)
///     .toggleStyle(MahamCheckboxToggleStyle())
/// ```
struct MahamCheckboxToggleStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button {
            configuration.isOn.toggle()
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                Image(systemName: configuration.isOn ? "checkmark.square.fill" : "square")
                    .font(MahamFont.heading)
                    .foregroundStyle(configuration.isOn ? MahamColor.brandText : MahamColor.textSecondary)
                configuration.label
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) {
                configuration.label
            }
            .toggleStyle(.switch)
        }
    }
}

/// The tick box of a row that is itself a button, such as one choice of a multiple choice
/// list: the box and the words, at least 64 points tall and tappable across the row.
struct CheckboxRowLabel: View {
    let title: String
    let isChecked: Bool

    var body: some View {
        HStack(spacing: MahamSpacing.medium) {
            Image(systemName: isChecked ? "checkmark.square.fill" : "square")
                .font(MahamFont.heading)
                .foregroundStyle(isChecked ? MahamColor.brandText : MahamColor.textSecondary)
                .accessibilityHidden(true)
            Text(title)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }
}

/// A choice of one value out of a list, in a field the shape of a text field that opens a
/// menu. In place of the system's menu picker, which is only as big as its words: here the
/// whole field, at least 56 points tall, is the button.
///
/// ```swift
/// MahamMenuPicker(localizer(.status), selection: $filters.status, options: [nil] + statuses) { (status: Int?) in
///     status.map { localizer(title(of: $0)) } ?? localizer(.all)
/// }
/// ```
struct MahamMenuPicker<Value: Hashable>: View {
    private let title: String
    @Binding private var selection: Value
    private let options: [Value]
    private let label: (Value) -> String

    init(
        _ title: String,
        selection: Binding<Value>,
        options: [Value],
        label: @escaping (Value) -> String
    ) {
        self.title = title
        self._selection = selection
        self.options = options
        self.label = label
    }

    var body: some View {
        Menu {
            Picker(title, selection: $selection) {
                ForEach(options, id: \.self) { (option: Value) in
                    Text(label(option)).tag(option)
                }
            }
        } label: {
            FieldValueLabel(text: label(selection), placeholder: title, systemImage: "chevron.up.chevron.down")
        }
        .accessibilityLabel(title)
        .accessibilityValue(label(selection))
    }
}
