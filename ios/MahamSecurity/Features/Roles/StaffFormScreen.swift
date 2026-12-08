import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Member" and "Edit Member": a staff account's name, email address, mobile number,
/// password (new accounts only) and role.
struct StaffFormScreen: View {
    let arguments: StaffFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: StaffFormModel?

    var body: some View {
        Group {
            if let model {
                StaffFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editSupervisor : .addSupervisor))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeStaffFormModel(arguments: arguments)
            }
        }
    }
}

private struct StaffFormContent: View {
    let model: StaffFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                StaffFormBody(model: model)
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

private struct StaffFormBody: View {
    @Bindable var model: StaffFormModel

    @Environment(Localizer.self) private var localizer
    @State private var choosesCountry: Bool = false

    var body: some View {
        MahamScreen(spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.fullName),
                text: $model.name,
                prompt: localizer(.enterFirstName),
                error: localizer.text(model.error(for: .name))
            )
            .textContentType(.name)
            .formField(StaffFormModel.Field.name)
            MahamTextField(
                localizer(.emailAddress),
                text: $model.email,
                prompt: localizer(.enterYourEmailAddress),
                error: localizer.text(model.error(for: .email))
            )
            .keyboardType(.emailAddress)
            .textContentType(.emailAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .formField(StaffFormModel.Field.email)
            mobileField
                .formField(StaffFormModel.Field.mobile)
            if model.showsPassword {
                MahamTextField(
                    localizer(.password),
                    text: $model.password,
                    prompt: localizer(.enterPassword),
                    error: localizer.text(model.error(for: .password)),
                    isSecure: true,
                    maxLength: InputLimits.passwordMaxLength
                )
                .textContentType(.newPassword)
                .formField(StaffFormModel.Field.password)
            }
            ChoiceField(
                label: localizer(.role),
                listTitle: localizer(.role),
                value: model.roleTitle,
                placeholder: localizer(.selectRole),
                options: model.roles.map { (role: CompanyRole) in
                    OptionChoice(id: role.id, label: role.roleName ?? "")
                },
                selectedID: model.roleID,
                emptyTitle: localizer(.noRoleListFound),
                error: localizer.text(model.error(for: .role))
            ) { (id: String) in
                model.selectRole(id: id)
            }
            .formField(StaffFormModel.Field.role)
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
        .sheet(isPresented: $choosesCountry) {
            CountryPickerSheet(selection: model.mobileCountry) { (country: Country) in
                model.selectMobileCountry(country)
                choosesCountry = false
            }
        }
    }

    private var mobileField: some View {
        MahamTextField(
            localizer(.mobileNumber),
            text: $model.mobileNumber,
            prompt: localizer(.enterMobileNumber),
            error: localizer.text(model.error(for: .mobile))
        ) {
            CountryCodeButton(country: model.mobileCountry) {
                choosesCountry = true
            }
        }
        .keyboardType(.numberPad)
        .textContentType(.telephoneNumber)
        .phoneNumberField()
    }
}
