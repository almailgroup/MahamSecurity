import MahamFeatures
import SwiftUI

/// A person's picture in a circle. While the picture loads, when it fails, or when there
/// is none, the person's initials are shown instead; a name without letters gives the
/// person symbol.
///
/// ```swift
/// AvatarView(name: user.name, imageURL: imageURL, size: MahamSize.avatarLarge)
/// ```
///
/// The picture is fetched with a plain request, without the session token. Pass a URL
/// that can be read that way (a public or pre-signed address).
struct AvatarView: View {
    private let name: String
    private let imageURL: URL?
    private let size: CGFloat

    /// Lets the avatar grow with the text size, up to a point, so it keeps its proportion
    /// to the name beside it.
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 1

    init(name: String, imageURL: URL? = nil, size: CGFloat = MahamSize.avatar) {
        self.name = name
        self.imageURL = imageURL
        self.size = size
    }

    var body: some View {
        content
            .frame(width: diameter, height: diameter)
            .background(MahamColor.surfaceMuted)
            .clipShape(Circle())
            .overlay {
                Circle().strokeBorder(MahamColor.outline, lineWidth: 1)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(name)
            .accessibilityAddTraits(.isImage)
    }

    @ViewBuilder
    private var content: some View {
        if let imageURL {
            AsyncImage(url: imageURL) { (phase: AsyncImagePhase) in
                if let image = phase.image {
                    image
                        .resizable()
                        .scaledToFill()
                } else {
                    placeholder
                }
            }
        } else {
            placeholder
        }
    }

    @ViewBuilder
    private var placeholder: some View {
        let initials: String = PersonInitials.of(name)
        if initials.isEmpty {
            Image(systemName: "person.fill")
                .font(.system(size: diameter * 0.45))
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            Text(initials)
                .font(.system(size: diameter * 0.38, weight: .semibold))
                .foregroundStyle(MahamColor.brand)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
        }
    }

    private var diameter: CGFloat {
        size * min(max(textScale, 1), 1.4)
    }
}
