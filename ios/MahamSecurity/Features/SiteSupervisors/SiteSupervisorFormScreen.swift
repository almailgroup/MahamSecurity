import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// A label with the mark of a field that must be filled in.
private func requiredLabel(_ text: String, _ isRequired: Bool = true) -> String {
    isRequired ? text + " *" : text
}

/// "Add Site Supervisor" and "Edit Site Supervisor": the supervisor's account, addresses,
/// sites and work, papers and files, laid out as the employee form.
struct SiteSupervisorFormScreen: View {
    let arguments: SiteSupervisorFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteSupervisorFormModel?

    var body: some View {
        Group {
            if let model {
                SiteSupervisorFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editSiteSupervisor : .addSiteSupervisor))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSiteSupervisorFormModel(arguments: arguments)
            }
        }
    }
}

private struct SiteSupervisorFormContent: View {
    let model: SiteSupervisorFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                SiteSupervisorFormBody(model: model)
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

private struct SiteSupervisorFormBody: View {
    let model: SiteSupervisorFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen(spacing: MahamSpacing.large, onRefresh: { await model.refreshOptions() }) {
            AccountPhotoHeader(
                name: model.name,
                pickedPhoto: model.pickedPhoto,
                photoPath: model.photoPath,
                isDisabled: model.isSaving
            ) { (data: Data) in
                model.choosePhoto(data)
            }
            if !model.missingPrerequisites.isEmpty {
                AccountPrerequisiteBanner(
                    intro: model.prerequisiteIntro,
                    items: model.missingPrerequisites,
                    footer: model.prerequisiteFooter
                )
            }
            SiteSupervisorAccountSection(model: model)
            EmployeeAddressSection(model: model, kind: .permanent)
            EmployeeAddressSection(model: model, kind: .present)
            SiteSupervisorWorkSection(model: model)
            EmployeeIdentitySection(model: model)
            SiteSupervisorExtrasSection(model: model, onAddFiles: askForFiles)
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
            if model.isSaving || model.isCheckingPolicy {
                BlockingLoaderView()
            }
        }
        .sheet(isPresented: showsPolicyChange) {
            if let change = model.policyChange {
                EmployeeLeavePolicyChangeSheet(model: change)
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    /// Open while the model holds a change; closing the sheet in any way tells the model,
    /// which keeps the new policy only when it was confirmed.
    private var showsPolicyChange: Binding<Bool> {
        Binding(
            get: { model.policyChange != nil },
            set: { (isShown: Bool) in
                if !isShown {
                    model.finishPolicyChange()
                }
            }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            app.messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}

// MARK: Account

/// Name, email address, mobile number, password, gender, birthday and measures.
private struct SiteSupervisorAccountSection: View {
    @Bindable var model: SiteSupervisorFormModel

    @Environment(Localizer.self) private var localizer
    @State private var choosesCountry: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                requiredLabel(localizer(.fullName)),
                text: $model.name,
                prompt: localizer(.enterFullName),
                error: localizer.text(model.error(for: .name))
            )
            .textContentType(.name)
            .formField(SiteSupervisorFormModel.Field.name)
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
            .formField(SiteSupervisorFormModel.Field.email)
            mobileField
                .formField(SiteSupervisorFormModel.Field.mobile)
            if model.showsMobileOrEmailMessage {
                EmployeeFormWarning(text: localizer(.mobileOrEmailRequiredError))
            }
            if !model.isEditing {
                MahamTextField(
                    requiredLabel(localizer(.password)),
                    text: $model.password,
                    prompt: localizer(.enterYourPassword),
                    error: localizer.text(model.error(for: .password)),
                    isSecure: true,
                    maxLength: InputLimits.passwordMaxLength
                )
                .textContentType(.newPassword)
                .formField(SiteSupervisorFormModel.Field.password)
            }
            genderField
                .formField(SiteSupervisorFormModel.Field.gender)
            EmployeeDateField(
                title: localizer(.dateOfBirth),
                label: requiredLabel(localizer(.dateOfBirth)),
                date: model.dateOfBirth,
                range: model.birthRange,
                suggested: model.suggestedDate(in: model.birthRange, isBirthday: true),
                clock: model.clock,
                error: localizer.text(model.error(for: .dateOfBirth))
            ) { (date: Date?) in
                model.setDateOfBirth(date)
            }
            .formField(SiteSupervisorFormModel.Field.dateOfBirth)
            measures
                .formField(SiteSupervisorFormModel.Field.height)
                // The two measures sit side by side or one under the other, so the
                // weight is found at the same place as the height.
                .background { Color.clear.formField(SiteSupervisorFormModel.Field.weight) }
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

    private var genderField: some View {
        LabeledField(requiredLabel(localizer(.gender)), error: localizer.text(model.error(for: .gender))) {
            Menu {
                ForEach(SiteSupervisorFormModel.genders, id: \.self) { (gender: Gender) in
                    Button(localizer(Self.title(of: gender))) {
                        model.selectGender(gender)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: model.gender.map { (gender: Gender) in localizer(Self.title(of: gender)) },
                    placeholder: localizer(.selectGender),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var measures: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                heightField
                weightField
            }
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                heightField
                weightField
            }
        }
    }

    private var heightField: some View {
        MahamTextField(
            localizer(.height),
            text: $model.height,
            prompt: localizer(.enterHeight),
            error: localizer.text(model.error(for: .height))
        )
        .keyboardType(.decimalPad)
    }

    private var weightField: some View {
        MahamTextField(
            localizer(.weight),
            text: $model.weight,
            prompt: localizer(.enterWeight),
            error: localizer.text(model.error(for: .weight))
        )
        .keyboardType(.decimalPad)
    }

    nonisolated static func title(of gender: Gender) -> LKey {
        switch gender {
        case .male: return .male
        case .female: return .female
        case .other, .unknown: return .other
        }
    }
}

// MARK: Work

/// Nationality, sites, leave policy, supervisor number and join date.
private struct SiteSupervisorWorkSection: View {
    @Bindable var model: SiteSupervisorFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            EmployeeFormHeading(title: localizer(.professionalDetails))
            nationalityField
                .formField(SiteSupervisorFormModel.Field.nationality)
            sitesField
                .formField(SiteSupervisorFormModel.Field.sites)
            policyField
                .formField(SiteSupervisorFormModel.Field.leavePolicy)
            MahamTextField(
                localizer(.siteSupervisorId),
                text: $model.supervisorNumber,
                prompt: localizer(.enterSiteSupervisorId),
                error: localizer.text(model.error(for: .supervisorNumber)),
                maxLength: EmployeeRules.employeeNumberLimit
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
            .formField(SiteSupervisorFormModel.Field.supervisorNumber)
            EmployeeDateField(
                title: localizer(.joinDate),
                label: requiredLabel(localizer(.joinDate)),
                date: model.joinDate,
                range: model.joinRange,
                suggested: model.suggestedDate(in: model.joinRange, isBirthday: false),
                clock: model.clock,
                error: localizer.text(model.error(for: .joinDate))
            ) { (date: Date?) in
                model.setJoinDate(date)
            }
            .formField(SiteSupervisorFormModel.Field.joinDate)
        }
    }

    private var nationalityField: some View {
        LabeledField(requiredLabel(localizer(.nationalityLabel)), error: localizer.text(model.error(for: .nationality))) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.nationalityLabel),
                    options: model.nationalityChoices.map { (option: NationalityOption) in
                        OptionChoice(id: option.id, label: option.nationality ?? "")
                    },
                    selectedID: model.nationalityID,
                    emptyTitle: localizer(.noDataFound)
                ) { (id: String?) in
                    if let id {
                        model.selectNationality(id: id)
                    }
                }
            } label: {
                FieldValueLabel(text: model.nationalityTitle, placeholder: localizer(.enterNationality))
            }
            .buttonStyle(.plain)
        }
    }

