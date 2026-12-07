import MahamFeatures
import SwiftUI

/// The intro of a device's first launch: three pictures to swipe through, each with a
/// title and a few words, the language choice, "Skip", and a button that moves on and
/// finally opens sign-in.
struct IntroView: View {
    let model: IntroModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        GeometryReader { (proxy: GeometryProxy) in
            VStack(spacing: 0) {
                topBar
                IntroPager(model: model)
                IntroPanel(model: model, textHeight: proxy.size.height * IntroLayout.textShare)
            }
        }
        .background { MahamBackground() }
    }

    private var topBar: some View {
        HStack(spacing: MahamSpacing.medium) {
            LanguageMenuButton()
            Spacer(minLength: MahamSpacing.small)
            if model.showsSkip {
                MahamButton(localizer(.skip), kind: .text) {
                    model.skip()
                }
            }
        }
        .frame(minHeight: MahamSize.minimumTapTarget)
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.small)
    }
}

private enum IntroLayout {
    /// The part of the screen's height given to the title and text of a page. Longer text,
    /// or larger type, scrolls inside it, so the button below never leaves the screen.
    static let textShare: CGFloat = 0.24

    /// The asset catalog name of a page's picture.
    static func artworkName(for page: IntroPage) -> String {
        "IntroPage\(page.id + 1)"
    }
}

/// The pictures, one per page, swiped sideways.
private struct IntroPager: View {
    @Bindable var model: IntroModel

    var body: some View {
        TabView(selection: $model.pageIndex) {
            ForEach(model.pages) { (page: IntroPage) in
                Image(decorative: IntroLayout.artworkName(for: page))
                    .resizable()
                    .scaledToFit()
                    .padding(.horizontal, MahamSpacing.xLarge)
                    .padding(.top, MahamSpacing.normal)
                    .tag(page.id)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
    }
}

/// The lower part: the words of the visible page, the page dots and the button.
private struct IntroPanel: View {
    let model: IntroModel
    let textHeight: CGFloat

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.large) {
            ScrollView {
                pageText
            }
            .frame(height: textHeight)
            PageDots(count: model.pages.count, selected: model.pageIndex)
            MahamButton(localizer(model.primaryActionTitle), systemImage: "arrow.forward", size: .key) {
                withAnimation(.easeInOut(duration: 0.3)) {
                    model.advance()
                }
            }
        }
        .padding(MahamSpacing.large)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
        .background {
            panelShape
                .fill(MahamColor.surface)
                .ignoresSafeArea(edges: .bottom)
        }
    }

    private var pageText: some View {
        VStack(spacing: MahamSpacing.medium) {
            Text(localizer(model.page.title))
                .font(MahamFont.title)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(localizer(model.page.subtitle))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity)
    }

    private var panelShape: UnevenRoundedRectangle {
        UnevenRoundedRectangle(
            topLeadingRadius: MahamRadius.xLarge,
            bottomLeadingRadius: 0,
            bottomTrailingRadius: 0,
            topTrailingRadius: MahamRadius.xLarge,
            style: .continuous
        )
    }
}

/// One dot per page; the visible page's dot is wider.
private struct PageDots: View {
    let count: Int
    let selected: Int

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            ForEach(0..<count, id: \.self) { (index: Int) in
                Capsule()
                    .fill(index == selected ? MahamColor.brand : MahamColor.outlineStrong.opacity(0.4))
                    .frame(width: index == selected ? MahamSpacing.large : MahamSpacing.small, height: MahamSpacing.small)
            }
        }
        .animation(.easeInOut(duration: 0.2), value: selected)
        .accessibilityHidden(true)
    }
}
