import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Role" and "Edit Role": the role's name and the permissions it gives, grouped by
/// module, with a tick for all of them and one for each module of more than one.
struct RoleFormScreen: View {
    let arguments: RoleFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: RoleFormModel?

    var body: some View {
        Group {
            if let model {
                RoleFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editRole : .addRole))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeRoleFormModel(arguments: arguments)
            }
        }
    }
}

private struct RoleFormContent: View {
    let model: RoleFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                RoleFormBody(model: model)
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

private struct RoleFormBody: View {
    let model: RoleFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen(spacing: MahamSpacing.large) {
            MahamTextField(
                localizer(.roleName),
                text: roleName,
                prompt: localizer(.pleaseEnterRoleName),
                error: localizer.text(model.nameError)
            )
            .textInputAutocapitalization(.words)
            .formField(RoleFormField.name)
            if let permissionsError = localizer.text(model.permissionsError) {
                FieldErrorText(text: permissionsError)
                    .formField(RoleFormField.permissions)
            }
            if model.showsPermissions {
                MahamCard(padding: MahamSpacing.medium) {
                    Button {
                        model.toggleAll()
                    } label: {
                        CheckboxRowLabel(title: localizer(.selectAllPermission), isChecked: model.isAllSelected)
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(model.isAllSelected ? .isSelected : [])
                }
                ForEach(model.groups) { (group: PermissionGroup) in
                    PermissionGroupCard(model: model, group: group)
                }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                KeyboardControl.dismiss()
                Task {
                    await model.save()
                }
            }
            .disabled(!model.isSaveAvailable)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
    }

    private var roleName: Binding<String> {
        Binding(
            get: { model.roleName },
            set: { (text: String) in model.setRoleName(text) }
        )
    }
}

/// One module: its name, ticked as a whole when it holds more than one permission, and a
/// tick row for each permission.
private struct PermissionGroupCard: View {
    let model: RoleFormModel
    let group: PermissionGroup

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: 0) {
                heading
                ForEach(group.permissions) { (permission: PermissionChoice) in
                    MahamRowDivider()
                    Button {
                        model.toggle(permission)
                    } label: {
                        CheckboxRowLabel(title: permission.showName, isChecked: model.isSelected(permission))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(model.isSelected(permission) ? .isSelected : [])
                }
            }
        }
    }

    @ViewBuilder
    private var heading: some View {
        if model.hasModuleToggle(group) {
            let isChecked: Bool = model.isModuleSelected(group)
            Button {
                model.toggleModule(group)
            } label: {
                HStack(spacing: MahamSpacing.medium) {
                    MahamRowSymbol(isChecked ? "checkmark.square.fill" : "square", tint: isChecked ? MahamColor.brandText : MahamColor.textSecondary)
                    Text(group.name)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .multilineTextAlignment(.leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(minHeight: MahamSize.listRow)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(.isHeader)
            .accessibilityAddTraits(isChecked ? .isSelected : [])
        } else {
            Text(group.name)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, minHeight: MahamSize.listRow, alignment: .leading)
                .accessibilityAddTraits(.isHeader)
        }
    }
}