    /// Several sites, chosen on a list of their own.
    private var sitesField: some View {
        LabeledField(requiredLabel(localizer(.site)), error: localizer.text(model.error(for: .sites))) {
            NavigationLink {
                SiteSupervisorSitesScreen(model: model)
            } label: {
                FieldValueLabel(text: model.sitesTitle, placeholder: localizer(.selectSites))
            }
            .buttonStyle(.plain)
        }
    }

    private var policyField: some View {
        LabeledField(requiredLabel(localizer(.leavePolicy)), error: localizer.text(model.error(for: .leavePolicy))) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.leavePolicy),
                    options: model.leavePolicies.map { (policy: LeavePolicyOption) in
                        OptionChoice(id: policy.id, label: policy.policyName ?? "")
                    },
                    selectedID: model.leavePolicyID,
                    emptyTitle: localizer(.noDataFound)
                ) { (id: String?) in
                    guard let id else { return }
                    Task {
                        await model.selectLeavePolicy(id: id)
                    }
                }
            } label: {
                FieldValueLabel(text: model.leavePolicyTitle, placeholder: localizer(.select))
            }
            .buttonStyle(.plain)
            .disabled(model.isCheckingPolicy)
        }
    }
}

/// "Select sites": the company's active sites, any number of them ticked, and the inactive
/// sites the supervisor already has, greyed out with "Inactive". Those can only be
/// unticked. Each tap is kept at once; the system back button returns to the form.
private struct SiteSupervisorSitesScreen: View {
    let model: SiteSupervisorFormModel

