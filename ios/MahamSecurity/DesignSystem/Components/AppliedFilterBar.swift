import MahamFeatures
import SwiftUI

/// The filter a list is narrowed to, said above the list: the filter symbol with its words
/// ("Pending"), and a "Clear" button that removes it. A list opened from a count ("Leave
/// 3") opens on that count's filter, and this says why it holds only part of the list.
/// The same bar as on Android.
struct AppliedFilterBar: View {
    let title: String
    let clear: () -> Void

    @Environment(Localizer.self) private var localizer
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        MahamButtonRow(arrangement: .apart) {
            HStack(spacing: MahamSpacing.small) {
                Image(systemName: "line.3.horizontal.decrease.circle.fill")
                    .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.listRow))
                    .foregroundStyle(MahamColor.brandText)
                    .accessibilityHidden(true)
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(minHeight: MahamSize.compactControl)
            .accessibilityElement(children: .combine)
            .accessibilityLabel(localizer(.filter) + ", " + title)
            MahamButton(localizer(.clear), systemImage: "xmark.circle", kind: .secondary, size: .compact, action: clear)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.small)
        .frame(maxWidth: .infinity)
    }
}
