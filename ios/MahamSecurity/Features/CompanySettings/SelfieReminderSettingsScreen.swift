import MahamCore
import MahamFeatures
import SwiftUI

/// "Selfie Reminder Settings": whether employees are asked for selfies during a shift, how
/// often and how long they have, for the company and for sites that differ from it.
/// Without the update key the screen is shown read only and has no "Save" button.
struct SelfieReminderSettingsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SelfieReminderSettingsModel?

    var body: some View {
        Group {
            if let model {
                SelfieReminderSettingsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.selfieReminderSettings))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSelfieReminderSettingsModel()
            }
        }
    }
}

private struct SelfieReminderSettingsContent: View {
    let model: SelfieReminderSettingsModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canView {
            LoadPhaseView(model.phase, retry: retry) {
                SelfieReminderSettingsForm(model: model)
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct SelfieReminderSettingsForm: View {
    let model: SelfieReminderSettingsModel

    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        MahamScreen(spacing: MahamSpacing.normal) {
            SelfieCompanyCard(model: model)
            SelfieSiteOverridesCard(model: model, onRemove: askToRemove)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            if model.canUpdate {
                MahamButton(localizer(.save), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    KeyboardControl.dismiss()
                    Task {
                        await model.save()
                    }
                }
                .disabled(!model.canSave)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
        .mahamConfirmation($confirmation)
    }

    private func askToRemove(_ siteID: String) {
        KeyboardControl.dismiss()
        confirmation = ConfirmationRequest(
            title: localizer(.deleteSiteOverride),
            message: localizer(.confirmDeleteSiteOverride),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            model.removeOverride(siteID: siteID)
        }
    }
}

/// "Company Default Settings": the switch and, while it is on, the four numbers.
private struct SelfieCompanyCard: View {
    let model: SelfieReminderSettingsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.companyDefaultSettings))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Divider()
                SettingSwitchRow(
                    title: localizer(.enableSelfieReminders),
                    note: localizer(.enableSelfieRemindersDesc),
                    isOn: Binding(
                        get: { model.isEnabled },
                        set: { (isOn: Bool) in model.setEnabled(isOn) }
                    )
                )
                .disabled(!model.canUpdate)
                if model.isEnabled {
                    ForEach(SelfieReminderField.allCases) { (field: SelfieReminderField) in
                        SelfieNumberField(
                            field: field,
                            text: Binding(
                                get: { model.companyValue(of: field) },
                                set: { (text: String) in model.setCompanyValue(text, of: field) }
                            ),
                            error: localizer.text(model.companyError(for: field))
                        )
                        .disabled(!model.canUpdate)
                    }
                }
            }
        }
    }
}

/// "Site Override Settings": the site picker and a card for each site that differs.
private struct SelfieSiteOverridesCard: View {
    let model: SelfieReminderSettingsModel
    let onRemove: (String) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(localizer(.siteOverrideSettings))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    Text(localizer(.siteOverrideSettingsDesc))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if model.canUpdate {
                    sitePicker
                }
                if model.rows.isEmpty {
                    emptyState
                } else {
                    ForEach(model.rows) { (row: SelfieSiteOverrideRow) in
                        SelfieSiteOverrideCard(model: model, row: row, onRemove: onRemove)
                    }
                }
            }
        }
    }

    private var sitePicker: some View {
        NavigationLink {
            OptionListScreen(
                title: localizer(.selectSite),
                options: model.availableSites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.name ?? "") },
                selectedID: nil,
                emptyTitle: localizer(.noDataFound)
            ) { (id: String?) in
                if let id {
                    model.addOverride(siteID: id)
                }
            }
        } label: {
            FieldValueLabel(text: nil, placeholder: localizer(.selectSite), systemImage: "plus.circle")
        }
        .buttonStyle(.plain)
    }

    private var emptyState: some View {
        VStack(spacing: MahamSpacing.small) {
            Image(systemName: "building.2")
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            Text(localizer(.noSiteOverridesConfigured))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
            Text(localizer(.allSitesUseCompanyDefault))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity)
        .padding(.vertical, MahamSpacing.medium)
        .accessibilityElement(children: .combine)
    }
}

/// One site's own settings: its name, "Remove", the switch and, while it is on, the four
/// numbers.
private struct SelfieSiteOverrideCard: View {
    let model: SelfieReminderSettingsModel
    let row: SelfieSiteOverrideRow
    let onRemove: (String) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            HStack(spacing: MahamSpacing.small) {
                Image(systemName: "building.2")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.brandText)
                    .frame(width: MahamSize.avatarSmall, height: MahamSize.avatarSmall)
                    .background(MahamColor.brand.opacity(0.12), in: Circle())
                    .accessibilityHidden(true)
                Text(row.siteName ?? localizer(.unknownSite))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityAddTraits(.isHeader)
            }
            if model.canUpdate {
                MahamButton(localizer(.remove), systemImage: "trash", kind: .secondary, role: .destructive) {
                    onRemove(row.siteID)
                }
            }
            SettingSwitchRow(
                title: localizer(.enableSelfieReminders),
                note: localizer(.enableSelfieRemindersDesc),
                isOn: Binding(
                    get: { row.isEnabled },
                    set: { (isOn: Bool) in model.setSiteEnabled(isOn, siteID: row.siteID) }
                )
            )
            .disabled(!model.canUpdate)
            if row.isEnabled {
                ForEach(SelfieReminderField.allCases) { (field: SelfieReminderField) in
                    SelfieNumberField(
                        field: field,
                        text: Binding(
                            get: { model.siteValue(of: field, siteID: row.siteID) },
                            set: { (text: String) in model.setSiteValue(text, of: field, siteID: row.siteID) }
                        ),
                        error: localizer.text(model.siteError(for: field, siteID: row.siteID))
                    )
                    .disabled(!model.canUpdate)
                }
            }
        }
        .padding(MahamSpacing.medium)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
    }
}

/// One number of the settings, with what it does under it.
private struct SelfieNumberField: View {
    let field: SelfieReminderField
    let text: Binding<String>
    let error: String?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamTextField(
            localizer(field.title),
            text: text,
            helper: localizer(field.note),
            error: error
        )
        .keyboardType(.numberPad)
    }
}
