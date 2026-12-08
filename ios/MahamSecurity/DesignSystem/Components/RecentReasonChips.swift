import MahamFeatures
import SwiftUI

/// The last reasons this person typed to reject a request, as one-tap choices above the
/// reason field: a tap puts the reason in the field, where it can still be changed. The one
/// that matches the field shows as chosen, with a tick. Nothing shows while there are none.
///
/// Each choice is at least 48 points tall and full width, and a long reason wraps between
/// words instead of being cut.
///
/// ```swift
/// RecentReasonChips(reasons: model.recentReasons, text: $model.reason)
/// ```
struct RecentReasonChips: View {
    let reasons: [String]
    @Binding var text: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if !reasons.isEmpty {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(localizer(.rejectRecentReasons))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityAddTraits(.isHeader)
                ForEach(reasons, id: \.self) { (reason: String) in
                    choice(reason)
                }
            }
        }
    }

    private func choice(_ reason: String) -> some View {
        let isChosen: Bool = reason == text.trimmingCharacters(in: .whitespacesAndNewlines)
        return Button {
            text = reason
        } label: {
            HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                if isChosen {
                    Image(systemName: "checkmark")
                        .font(.system(size: MahamIconSize.listRow, weight: .semibold))
                        .accessibilityHidden(true)
                }
                Text(reason)
                    .font(MahamFont.bodyStrong)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .foregroundStyle(isChosen ? MahamColor.onBrand : MahamColor.textPrimary)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: .infinity, minHeight: MahamSize.chip, alignment: .leading)
            .background(
                isChosen ? MahamColor.brand : MahamColor.surfaceMuted,
                in: RoundedRectangle.mahamRounded(MahamRadius.medium)
            )
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(isChosen ? Color.clear : MahamColor.outlineStrong.opacity(0.4), lineWidth: 1)
            }
            .contentShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}
