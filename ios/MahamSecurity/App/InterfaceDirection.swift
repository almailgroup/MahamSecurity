import MahamFeatures
import SwiftUI
import UIKit

/// Makes the UIKit parts of the interface follow the app's language.
///
/// SwiftUI content mirrors through the `layoutDirection` environment value that
/// `SettingsScope` sets. The bars, the back-swipe edge and the text fields are UIKit views
/// underneath, and those take their direction from the device language unless told
/// otherwise. The appearance proxy tells every view created from now on; `SettingsScope`
/// rebuilds the hierarchy when the direction flips so that the existing ones follow too.
/// `Localizer.selectLanguage` calls this before the language changes, so the rebuilt views
/// already see the new direction.
@MainActor
enum InterfaceDirection {
    static func apply(for language: AppLanguage) {
        let attribute: UISemanticContentAttribute = language.isRightToLeft ? .forceRightToLeft : .forceLeftToRight
        UIView.appearance().semanticContentAttribute = attribute
    }
}

/// Applies the device-level settings to everything inside it: the shared stores, the
/// language's locale and reading direction, the light or dark appearance and the brand
/// tint in the chosen accent. It wraps the root of the app, and because the values travel through the
/// environment they reach sheets and pushed screens as well.
struct SettingsScope<Content: View>: View {
    private let settings: DeviceSettings
    private let content: Content

    init(_ settings: DeviceSettings, @ViewBuilder content: () -> Content) {
        self.settings = settings
        self.content = content()
    }

    var body: some View {
        let language: AppLanguage = settings.language.language
        content
            // Text changes in place when the language changes. A change of reading
            // direction also rebuilds the views, because UIKit bars only pick their
            // direction when they are created. Tab and route state live in
            // `NavigationState`, so the user stays where they were.
            .id(language.isRightToLeft)
            .environment(\.locale, Locale(identifier: language.code))
            .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
            .environment(settings.theme)
            .environment(settings.localizer)
            .preferredColorScheme(colorScheme)
            .tint(MahamColor.brand)
            // The colour tokens read the accent from the palette, not from the store.
            .onChange(of: settings.theme.accent) { _, newAccent in
                MahamColor.palette.accent = newAccent
            }
    }

    private var colorScheme: ColorScheme? {
        switch settings.theme.mode.prefersDark {
        case .some(true): return .dark
        case .some(false): return .light
        case .none: return nil
        }
    }
}
