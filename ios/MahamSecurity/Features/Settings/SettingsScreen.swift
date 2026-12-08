import MahamFeatures
import SwiftUI

/// The Settings destination: the account, then the three sections of the settings menu.
///
/// Which rows an account sees is `SettingsMenuModel`'s decision. The row at the top, which
/// opens the profile menu, has no counterpart in the Flutter app, where the avatar on Home
/// does that.
struct SettingsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let model: SettingsMenuModel = app.settingsMenu
        MahamScreen(spacing: MahamSpacing.large) {
            if let account = model.account {
                AccountRow(
                    account: account,
                    imageURL: app.configuration.mediaURL(forPath: account.imagePath),
                    action: { model.openProfile() }
                )
            }
            ForEach(model.sections) { (section: SettingsSection) in
                SettingsSectionView(section: section, model: model)
            }
        }
        .navigationTitle(localizer(.settings))
        .task {
            await model.refresh()
        }
        .sheet(item: disableTwoFactor(in: model)) { (disable: DisableTwoFactorModel) in
            DisableTwoFactorSheet(model: disable) {
                model.closeDisableTwoFactor()
            }
        }
    }

    /// The open dialog. Closing the sheet in any way tells the model.
    private func disableTwoFactor(in model: SettingsMenuModel) -> Binding<DisableTwoFactorModel?> {
        Binding(
            get: { model.disableTwoFactor },
            set: { (dialog: DisableTwoFactorModel?) in
                if dialog == nil {
                    model.closeDisableTwoFactor()
                }
            }
        )
    }
}

private struct SettingsSectionView: View {
    let section: SettingsSection
    let model: SettingsMenuModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            MahamSectionHeader(localizer(section.title))
            MenuCard(
                entries: section.entries,
                isThemeExpanded: model.isThemeExpanded,
                onSelect: { (entry: MenuEntry) in model.select(entry) },
                themeDetail: { ThemeOptionsView() }
            )
        }
    }
}

/// Who is signed in. Tapping it opens the profile menu.
private struct AccountRow: View {
    let account: ProfileHeader
    let imageURL: URL?
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            MahamCard {
                HStack(spacing: MahamSpacing.medium) {
                    AvatarView(name: account.name, imageURL: imageURL, size: MahamSize.avatar)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(account.name)
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                        if let label = account.accountTypeLabel {
                            Text(localizer(label))
                                .font(MahamFont.caption)
                                .foregroundStyle(MahamColor.textSecondary)
                        }
                    }
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: MahamSpacing.small)
                    Image(systemName: "chevron.forward")
                        .font(MahamFont.caption.weight(.semibold))
                        .foregroundStyle(MahamColor.textSecondary)
                        .accessibilityHidden(true)
                }
            }
        }
        .buttonStyle(.plain)
    }
}

/// What "Change Theme" opens: the four accent colours and the appearance.
private struct ThemeOptionsView: View {
    @Environment(ThemeStore.self) private var theme
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            HStack(spacing: MahamSpacing.medium) {
                ForEach(ThemeAccent.allCases) { (accent: ThemeAccent) in
                    AccentSwatch(
                        accent: accent,
                        name: localizer(accent.name),
                        isSelected: accent == theme.accent,
                        action: { theme.select(accent) }
                    )
                }
            }
            ThemePicker()
        }
    }
}

private struct AccentSwatch: View {
    let accent: ThemeAccent
    let name: String
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            RoundedRectangle.mahamRounded(MahamRadius.small)
                .fill(MahamColor.swatch(of: accent))
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                .overlay {
                    if isSelected {
                        // A fixed size: the swatch does not grow with the text size.
                        Image(systemName: "checkmark")
                            .font(.system(size: MahamIconSize.iconButton, weight: .semibold))
                            .foregroundStyle(MahamColor.onSwatch(of: accent))
                    }
                }
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.small)
                        .strokeBorder(MahamColor.outline, lineWidth: 1)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(name)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// The dialog that turns two-factor authentication off: one code of the authenticator
/// app. It closes by its own button or when the server has turned two-factor off, not by
/// being swiped away.
private struct DisableTwoFactorSheet: View {
    let model: DisableTwoFactorModel
    let onClose: () -> Void

    /// What the field shows. The model keeps digits only; when it drops something that
    /// was typed or pasted, the field is set back to what the model kept.
    @State private var typed: String = ""

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.disable2faAuthentication)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                MahamTextField(
                    localizer(.enterVerificationCode),
                    text: $typed,
                    error: localizer.text(model.codeError)
                )
                .keyboardType(.asciiCapableNumberPad)
                .textContentType(.oneTimeCode)
                .formField(DisableTwoFactorField.code)
                MahamButton(localizer(.disable), systemImage: "xmark", size: .key, role: .destructive, isLoading: model.isSubmitting) {
                    submit()
                }
                .disabled(!model.isSubmitAvailable)
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled()
        // The root view's banner is behind the sheet.
        .messageBanner()
        .onChange(of: typed) { _, newValue in
            model.code = newValue
            if model.code != newValue {
                typed = model.code
            }
        }
        .onChange(of: model.isCompleted) { _, isCompleted in
            if isCompleted {
                onClose()
            }
        }
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.submit()
        }
    }
}