    @Environment(Localizer.self) private var localizer
    @State private var query: String = ""

    var body: some View {
        List {
            ForEach(results) { (site: EmployeeSiteOption) in
                row(site)
            }
        }
        .listStyle(.plain)
        .overlay {
            if results.isEmpty {
                EmptyStateView(title: localizer(.noSiteAvailable))
            }
        }
        .searchable(
            text: $query,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: Text(localizer(.search))
        )
        .autocorrectionDisabled()
        .navigationTitle(localizer(.selectSites))
        .navigationBarTitleDisplayMode(.inline)
    }

    private var results: [EmployeeSiteOption] {
        let needle: String = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !needle.isEmpty else { return model.offeredSites }
        return model.offeredSites.filter { (site: EmployeeSiteOption) in
            (site.name ?? "").localizedCaseInsensitiveContains(needle)
        }
    }

    private func row(_ site: EmployeeSiteOption) -> some View {
        let isPicked: Bool = model.siteIDs.contains(site.id)
        let isInactive: Bool = !site.isActiveSite
        let tint: Color = isInactive ? MahamColor.textSecondary : MahamColor.brand
        return Button {
            model.toggleSite(id: site.id)
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                MahamRowSymbol(isPicked ? "checkmark.square.fill" : "square", tint: isPicked ? tint : MahamColor.textSecondary)
                Text(site.name ?? "")
                    .font(MahamFont.body)
                    .foregroundStyle(isInactive ? MahamColor.textSecondary : MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if isInactive {
                    StatusChip(localizer(.inactive), tone: .danger)
                }
            }
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!model.canToggleSite(id: site.id))
        .accessibilityAddTraits(isPicked ? .isSelected : [])
    }
}

// MARK: Extras

/// Qualification, experience, days off, notes and files.
private struct SiteSupervisorExtrasSection: View {
    @Bindable var model: SiteSupervisorFormModel
    let onAddFiles: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.qualification),
                text: $model.qualification,
                prompt: localizer(.enterQualification),
                error: localizer.text(model.error(for: .qualification))
            )
            .formField(SiteSupervisorFormModel.Field.qualification)
            MahamTextField(
                localizer(.experience),
                text: $model.experience,
                prompt: localizer(.enterExperience),
                error: localizer.text(model.error(for: .experience))
            )
            .keyboardType(.numberPad)
            .formField(SiteSupervisorFormModel.Field.experience)
            EmployeeWeekOffField(selected: model.weekOffDays, hint: .siteSupervisorWeekOffHint) { (day: Int) in
                model.toggleWeekOff(day)
            }
            MahamTextArea(
                localizer(.notes),
                text: $model.notes,
                prompt: localizer(.enterNotes),
                error: localizer.text(model.error(for: .notes)),
                maxLength: EmployeeRules.notesLimit
            )
            .formField(SiteSupervisorFormModel.Field.notes)
            DocumentFilesField(
                title: localizer(.siteSupervisorDocument),
                storedFiles: StoredFileItem.items(model.storedDocuments, configuration: app.configuration),
                pickedFiles: model.newFiles,
                onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                onAdd: onAddFiles
            )
        }
    }
}
