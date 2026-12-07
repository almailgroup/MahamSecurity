import SwiftUI

/// One row of a menu or a list inside a card: an optional leading symbol, a title with an
/// optional subtitle, and on the trailing side a value, a count badge, a custom control
/// or the chevron of a row that opens something.
///
/// ```swift
/// Button { navigation.push(.language) } label: {
///     MahamListRow(localizer(.language), systemImage: "globe", value: localizer.language.nativeName)
/// }
/// .buttonStyle(.plain)
///
/// Toggle(localizer(.darkMode), isOn: $isDark)
///     .toggleStyle(MahamSwitchToggleStyle())   // a switch row hit together with its label
///
/// MahamListRow(localizer(.darkMode), systemImage: "moon", showsChevron: false) {
///     Toggle("", isOn: $isDark).labelsHidden()
/// }
/// ```
///
/// The row is at least 64 points tall and its whole area takes the tap, not only the
/// words. It has no tap handling of its own: wrap it in a `Button` or a `NavigationLink`.
/// Separate rows of one card with `MahamRowDivider()`.
struct MahamListRow<Trailing: View>: View {
    private let title: String
    private let subtitle: String?
    private let systemImage: String?
    private let value: String?
    private let badge: String?
    private let showsChevron: Bool
    private let trailing: Trailing

    init(
        _ title: String,
        subtitle: String? = nil,
        systemImage: String? = nil,
        value: String? = nil,
        badge: String? = nil,
        showsChevron: Bool = true,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.subtitle = subtitle
        self.systemImage = systemImage
        self.value = value
        self.badge = badge
        self.showsChevron = showsChevron
        self.trailing = trailing()
    }

    var body: some View {
        HStack(spacing: MahamSpacing.medium) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.brand)
                    .frame(width: 28)
                    .accessibilityHidden(true)
            }
            titles
            Spacer(minLength: MahamSpacing.small)
            if let value {
                Text(value)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.trailing)
            }
            if let badge {
                CountBadge(badge)
            }
            trailing
            if showsChevron {
                // "chevron.forward" points the right way in right-to-left languages.
                Image(systemName: "chevron.forward")
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
        }
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }

    private var titles: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
            if let subtitle {
                Text(subtitle)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
    }
}

extension MahamListRow where Trailing == EmptyView {
    init(
        _ title: String,
        subtitle: String? = nil,
        systemImage: String? = nil,
        value: String? = nil,
        badge: String? = nil,
        showsChevron: Bool = true
    ) {
        self.init(
            title,
            subtitle: subtitle,
            systemImage: systemImage,
            value: value,
            badge: badge,
            showsChevron: showsChevron,
            trailing: { EmptyView() }
        )
    }
}

/// The hairline between two rows of one card.
struct MahamRowDivider: View {
    var body: some View {
        Rectangle()
            .fill(MahamColor.outline)
            .frame(height: 1)
            .accessibilityHidden(true)
    }
}

/// A count in a pill, for a menu row or a bell. Build the text with
/// `BadgeCount.text(for:)`, which hides zero and caps at 99+.
struct CountBadge: View {
    private let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        Text(text)
            .font(MahamFont.caption.weight(.semibold))
            .monospacedDigit()
            .foregroundStyle(Color.white)
            .padding(.horizontal, MahamSpacing.small)
            .padding(.vertical, 2)
            .frame(minWidth: 22)
            .background(MahamColor.error, in: Capsule())
    }
}

/// The heading above a card or a group of rows, with an optional action on the trailing
/// side such as "See all", drawn as a tinted button that is easy to find and to hit.
struct MahamSectionHeader: View {
    private let title: String
    private let actionTitle: String?
    private let action: (() -> Void)?

    init(_ title: String, actionTitle: String? = nil, action: (() -> Void)? = nil) {
        self.title = title
        self.actionTitle = actionTitle
        self.action = action
    }

    var body: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            Text(title)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: MahamSpacing.small)
            if let actionTitle, let action {
                MahamButton(actionTitle, kind: .text, action: action)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A short status in a pill: "Pending", "Approved", "Checked in". The tone adds a
/// coloured dot and a tinted fill; the text itself stays in the primary text colour so it
/// is readable in both appearances and never relies on colour alone.
struct StatusChip: View {
    private let text: String
    private let tone: StatusTone
    private let systemImage: String?

    init(_ text: String, tone: StatusTone = .neutral, systemImage: String? = nil) {
        self.text = text
        self.tone = tone
        self.systemImage = systemImage
    }

    var body: some View {
        HStack(spacing: MahamSpacing.xSmall + 2) {
            if let systemImage {
                Image(systemName: systemImage)
                    .foregroundStyle(tone.color)
                    .accessibilityHidden(true)
            } else {
                Circle()
                    .fill(tone.color)
                    .frame(width: 8, height: 8)
                    .accessibilityHidden(true)
            }
            Text(text)
                .foregroundStyle(MahamColor.textPrimary)
        }
        .font(MahamFont.caption.weight(.medium))
        .padding(.horizontal, MahamSpacing.xMedium)
        .padding(.vertical, MahamSpacing.xSmall + 1)
        .background(tone.color.opacity(0.16), in: Capsule())
        .overlay {
            Capsule().strokeBorder(tone.color.opacity(0.35), lineWidth: 1)
        }
    }
}
