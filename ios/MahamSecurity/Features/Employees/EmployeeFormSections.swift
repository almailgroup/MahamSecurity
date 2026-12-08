import MahamCore
import MahamFeatures
import SwiftUI

/// A label with the mark of a field that must be filled in.
private func requiredLabel(_ text: String, _ isRequired: Bool = true) -> String {
    isRequired ? text + " *" : text
}

/// The heading of a group of fields.
struct EmployeeFormHeading: View {
    let title: String

    var body: some View {
        Text(title)
            .font(MahamFont.heading)
            .foregroundStyle(MahamColor.brand)
            .padding(.top, MahamSpacing.small)
            .accessibilityAddTraits(.isHeader)
    }
}

/// "Optional": a heading that opens and closes the fields the server does not need. The
/// model keeps it open while one of them shows a message.
struct EmployeeOptionalFold<Content: View>: View {
    let isOpen: Bool
    let onToggle: () -> Void
    @ViewBuilder let content: () -> Content

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamRowDivider()
            Button(action: onToggle) {
                HStack(spacing: MahamSpacing.medium) {
                    Text(localizer(.optional))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.brand)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: isOpen ? "chevron.up" : "chevron.down")
                        .font(.system(size: MahamIconSize.listRow, weight: .semibold))
                        .foregroundStyle(MahamColor.brand)
                        .accessibilityHidden(true)
                }
                .frame(minHeight: MahamSize.control)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(.isHeader)
            .accessibilityHint(isOpen ? localizer(.readLess) : localizer(.readMore))
            if isOpen {
                content()
            }
        }
    }
}

/// A warning under a group of fields, such as "Please enter either a mobile number or an
/// email address."
struct EmployeeFormWarning: View {
    let text: String

    var body: some View {
        Label {
            Text(text)
                .font(MahamFont.caption.weight(.medium))
                .foregroundStyle(MahamColor.error)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: "exclamationmark.triangle")
                .foregroundStyle(MahamColor.error)
        }
    }
}

/// A day that may be left empty, with its label and the message under it.
struct EmployeeDateField: View {
    let title: String
    let label: String
    let date: Date?
    let range: ClosedRange<Date>
    let suggested: Date
    let clock: CompanyClock
    let error: String?
    let onChange: (Date?) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            LabeledField(label) {
                OptionalDateField(
                    title: title,
                    date: date,
                    range: range,
                    suggested: suggested,
                    clock: clock,
                    onChange: onChange
                )
            }
            if let error {
                Text(error)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

// MARK: Account

/// Name, email address, mobile number, password, type, gender and birthday.
struct EmployeeAccountSection: View {
    @Bindable var model: EmployeeFormModel

    @Environment(Localizer.self) private var localizer
    @State private var choosesCountry: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                requiredLabel(localizer(.fullName)),
                text: $model.name,
                prompt: localizer(.enterFirstName),
                error: localizer.text(model.error(for: .name))
            )
            .textContentType(.name)
            .formField(EmployeeFormModel.Field.name)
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
            .formField(EmployeeFormModel.Field.email)
            mobileField
                .formField(EmployeeFormModel.Field.mobile)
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
                .formField(EmployeeFormModel.Field.password)
            }
            EmployeeTypeField(model: model)
                .formField(EmployeeFormModel.Field.employeeType)
            EmployeePersonalFields(model: model)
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

/// "Employee Type", chosen from the company's active types.
private struct EmployeeTypeField: View {
    let model: EmployeeFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(requiredLabel(localizer(.employeeType)), error: localizer.text(model.error(for: .employeeType))) {
            if model.isEmployeeTypeFixed {
                FixedFieldValue(text: model.employeeTypeTitle ?? "")
            } else {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.employeeTypeList),
                        options: model.typeChoices.map { (type: EmployeeType) in
                            OptionChoice(id: type.id, label: type.displayTitle)
                        },
                        selectedID: model.employeeTypeID,
                        emptyTitle: localizer(.noDataFound)
                    ) { (id: String?) in
                        if let id {
                            model.selectEmployeeType(id: id)
                        }
                    }
                } label: {
                    FieldValueLabel(text: model.employeeTypeTitle, placeholder: localizer(.selectEmployeeType))
                }
                .buttonStyle(.plain)
            }
        }
    }
}

