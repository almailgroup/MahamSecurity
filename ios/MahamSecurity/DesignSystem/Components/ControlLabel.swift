import MahamFeatures
import SwiftUI

/// The words of a control, with an optional symbol before them: the label of every
/// button, chip and segmented choice. It follows the owner's rule for clear controls:
///
/// - the words are semibold, 18 points (`.regular`) or 17 (`.compact`) at the default
///   text size, and grow with the text size up to one and a half times that;
/// - the first letter is a capital where the language has letter case ("Read more");
/// - the words stay on one line when they fit, otherwise they wrap between two words onto
///   a second line, and a word that still does not fit shrinks a little (to 80%) instead
///   of breaking; a label is never cut with an ellipsis;
/// - the symbol is 85% of the size of the words, in their weight, centred on their first
///   line.
///
/// Its colour comes from the control (`foregroundStyle`). Screens do not use it directly:
/// `MahamButton`, `MahamIconButton`, `MahamChip` and the toolbar items draw their words
/// with it.
///
/// Its ideal width is the width of the words on one line, which is what `MahamButtonRow`
/// measures to decide whether buttons fit side by side.
struct MahamControlLabel: View {
    private let title: String
    private let systemImage: String?
    private let text: MahamControlText

    @Environment(\.locale) private var locale
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    init(_ title: String, systemImage: String? = nil, text: MahamControlText = .regular) {
        self.title = title
        self.systemImage = systemImage
        self.text = text
    }

    var body: some View {
        let words: String = ControlLabel.sentenceCase(title, locale: locale)
        let splits: [ControlLabelLines] = ControlLabel.twoLineSplits(of: words)
        return candidates(words: words, splits: splits)
    }

    /// The ways to show the label, in the order of the rule; the first that fits the width
    /// is shown, and the last one when none does.
    @ViewBuilder
    private func candidates(words: String, splits: [ControlLabelLines]) -> some View {
        if let even: ControlLabelLines = splits.first {
            ViewThatFits(in: .horizontal) {
                withSymbol(oneLine(words, shrinks: false))
                withSymbol(twoLines(even, shrinks: false))
                withSymbol(twoLines(Self.second(of: splits), shrinks: false))
                withSymbol(twoLines(even, shrinks: true))
            }
        } else {
            ViewThatFits(in: .horizontal) {
                withSymbol(oneLine(words, shrinks: false))
                withSymbol(oneLine(words, shrinks: true))
            }
        }
    }

    /// The next most even split, or the most even one when there is no other.
    private static func second(of splits: [ControlLabelLines]) -> ControlLabelLines {
        splits.count > 1 ? splits[1] : splits[0]
    }

    private func withSymbol<Words: View>(_ words: Words) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
            if let systemImage {
                symbol(systemImage)
            }
            words
        }
    }

    /// A symbol sits on the words' baseline; it is smaller than the words, so it is lifted
    /// by half the difference of the two cap heights to be centred on the first line.
    private func symbol(_ name: String) -> some View {
        let lift: CGFloat = (metrics.labelSize(text) - metrics.symbolSize(besideLabel: text)) * Self.capHeightShare / 2
        return Image(systemName: name)
            .font(metrics.symbolFont(besideLabel: text))
            .alignmentGuide(.firstTextBaseline) { (dimensions: ViewDimensions) -> CGFloat in
                dimensions[.firstTextBaseline] + lift
            }
            .accessibilityHidden(true)
    }

    /// One line: at its full size, or shrinking to 80% when it is the last way left.
    private func oneLine(_ line: String, shrinks: Bool) -> some View {
        Text(line)
            .font(metrics.labelFont(text))
            .lineLimit(1)
            .minimumScaleFactor(shrinks ? CGFloat(ControlTextScaling.minimumWordScale) : 1)
            .fixedSize(horizontal: !shrinks, vertical: false)
    }

    private func twoLines(_ lines: ControlLabelLines, shrinks: Bool) -> some View {
        VStack(alignment: .center, spacing: 0) {
            oneLine(lines.first, shrinks: shrinks)
            oneLine(lines.second, shrinks: shrinks)
        }
    }

    private var metrics: MahamControlMetrics {
        MahamControlMetrics(textScale: textScale)
    }

    /// The cap height of the system font as a share of its size.
    private static let capHeightShare: CGFloat = 0.7
}

/// How the buttons of a `MahamButtonRow` share the row while they sit side by side.
enum MahamButtonRowArrangement {
    /// The buttons fill the row: each is as wide as its words on one line, and the space
    /// left over is shared out equally.
    case fill
    /// Each button is as wide as its words; the first sits at the leading edge and the
    /// others at the trailing edge, apart from it. For a safe action and a destructive one
    /// in one row, such as "Read more" and "Delete".
    case apart
}

/// A row of buttons that sit side by side only while the words of every one of them fit
/// on one line at their full size. As soon as one would wrap or shrink, they stack one
/// under the other, full width, 12 points apart. Use it for every row of two or more
/// buttons: card actions, the bottom of a form, the choices of a segmented control.
///
/// ```swift
/// MahamButtonRow {
///     MahamButton(localizer(.edit), systemImage: "pencil", kind: .secondary, size: .compact) { model.edit() }
///     MahamButton(localizer(.view), systemImage: "eye", kind: .secondary, size: .compact) { model.view() }
/// }
/// ```
struct MahamButtonRow<Content: View>: View {
    private let arrangement: MahamButtonRowArrangement
    private let content: Content

