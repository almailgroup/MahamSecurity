import MahamFeatures
import SwiftUI

/// The rows of a menu in one card: plain rows, groups that open in place to show their
/// children, and the two special rows of Settings (the two-factor switch and "Change
/// Theme"). The profile menu and each section of the settings menu are drawn with it.
///
/// ```swift
/// MenuCard(entries: model.entries) { (entry: MenuEntry) in
///     if let action = entry.action { model.select(action) }
/// }
/// ```
///
/// What a tap does is the caller's business; the card only keeps which groups are open.
struct MenuCard<ThemeDetail: View>: View {
    private let entries: [MenuEntry]
    private let isThemeExpanded: Bool
    private let onSelect: (MenuEntry) -> Void
    private let themeDetail: ThemeDetail

    @State private var openGroups: Set<String> = []

    /// - Parameters:
    ///   - isThemeExpanded: Whether the "Change Theme" row shows `themeDetail` under it.
    ///   - themeDetail: The appearance choices.
    init(
        entries: [MenuEntry],
        isThemeExpanded: Bool,
        onSelect: @escaping (MenuEntry) -> Void,
        @ViewBuilder themeDetail: () -> ThemeDetail
    ) {
        self.entries = entries
        self.isThemeExpanded = isThemeExpanded
        self.onSelect = onSelect
        self.themeDetail = themeDetail()
    }

    var body: some View {
        MahamCard(padding: 0) {
            VStack(spacing: 0) {
                ForEach(entries) { (entry: MenuEntry) in
                    row(for: entry)
                    if entry.id != entries.last?.id {
                        MahamRowDivider()
                            .padding(.leading, MahamSpacing.normal)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func row(for entry: MenuEntry) -> some View {
        switch entry.content {
        case .action:
            MenuLinkRow(entry: entry) {
                onSelect(entry)
            }
        case .group(let children):
            MenuGroupRow(
                entry: entry,
                children: children,
                isOpen: openGroups.contains(entry.id),
                onToggle: { toggle(entry.id) },
                onSelect: onSelect
            )
        case .twoFactorSwitch(let isOn):
            MenuSwitchRow(entry: entry, isOn: isOn) {
                onSelect(entry)
            }
        case .themeOptions:
            MenuDisclosureRow(entry: entry, isOpen: isThemeExpanded) {
                onSelect(entry)
            }
            if isThemeExpanded {
                themeDetail
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.bottom, MahamSpacing.normal)
            }
        }
    }

    private func toggle(_ id: String) {
        if openGroups.contains(id) {
            openGroups.remove(id)
        } else {
            openGroups.insert(id)
        }
    }
}

extension MenuCard where ThemeDetail == EmptyView {
    /// A menu without the "Change Theme" row.
    init(entries: [MenuEntry], onSelect: @escaping (MenuEntry) -> Void) {
        self.init(entries: entries, isThemeExpanded: false, onSelect: onSelect, themeDetail: { EmptyView() })
    }
}

/// A row that opens a screen or asks a question.
private struct MenuLinkRow: View {
    let entry: MenuEntry
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            MahamListRow(
                localizer.title(entry.title),
                systemImage: entry.icon?.symbolName,
                badge: BadgeCount.text(for: entry.badge ?? 0),
                // Only a row that leads to a screen points onward.
                showsChevron: entry.route != nil
            )
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
    }
}

/// A row that opens in place: its own line, with an arrow that turns when it is open.
private struct MenuDisclosureRow: View {
    let entry: MenuEntry
    let isOpen: Bool
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            MahamListRow(
                localizer.title(entry.title),
                systemImage: entry.icon?.symbolName,
                badge: BadgeCount.text(for: entry.badge ?? 0),
                showsChevron: false
            ) {
                Image(systemName: "chevron.down")
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .rotationEffect(Angle.degrees(isOpen ? 180 : 0))
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOpen ? .isSelected : [])
    }
}

/// A group and, while it is open, its children, each marked with a bullet.
private struct MenuGroupRow: View {
    let entry: MenuEntry
    let children: [MenuEntry]
    let isOpen: Bool
    let onToggle: () -> Void
    let onSelect: (MenuEntry) -> Void

    var body: some View {
        MenuDisclosureRow(entry: entry, isOpen: isOpen, action: onToggle)
        if isOpen {
            ForEach(children) { (child: MenuEntry) in
                MenuChildRow(entry: child) {
                    onSelect(child)
                }
            }
        }
    }
}

private struct MenuChildRow: View {
    let entry: MenuEntry
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.medium) {
                Circle()
                    .fill(MahamColor.textSecondary)
                    .frame(width: 6, height: 6)
                    .frame(width: 28)
                    .accessibilityHidden(true)
                Text(localizer.title(entry.title))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: MahamSpacing.small)
                if let badge = BadgeCount.text(for: entry.badge ?? 0) {
                    CountBadge(badge)
                }
                Image(systemName: "chevron.forward")
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
            .padding(.horizontal, MahamSpacing.normal)
        }
        .buttonStyle(.plain)
    }
}

/// The two-factor row. The switch shows what the profile says and does not move by
/// itself: the whole row is one button that starts turning two-factor on or off.
private struct MenuSwitchRow: View {
    let entry: MenuEntry
    let isOn: Bool
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            MahamListRow(
                localizer.title(entry.title),
                systemImage: entry.icon?.symbolName,
                showsChevron: false
            ) {
                Toggle("", isOn: Binding.constant(isOn))
                    .labelsHidden()
                    .allowsHitTesting(false)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
    }
}

extension Localizer {
    /// A menu title: one catalog string, or several joined by a space.
    func title(_ title: MenuTitle) -> String {
        title.words
            .map { (key: LKey) -> String in text(key, arguments: []) }
            .joined(separator: " ")
    }
}

extension MenuIcon {
    /// The SF Symbol that stands for the Flutter app's icon of the same name.
    var symbolName: String {
        switch self {
        case .home: return "house"
        case .calendar: return "calendar"
        case .leave: return "calendar.badge.minus"
        case .visitorLog: return "person.text.rectangle"
        case .sos: return "sos.circle.fill"
        case .notification: return "bell"
        case .instruction: return "doc.text"
        case .pay: return "banknote"
        case .note: return "note.text"
        case .shift: return "clock.arrow.2.circlepath"
        case .logout: return "rectangle.portrait.and.arrow.right"
        case .multiPerson: return "person.2"
        case .site: return "building.2"
        case .task: return "checklist"
        case .privacyPolicy: return "hand.raised"
        case .deleteAccount: return "person.crop.circle.badge.xmark"
        case .profile: return "person.crop.circle"
        case .info: return "info.circle"
        case .camera: return "camera"
        case .uploadDocument: return "shippingbox"
        case .chat: return "bubble.left.and.bubble.right"
        case .language: return "globe"
        case .security: return "lock"
        case .theme: return "paintpalette"
        case .support: return "headphones"
        case .legal: return "building.columns"
        case .setting: return "gearshape"
        case .email: return "envelope"
        case .more: return "ellipsis.circle"
        }
    }
}