/// Gender and birthday. A change keeps the gender.
private struct EmployeePersonalFields: View {
    @Bindable var model: EmployeeFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            genderField
                .formField(EmployeeFormModel.Field.gender)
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
            .formField(EmployeeFormModel.Field.dateOfBirth)
        }
    }

    private var genderField: some View {
        LabeledField(requiredLabel(localizer(.gender)), error: localizer.text(model.error(for: .gender))) {
            Menu {
                ForEach(EmployeeFormModel.genders, id: \.self) { (gender: Gender) in
                    Button(localizer(Self.title(of: gender))) {
                        model.selectGender(gender)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: model.gender.map { (gender: Gender) in localizer(Self.title(of: gender)) },
                    placeholder: localizer(.selectGender),
                    systemImage: "chevron.up.chevron.down",
                    isEnabled: !model.locksPersonalDetails
                )
            }
            .buttonStyle(.plain)
            .disabled(model.locksPersonalDetails)
        }
    }

    nonisolated static func title(of gender: Gender) -> LKey {
        switch gender {
        case .male: return .male
        case .female: return .female
        case .other, .unknown: return .other
        }
    }
}

/// Height and weight, folded under "Optional". A change keeps the measures.
struct EmployeeMeasureFields: View {
    @Bindable var model: EmployeeFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        measures
            .disabled(model.locksPersonalDetails)
            .formField(EmployeeFormModel.Field.height)
            // The two measures sit side by side or one under the other, so the weight is
            // found at the same place as the height.
            .background { Color.clear.formField(EmployeeFormModel.Field.weight) }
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
}

// MARK: Addresses