    init(arrangement: MahamButtonRowArrangement = .fill, @ViewBuilder content: () -> Content) {
        self.arrangement = arrangement
        self.content = content()
    }

    var body: some View {
        MahamButtonRowLayout(spacing: MahamSpacing.betweenButtons, arrangement: arrangement) {
            content
        }
    }
}

/// The layout of `MahamButtonRow`. A button's ideal width is the width of its words on
/// one line (see `MahamControlLabel`), so the row compares the sum of the ideal widths
/// with the width it is given. Side by side, every button is given at least its ideal
/// width and so keeps its words on one line; stacked, every button is given the full
/// width. Positions are worked out left to right; SwiftUI mirrors them in right-to-left
/// languages.
struct MahamButtonRowLayout: Layout {
    let spacing: CGFloat
    let arrangement: MahamButtonRowArrangement

    /// Rounding can make words that fit exactly measure a fraction of a point too wide.
    private static let tolerance: CGFloat = 0.5

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard !subviews.isEmpty else { return CGSize.zero }
        let ideals: [CGFloat] = idealWidths(of: subviews)
        let rowWidth: CGFloat = sideBySideWidth(ideals)
        let available: CGFloat = finiteWidth(proposal.width) ?? rowWidth
        if rowWidth <= available + Self.tolerance {
            let widths: [CGFloat] = rowWidths(ideals, available: available)
            return CGSize(width: available, height: rowHeight(of: subviews, widths: widths))
        }
        return CGSize(width: available, height: stackedHeight(of: subviews, width: available))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        let ideals: [CGFloat] = idealWidths(of: subviews)
        if sideBySideWidth(ideals) <= bounds.width + Self.tolerance {
            placeSideBySide(in: bounds, subviews: subviews, ideals: ideals)
        } else {
            placeStacked(in: bounds, subviews: subviews)
        }
    }

    private func idealWidths(of subviews: Subviews) -> [CGFloat] {
        subviews.map { (subview: LayoutSubview) -> CGFloat in
            subview.sizeThatFits(ProposedViewSize.unspecified).width
        }
    }

    private func sideBySideWidth(_ ideals: [CGFloat]) -> CGFloat {
        ideals.reduce(0, +) + spacing * CGFloat(max(ideals.count - 1, 0))
    }

    private func finiteWidth(_ width: CGFloat?) -> CGFloat? {
        guard let width, width.isFinite else { return nil }
        return width
    }

    /// The width of each button side by side: its ideal width, plus an equal share of the
    /// space left over when the buttons fill the row.
    private func rowWidths(_ ideals: [CGFloat], available: CGFloat) -> [CGFloat] {
        guard arrangement == .fill, !ideals.isEmpty else { return ideals }
        let extra: CGFloat = max(available - sideBySideWidth(ideals), 0) / CGFloat(ideals.count)
        return ideals.map { (ideal: CGFloat) -> CGFloat in ideal + extra }
    }

    private func rowHeight(of subviews: Subviews, widths: [CGFloat]) -> CGFloat {
        var height: CGFloat = 0
        for (subview, width) in zip(subviews, widths) {
            let size: CGSize = subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
            height = max(height, size.height)
        }
        return height
    }

    private func stackedHeight(of subviews: Subviews, width: CGFloat) -> CGFloat {
        var height: CGFloat = spacing * CGFloat(max(subviews.count - 1, 0))
        for subview in subviews {
            height += subview.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
        }
        return height
    }

    private func placeSideBySide(in bounds: CGRect, subviews: Subviews, ideals: [CGFloat]) {
        let widths: [CGFloat] = rowWidths(ideals, available: bounds.width)
        var x: CGFloat = bounds.minX
        if arrangement == .apart, widths.count > 1 {
            // The first button at the leading edge, the others together at the trailing edge.
            let trailing: [CGFloat] = Array(widths.dropFirst())
            let trailingStart: CGFloat = bounds.maxX - sideBySideWidth(trailing)
            place(subviews[0], width: widths[0], x: x, in: bounds)
            x = trailingStart
            for index in 1..<subviews.count {
                place(subviews[index], width: widths[index], x: x, in: bounds)
                x += widths[index] + spacing
            }
            return
        }
        for index in 0..<subviews.count {
            place(subviews[index], width: widths[index], x: x, in: bounds)
            x += widths[index] + spacing
        }
    }

    private func place(_ subview: LayoutSubview, width: CGFloat, x: CGFloat, in bounds: CGRect) {
        subview.place(
            at: CGPoint(x: x, y: bounds.midY),
            anchor: UnitPoint.leading,
            proposal: ProposedViewSize(width: width, height: nil)
        )
    }

    private func placeStacked(in bounds: CGRect, subviews: Subviews) {
        var y: CGFloat = bounds.minY
        let proposal: ProposedViewSize = ProposedViewSize(width: bounds.width, height: nil)
        for subview in subviews {
            let height: CGFloat = subview.sizeThatFits(proposal).height
            subview.place(at: CGPoint(x: bounds.minX, y: y), anchor: UnitPoint.topLeading, proposal: proposal)
            y += height + spacing
        }
    }
}
