import MahamFeatures
import SwiftUI

/// A label and its value on one line, such as "Email: tower@example.com", with an
/// optional symbol in front. At the accessibility text sizes the value moves under the
/// label so that neither is squeezed. A phone number or an address may carry its one-tap
/// action ("Call", "View on map"), drawn under the line.
struct InfoRow: View {
    private let label: String
    private let value: String
    private let systemImage: String?
    private let link: ContactLink?

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    init(_ label: String, value: String, systemImage: String? = nil, link: ContactLink? = nil) {
        self.label = label
        self.value = value
        self.systemImage = systemImage
        self.link = link
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            line
            if let link {
                ContactLinkButton(link: link)
            }
        }
    }

    private var line: some View {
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

/// What a phone number or an address offers: to dial it, or to see it on the map.
struct ContactLink {
    enum Kind {
        case call
        case map
    }

    let kind: Kind
    let url: URL

    /// "Call", for a number with enough digits to dial.
    static func call(_ number: String?) -> ContactLink? {
        ContactLinks.call(number).map { (url: URL) -> ContactLink in ContactLink(kind: .call, url: url) }
    }

    /// "View on map", for a position the model turned into a link.
    static func map(_ url: URL?) -> ContactLink? {
        url.map { (url: URL) -> ContactLink in ContactLink(kind: .map, url: url) }
    }
}

/// "Call" or "View on map": a compact secondary button that opens the phone or Maps.
struct ContactLinkButton: View {
    let link: ContactLink

    @Environment(\.openURL) private var openURL
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamButton(
            localizer(link.kind == .call ? .contactCall : .siteLocationViewOnMap),
            systemImage: link.kind == .call ? "phone" : "map",
            kind: .secondary,
            size: .compact
        ) {
            openURL(link.url)
        }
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