/// The permanent address, or the present one with "Same as permanent address": the line,
/// and the country, state and city from the server's lists. The employee and site
/// supervisor forms share it.
struct EmployeeAddressSection<Model: AccountAddressForm>: View {
    let model: Model
    let kind: EmployeeAddressKind

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            EmployeeFormHeading(title: isPermanent
                ? requiredLabel(localizer(.permanentAddress))
                : localizer(.presentAddressLabel))
            if !isPermanent {
                Toggle(isOn: sameAsPermanent) {
                    Text(localizer(.sameAsPermanentAddress))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                .toggleStyle(MahamSwitchToggleStyle())
            }
            Group {
                marked(lineField, as: .address)
                marked(places, as: .places)
            }
            .disabled(!isPermanent && model.sameAsPermanent)
        }
    }

    private var isPermanent: Bool { kind == .permanent }

    private var lineField: some View {
        MahamTextField(
            requiredLabel(localizer(.addressLabel), isPermanent),
            text: line,
            prompt: localizer(isPermanent ? .permanentPleaseEnterAddress : .presentPleaseEnterAddress),
            error: isPermanent ? localizer.text(model.addressError) : nil,
            maxLength: EmployeeRules.addressLimit
        )
        .textContentType(.fullStreetAddress)
    }

    private var places: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            countryField
            stateField
            cityField
            if isPermanent, let placesError = localizer.text(model.placesError) {
                FieldErrorText(text: placesError)
            }
        }
    }

    /// Only the permanent address is required, so only its fields are places the form
    /// scrolls to.
    @ViewBuilder
    private func marked(_ content: some View, as part: AccountFormPart) -> some View {
        if isPermanent {
            content.formField(Model.field(for: part))
        } else {
            content
        }
    }

    private var address: EmployeeAddressState { model.address(kind) }

    private var line: Binding<String> {
        Binding(
            get: { isPermanent ? model.addressLine : model.presentAddressLine },
            set: { (text: String) in
                if isPermanent {
                    model.addressLine = text
                } else {
                    model.presentAddressLine = text
                }
            }
        )
    }

    private var sameAsPermanent: Binding<Bool> {
        Binding(
            get: { model.sameAsPermanent },
            set: { (isOn: Bool) in model.setSameAsPermanent(isOn) }
        )
    }

    private var countryField: some View {
        LabeledField(requiredLabel(localizer(.country), isPermanent)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.countryList),
                    options: model.countryChoices.map { (country: NationalityOption) in
                        OptionChoice(id: country.id, label: country.name ?? "")
                    },
                    selectedID: address.countryID,
                    emptyTitle: localizer(.noDataFound)
                ) { (id: String?) in
                    guard let id else { return }
                    Task {
                        await model.selectCountry(id: id, for: kind)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: address.countryName.isEmpty ? nil : address.countryName,
                    placeholder: localizer(isPermanent ? .permanentPleaseSelectCountry : .presentPleaseSelectCountry)
                )
            }
            .buttonStyle(.plain)
        }
    }

    @ViewBuilder
    private var stateField: some View {
        LabeledField(localizer(.state)) {
            if model.canChooseState(kind), let states = address.states, !states.isEmpty {
                NavigationLink {
                    placeList(title: localizer(.stateList), places: states, selectedID: address.stateID) { (id: String) in
                        Task {
                            await model.selectState(id: id, for: kind)
                        }
                    }
                } label: {
                    FieldValueLabel(text: stateText, placeholder: statePlaceholder)
                }
                .buttonStyle(.plain)
            } else if model.canChooseState(kind) {
                // The country's states are still being read, or it has none.
                FieldValueLabel(text: stateText, placeholder: statePlaceholder, isEnabled: false)
            } else {
                Button {
                    app.messages.show(.key(.pleaseSelectCountryFirst), kind: .error)
                } label: {
                    FieldValueLabel(text: stateText, placeholder: statePlaceholder)
                }
                .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder
    private var cityField: some View {
        LabeledField(localizer(.city)) {
            if model.canChooseCity(kind), let cities = address.cities, !cities.isEmpty {
                NavigationLink {
                    placeList(title: localizer(.cityList), places: cities, selectedID: address.cityID) { (id: String) in
                        model.selectCity(id: id, for: kind)
                    }
                } label: {
                    FieldValueLabel(text: cityText, placeholder: cityPlaceholder)
                }
                .buttonStyle(.plain)
            } else if model.canChooseCity(kind) || address.hasNoCities {
                FieldValueLabel(text: cityText, placeholder: cityPlaceholder, isEnabled: false)
            } else {
                Button {
                    app.messages.show(.key(.pleaseSelectStateFirst), kind: .error)
                } label: {
                    FieldValueLabel(text: cityText, placeholder: cityPlaceholder)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var stateText: String? {
        address.stateText.map { (text: ComposedText) in localizer.composed(text) }
    }

    private var cityText: String? {
        address.cityText.map { (text: ComposedText) in localizer.composed(text) }
    }

    private var statePlaceholder: String {
        localizer(isPermanent ? .permanentPleaseSelectState : .presentPleaseSelectState)
    }

    private var cityPlaceholder: String {
        localizer(isPermanent ? .permanentPleaseSelectCity : .presentPleaseSelectCity)
    }

    private func placeList(
        title: String,
        places: [PlaceOption],
        selectedID: String?,
        onSelect: @escaping (String) -> Void
    ) -> some View {
        OptionListScreen(
            title: title,
            options: places.map { (place: PlaceOption) in OptionChoice(id: place.id, label: place.name ?? "") },
            selectedID: selectedID,
            emptyTitle: localizer(.noDataFound)
        ) { (id: String?) in
            if let id {
                onSelect(id)
            }
        }
    }
}

// MARK: Work

/// Nationality, site, leave policy, employee number and join date.
struct EmployeeWorkSection: View {
    @Bindable var model: EmployeeFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            EmployeeFormHeading(title: localizer(.professionalDetails))
            nationalityField
                .formField(EmployeeFormModel.Field.nationality)
            siteField
                .formField(EmployeeFormModel.Field.site)
            policyField
                .formField(EmployeeFormModel.Field.leavePolicy)
            MahamTextField(
                requiredLabel(localizer(.employeeIdLabel), model.isEditing),
                text: $model.employeeNumber,
                prompt: localizer(.enterEmployeeId),
                error: localizer.text(model.error(for: .employeeNumber)),
                maxLength: EmployeeRules.employeeNumberLimit
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
            .formField(EmployeeFormModel.Field.employeeNumber)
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
            .disabled(model.locksPersonalDetails)
            .formField(EmployeeFormModel.Field.joinDate)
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

    @ViewBuilder
    private var siteField: some View {
        LabeledField(requiredLabel(localizer(.site)), error: localizer.text(model.error(for: .site))) {
            if model.showsSiteField, model.isSiteFixed {
                FixedFieldValue(text: model.siteTitle ?? "")
            } else if model.showsSiteField {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.selectSite),
                        options: model.activeSites.map { (site: EmployeeSiteOption) in
                            OptionChoice(id: site.id, label: site.name ?? "")
                        },
                        selectedID: model.siteID,
                        emptyTitle: localizer(.noSiteAvailable)
                    ) { (id: String?) in
                        if let id {
                            model.selectSite(id: id)
                        }
                    }
                } label: {
                    FieldValueLabel(text: model.siteTitle, placeholder: localizer(.selectSite))
                }
                .buttonStyle(.plain)
            } else {
                // A change keeps the employee at their site.
                FieldValueLabel(text: model.siteTitle, placeholder: "-", isEnabled: false)
            }
        }
    }

    private var policyField: some View {
        LabeledField(requiredLabel(localizer(.leavePolicy)), error: localizer.text(model.error(for: .leavePolicy))) {
            if model.isLeavePolicyFixed {
                FixedFieldValue(text: model.leavePolicyTitle ?? "")
            } else {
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
}

// MARK: Papers

/// Passport, civil ID and driving licence, each with its expiry date. The employee and
/// site supervisor forms share it. The employee form shows the passport and the civil ID,
/// one of which the server needs, apart from the licence, which it folds under "Optional".
struct EmployeeIdentitySection<Model: AccountPapersForm>: View {
    enum Part {
        case all
        case passportAndCivilID
        case drivingLicence
    }

    let model: Model
    var part: Part = .all

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            if part != .drivingLicence {
                papers
            }
            if part != .passportAndCivilID {
                licence
            }
        }
    }

    @ViewBuilder
    private var papers: some View {
        EmployeeFormHeading(title: localizer(.identificationDocuments))
        MahamTextField(
            localizer(.passportNumber),
            text: Binding(get: { model.passportNumber }, set: { (text: String) in model.passportNumber = text }),
            prompt: localizer(.enterPassportNumber),
            error: localizer.text(model.passportNumberError)
        )
        .textInputAutocapitalization(.characters)
        .autocorrectionDisabled()
        .formField(Model.field(for: .passportNumber))
        expiryField(
            .passportExpiryDate,
            date: model.passportExpiry,
            isRequired: model.requiresPassportExpiry,
            error: model.passportExpiryError
        ) { (date: Date?) in
            model.setPassportExpiry(date)
        }
        .formField(Model.field(for: .passportExpiry))
        MahamTextField(
            localizer(.civilIdLabel),
            text: Binding(get: { model.civilID }, set: { (text: String) in model.civilID = text }),
            prompt: localizer(.enterCivilId),
            error: localizer.text(model.civilIDError)
        )
        .keyboardType(.numberPad)
        .formField(Model.field(for: .civilID))
        expiryField(
            .civilIdExpiryDateLabel,
            date: model.civilIDExpiry,
            isRequired: model.requiresCivilIDExpiry,
            error: model.civilIDExpiryError
        ) { (date: Date?) in
            model.setCivilIDExpiry(date)
        }
        .formField(Model.field(for: .civilIDExpiry))
        if model.showsCivilIDOrPassportMessage {
            EmployeeFormWarning(text: localizer(.civilIdOrPassportRequiredError))
        }
    }

    @ViewBuilder
    private var licence: some View {
        MahamTextField(
            localizer(.drivingLicenceNumber),
            text: Binding(get: { model.drivingLicence }, set: { (text: String) in model.drivingLicence = text }),
            prompt: localizer(.enterDrivingLicenceNumber),
            error: localizer.text(model.drivingLicenceError)
        )
        .textInputAutocapitalization(.characters)
        .autocorrectionDisabled()
        .formField(Model.field(for: .drivingLicence))
        expiryField(.drivingLicenceExpiryDate, date: model.drivingLicenceExpiry, isRequired: false, error: nil) { (date: Date?) in
            model.setDrivingLicenceExpiry(date)
        }
    }

    private func expiryField(
        _ title: LKey,
        date: Date?,
        isRequired: Bool,
        error: DisplayText?,
        onChange: @escaping (Date?) -> Void
    ) -> some View {
        let range: ClosedRange<Date> = model.expiryRange(including: date)
        return EmployeeDateField(
            title: localizer(title),
            label: requiredLabel(localizer(title), isRequired),
            date: date,
            range: range,
            suggested: model.suggestedDate(in: range, isBirthday: false),
            clock: model.clock,
            error: localizer.text(error),
            onChange: onChange
        )
    }
}

// MARK: Extras

/// Qualification, experience, days off, asset returns, notes and files.
struct EmployeeExtrasSection: View {
    @Bindable var model: EmployeeFormModel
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
            .formField(EmployeeFormModel.Field.qualification)
            MahamTextField(
                localizer(.experience),
                text: $model.experience,
                prompt: localizer(.enterExperience),
                error: localizer.text(model.error(for: .experience))
            )
            .keyboardType(.numberPad)
            .formField(EmployeeFormModel.Field.experience)
            EmployeeWeekOffField(selected: model.weekOffDays, hint: .employeeWeekOffHint) { (day: Int) in
                model.toggleWeekOff(day)
            }
            assetReturnSwitch
            MahamTextArea(
                localizer(.notes),
                text: $model.notes,
                prompt: localizer(.enterNotes),
                error: localizer.text(model.error(for: .notes)),
                maxLength: EmployeeRules.notesLimit
            )
            .formField(EmployeeFormModel.Field.notes)
            DocumentFilesField(
                title: localizer(.employeeDocuments),
                storedFiles: StoredFileItem.items(model.storedDocuments, configuration: app.configuration),
                pickedFiles: model.newFiles,
                onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                onAdd: onAddFiles
            )
        }
    }

    private var assetReturnSwitch: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Toggle(isOn: $model.assetReturnEnabled) {
                Text(localizer(.canReturnAssets))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            .toggleStyle(MahamSwitchToggleStyle())
            Text(localizer(.canReturnAssetsNote))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// "Week Off": up to five days, Sunday first.
struct EmployeeWeekOffField: View {
    let selected: Set<Int>
    let hint: LKey
    let onToggle: (Int) -> Void

    @Environment(Localizer.self) private var localizer

    private let columns: [GridItem] = [GridItem(.adaptive(minimum: 120), spacing: MahamSpacing.small, alignment: .leading)]

    var body: some View {
        LabeledField(localizer(.weekOff)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
                    ForEach(TaskWeekday.all, id: \.self) { (day: Int) in
                        dayButton(day)
                    }
                }
                Text(localizer(hint))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func dayButton(_ day: Int) -> some View {
        let isOn: Bool = selected.contains(day)
        return Button {
            onToggle(day)
        } label: {
            Label {
                Text(localizer(TaskWeekday.title(of: day)))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            } icon: {
                MahamRowSymbol(isOn ? "checkmark.square.fill" : "square", tint: isOn ? MahamColor.brand : MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, minHeight: MahamSize.listRow, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}
