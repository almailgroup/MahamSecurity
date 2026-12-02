import SwiftUI

/// A label and its value on one line, such as "Email: tower@example.com", with an
/// optional symbol in front. At the accessibility text sizes the value moves under the
/// label so that neither is squeezed.
struct InfoRow: View {
    private let label: String
    private let value: String
    private let systemImage: String?

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    init(_ label: String, value: String, systemImage: String? = nil) {
        self.label = label
        self.value = value
        self.systemImage = systemImage
    }

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 2) {
                    title
                    valueText
                }
            } else {
                HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                    title
                        .frame(minWidth: 80, alignment: .leading)
                    valueText
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var title: some View {
        HStack(spacing: MahamSpacing.xSmall) {
            if let systemImage {
                Image(systemName: systemImage)
                    .foregroundStyle(MahamColor.brand)
                    .accessibilityHidden(true)
            }
            Text(label + ":")
                .foregroundStyle(MahamColor.textSecondary)
        }
        .font(MahamFont.caption)
    }

    private var valueText: some View {
        Text(value.isEmpty ? " " : value)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.textPrimary)
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// The heading of a card: a symbol and a title, with a hairline under it.
struct CardHeading: View {
    private let title: String
    private let systemImage: String

    init(_ title: String, systemImage: String) {
        self.title = title
        self.systemImage = systemImage
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Label {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
            } icon: {
                Image(systemName: systemImage)
                    .foregroundStyle(MahamColor.brand)
            }
            .accessibilityAddTraits(.isHeader)
            MahamRowDivider()
        }
    }
}
