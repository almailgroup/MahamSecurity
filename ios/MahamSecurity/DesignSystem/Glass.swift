import SwiftUI

// The only file that may call an iOS 26 API. Everything here has two paths: Liquid Glass
// on iOS 26 and later, and a system material with a hairline border on iOS 17 and 18.
//
// Glass is for controls that float above content. Content itself (cards, rows) is solid,
// glass never sits on glass, and a screen has at most one tinted glass control.

// MARK: - Floating controls

extension View {
    /// Puts a floating control on glass: the check-in control, the SOS button, a floating
    /// filter bar. Apply it to the control's padded label.
    ///
    /// - Parameters:
    ///   - shape: The control's outline.
    ///   - tint: Brand tint for the main action, red for SOS, green for "checked in"; nil
    ///     for plain glass.
    ///   - interactive: Whether the glass reacts to touch. Use it on buttons.
    func mahamGlass<S: Shape>(in shape: S, tint: Color? = nil, interactive: Bool = false) -> some View {
        modifier(MahamGlassModifier(shape: shape, tint: tint, interactive: interactive))
    }

    /// Glass in a capsule, the usual shape of a floating control.
    func mahamGlass(tint: Color? = nil, interactive: Bool = false) -> some View {
        modifier(MahamGlassModifier(shape: Capsule(), tint: tint, interactive: interactive))
    }
}

private struct MahamGlassModifier<S: Shape>: ViewModifier {
    let shape: S
    let tint: Color?
    let interactive: Bool

    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content.glassEffect(glass, in: shape)
        } else {
            content.background { MaterialBackdrop(shape: shape, tint: tint) }
        }
    }

    @available(iOS 26.0, *)
    private var glass: Glass {
        var effect: Glass = Glass.regular
        if let tint {
            effect = effect.tint(tint)
        }
        if interactive {
            effect = effect.interactive()
        }
        return effect
    }
}

/// What stands in for glass before iOS 26: a blurred material, the tint when there is
/// one, and a hairline that keeps the control's edge visible over any content.
private struct MaterialBackdrop<S: Shape>: View {
    let shape: S
    let tint: Color?

    var body: some View {
        ZStack {
            shape.fill(Material.regular)
            if let tint {
                shape.fill(tint.opacity(0.85))
            }
            shape.stroke(MahamColor.outline, lineWidth: 1)
        }
    }
}

/// Wraps glass controls that sit close together, so that on iOS 26 they are drawn as one
/// piece of glass and merge and separate smoothly. Before iOS 26 it only groups them.
struct MahamGlassGroup<Content: View>: View {
    private let spacing: CGFloat?
    private let content: Content

    init(spacing: CGFloat? = nil, @ViewBuilder content: () -> Content) {
        self.spacing = spacing
        self.content = content()
    }

    var body: some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) {
                content
            }
        } else {
            content
        }
    }
}

// MARK: - Buttons

extension View {
    /// The style of the one main action on a screen: prominent glass on iOS 26, a filled
    /// capsule before. Apply it to a `Button`; `MahamButton` does this for you and also
    /// colours the label, which should be `MahamColor.onBrand` on the brand tint.
    func mahamPrimaryButtonStyle(tint: Color = MahamColor.brand) -> some View {
        modifier(MahamPrimaryButtonStyleModifier(tint: tint))
    }

    /// The style of every other action: clear glass on iOS 26, a soft tinted capsule
    /// before.
    func mahamSecondaryButtonStyle() -> some View {
        modifier(MahamSecondaryButtonStyleModifier())
    }
}

private struct MahamPrimaryButtonStyleModifier: ViewModifier {
    let tint: Color

    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content
                .buttonStyle(.glassProminent)
                .buttonBorderShape(.capsule)
                .controlSize(.large)
                .tint(tint)
        } else {
            content
                .buttonStyle(.borderedProminent)
                .buttonBorderShape(.capsule)
                .controlSize(.large)
                .tint(tint)
        }
    }
}

private struct MahamSecondaryButtonStyleModifier: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            // Untinted: a screen has at most one tinted glass control, and that is the
            // primary action.
            content
                .buttonStyle(.glass)
                .buttonBorderShape(.capsule)
                .controlSize(.large)
        } else {
            content
                .buttonStyle(.bordered)
                .buttonBorderShape(.capsule)
                .controlSize(.large)
                .tint(MahamColor.brand)
        }
    }
}

// MARK: - Bars

extension View {
    /// Lets the tab bar shrink out of the way while the user scrolls down a list, as
    /// iOS 26 apps do. Apply it to the `TabView`. Before iOS 26 the bar stays as it is.
    func mahamTabBarMinimizesOnScroll() -> some View {
        modifier(MahamTabBarMinimizeModifier())
    }
}

private struct MahamTabBarMinimizeModifier: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content.tabBarMinimizeBehavior(.onScrollDown)
        } else {
            content
        }
    }
}

extension View {
    /// Places a control on glass above the tab bar while `isShown` is true: the running
    /// shift timer. Apply it to the `TabView`. Before iOS 26 there is no such place and
    /// nothing is shown.
    func mahamTabAccessory<Accessory: View>(
        isShown: Bool,
        @ViewBuilder accessory: () -> Accessory
    ) -> some View {
        modifier(MahamTabAccessoryModifier(isShown: isShown, accessory: accessory()))
    }
}

private struct MahamTabAccessoryModifier<Accessory: View>: ViewModifier {
    let isShown: Bool
    let accessory: Accessory

    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            if isShown {
                content.tabViewBottomAccessory {
                    accessory
                }
            } else {
                content
            }
        } else {
            content
        }
    }
}

// MARK: - Content surfaces

/// The soft brand gradient behind scrolling content. It gives the glass of the bars and
/// of floating controls something to refract, and gives solid cards a ground to stand on.
///
/// Use it as a background that reaches under the bars:
/// `ScrollView { ... }.background { MahamBackground() }`.
struct MahamBackground: View {
    var body: some View {
        LinearGradient(
            colors: [MahamColor.backgroundTop, MahamColor.backgroundBottom],
            startPoint: .top,
            endPoint: .bottom
        )
        .ignoresSafeArea()
    }
}

/// A solid surface for content: a block of rows, a summary, a form section. Cards are
/// never glass.
struct MahamCard<Content: View>: View {
    private let padding: CGFloat
    private let content: Content

    init(padding: CGFloat = MahamSpacing.normal, @ViewBuilder content: () -> Content) {
        self.padding = padding
        self.content = content()
    }

    var body: some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
            .overlay {
                // The hairline keeps a card's edge visible in dark mode, where surface
                // and background are close.
                RoundedRectangle.mahamRounded(MahamRadius.normal)
                    .strokeBorder(MahamColor.outline, lineWidth: 1)
            }
    }
}
