import MahamFeatures
import SwiftUI

/// A card of choices of which one is selected, marked with a checkmark. The language and
/// appearance pickers are built on it; it works at every text size because each choice
/// has a row of its own, at least 64 points tall and tappable across its width.
struct SelectionCard<Option: Identifiable & Equatable>: View {
    private let options: [Option]
    private let selection: Option
    private let title: (Option) -> String
    private let systemImage: (Option) -> String?
    private let onSelect: (Option) -> Void

    init(
        options: [Option],
        selection: Option,
        title: @escaping (Option) -> String,
        systemImage: @escaping (Option) -> String? = { _ in nil },
        onSelect: @escaping (Option) -> Void
    ) {
        self.options = options
        self.selection = selection
        self.title = title
        self.systemImage = systemImage
        self.onSelect = onSelect
    }

    var body: some View {
        MahamCard(padding: 0) {
            VStack(spacing: 0) {
                ForEach(options) { (option: Option) in
                    optionRow(option)
                    if option != options.last {
                        MahamRowDivider()
                            .padding(.leading, MahamSpacing.normal)
                    }
                }
            }
        }
    }

    private func optionRow(_ option: Option) -> some View {
        let isSelected: Bool = option == selection
        return Button {
            onSelect(option)
        } label: {
            MahamListRow(title(option), systemImage: systemImage(option), showsChevron: false) {
                Image(systemName: "checkmark")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.brand)
                    .opacity(isSelected ? 1 : 0)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// The four languages, each under its own name. Choosing one changes the whole app at
/// once: text, reading direction and the `lang` header of the next request.
///
/// ```swift
/// LanguagePicker()                                   // before sign-in
/// LanguagePicker { language in model.save(language) } // Settings: also save to the profile
/// ```
struct LanguagePicker: View {
    private let onSelect: ((AppLanguage) -> Void)?

    @Environment(Localizer.self) private var localizer

    /// - Parameter onSelect: Called after the language has been applied on the device.
    init(onSelect: ((AppLanguage) -> Void)? = nil) {
        self.onSelect = onSelect
    }

    var body: some View {
        SelectionCard(
            options: AppLanguage.allCases,
            selection: localizer.language,
            title: { (language: AppLanguage) in language.nativeName },
            onSelect: { (language: AppLanguage) in
                localizer.selectLanguage(language)
                onSelect?(language)
            }
        )
    }
}

/// Light, dark, or the same as the device. The choice is applied at once and kept on the
/// device.
struct ThemePicker: View {
    @Environment(ThemeStore.self) private var theme
    @Environment(Localizer.self) private var localizer

    var body: some View {
        SelectionCard(
            options: ThemeMode.allCases,
            selection: theme.mode,
            title: { (mode: ThemeMode) in localizer(Self.title(of: mode)) },
            systemImage: { (mode: ThemeMode) in Self.symbol(of: mode) },
            onSelect: { (mode: ThemeMode) in theme.select(mode) }
        )
    }

    private static func title(of mode: ThemeMode) -> LKey {
        switch mode {
        case .light: return .lightMode
        case .dark: return .darkMode
        case .system: return .themeFollowsDevice
        }
    }

    private static func symbol(of mode: ThemeMode) -> String {
        switch mode {
        case .light: return "sun.max"
        case .dark: return "moon"
        case .system: return "iphone"
        }
    }
}

/// A small floating control that shows the current language and opens the language and
/// appearance pickers in a sheet. For screens outside the main shell, where Settings
/// cannot be reached: the signed-out screens.
struct LanguageMenuButton: View {
    @State private var showsPickers: Bool = false

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button {
            showsPickers = true
        } label: {
            HStack(spacing: MahamSpacing.small) {
                Image(systemName: "globe")
                Text(localizer.language.nativeName)
            }
            .font(MahamFont.button)
            .dynamicTypeSize(DynamicTypeSize.large...)
            .foregroundStyle(MahamColor.textPrimary)
            .padding(.horizontal, MahamSpacing.normal)
            .frame(minHeight: MahamSize.minimumTapTarget)
            .mahamGlass(interactive: true)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(.changeLanguage))
        .accessibilityValue(localizer.language.nativeName)
        .sheet(isPresented: $showsPickers) {
            MahamSheet(localizer(.language)) {
                VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                    // A language of the other reading direction rebuilds the screen
                    // underneath and takes this sheet with it, so the sheet closes on
                    // every choice to behave the same for all four languages.
                    LanguagePicker { (_: AppLanguage) in
                        showsPickers = false
                    }
                    MahamSectionHeader(localizer(.changeTheme))
                    ThemePicker()
                }
            }
        }
    }
}
