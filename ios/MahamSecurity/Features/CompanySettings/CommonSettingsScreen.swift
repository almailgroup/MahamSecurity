import MahamCore
import MahamFeatures
import SwiftUI

/// "Common Setting": the company's allowances, thresholds and reminder intervals in
/// minutes, and two switches for employees. Without the update key the form is shown
/// read only and has no "Save" button.
struct CommonSettingsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: CommonSettingsModel?

    var body: some View {
        Group {
            if let model {
                CommonSettingsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.commonSetting))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeCommonSettingsModel()
            }
        }
    }
}

private struct CommonSettingsContent: View {
    let model: CommonSettingsModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canView {
            LoadPhaseView(model.phase, retry: retry) {
                CommonSettingsForm(model: model)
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

private struct CommonSettingsForm: View {
    let model: CommonSettingsModel

    @Environment(Localizer.self) private var localizer
    @State private var asksApplyTo: Bool = false

    var body: some View {
        MahamScreen(spacing: MahamSpacing.normal) {
            ForEach(CommonSettingField.allCases) { (field: CommonSettingField) in
                CommonSettingNumberField(model: model, field: field)
                    .formField(field)
            }
            SettingSwitchCard(
                title: localizer(.allowEmployeesToReturnAssets),
                note: localizer(.allowEmployeesToReturnAssetsNote),
                isOn: Binding(
                    get: { model.guardAssetReturnEnabled },
                    set: { (isOn: Bool) in model.setAssetReturn(isOn) }
                )
            )
            .disabled(!model.canUpdate)
            SettingSwitchCard(
                title: localizer(.showLeavePolicyToEmployees),
                note: localizer(.showLeavePolicyToEmployeesNote),
                isOn: Binding(
                    get: { model.guardLeavePolicyVisible },
                    set: { (isOn: Bool) in model.setLeavePolicyVisible(isOn) }
                )
            )
            .disabled(!model.canUpdate)
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            if model.canUpdate {
                MahamButton(localizer(.save), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    KeyboardControl.dismiss()
                    guard model.checkBeforeSaving() else { return }
                    if model.asksWhoAssetReturnAppliesTo {
                        asksApplyTo = true
                    } else {
                        save(applyToAll: false)
                    }
                }
                .disabled(!model.isSaveAvailable)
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
        .mahamDialog(
            localizer.text(model.assetReturnQuestion.title) ?? "",
            isPresented: $asksApplyTo,
            message: localizer.composed(model.assetReturnQuestion.message),
            actions: [
                MahamDialogAction(localizer(.allEmployees), kind: .primary) { save(applyToAll: true) },
                MahamDialogAction(localizer(.newEmployeesOnly), kind: .secondary) { save(applyToAll: false) },
                MahamDialogAction.cancel(),
            ]
        )
    }

    private func save(applyToAll: Bool) {
        Task {
            await model.save(applyToAll: applyToAll)
        }
    }
}

/// One minute field: its title, the number, and what it does.
private struct CommonSettingNumberField: View {
    let model: CommonSettingsModel
    let field: CommonSettingField

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamTextField(
            localizer(field.title),
            text: Binding(
                get: { model.value(of: field) },
                set: { (text: String) in model.setValue(text, of: field) }
            ),
            prompt: field.prompt.map { (key: LKey) in localizer(key) },
            helper: field.note.map { (key: LKey) in localizer(key) },
            error: localizer.text(model.error(for: field))
        )
        .keyboardType(.numberPad)
        .disabled(!model.canUpdate)
    }
}

/// A setting that is on or off, on a card of its own.
struct SettingSwitchCard: View {
    let title: String
    let note: String?
    @Binding var isOn: Bool

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            SettingSwitchRow(title: title, note: note, isOn: $isOn)
        }
    }
}

/// A setting that is on or off: its title and what it does, with the switch. The whole
/// row, at least 64 points tall, turns it.
struct SettingSwitchRow: View {
    let title: String
    let note: String?
    @Binding var isOn: Bool

    var body: some View {
        Toggle(isOn: $isOn) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                if let note {
                    Text(note)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .toggleStyle(MahamSwitchToggleStyle())
    }
}
