import MahamCore
import MahamFeatures
import SwiftUI

/// The owner's, a staff member's and a site supervisor's fields: the name, and the email
/// address and number, which change through a verified change.
struct AccountProfileFields: View {
    @Bindable var model: EditProfileModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.fullName),
                text: $model.name,
                prompt: localizer(.fullName),
                error: localizer.text(model.error(for: .name))
            )
            .textContentType(.name)
            credentialRow(
                label: localizer(.emailAddress),
                value: model.email.isEmpty ? nil : model.email,
                placeholder: localizer(.enterYourEmailAddress),
                actionTitle: localizer(model.emailActionTitle),
                kind: .email
            )
            credentialRow(
                label: localizer(.phoneNumber),
                value: model.mobileText.isEmpty ? nil : DirectionalText.leftToRight(model.mobileText),
                placeholder: localizer(.phoneNumber),
                actionTitle: localizer(model.mobileText.isEmpty ? .add : .change),
                kind: .mobile
            )
            if let error = localizer.text(model.error(for: .mobile)) {
                Text(error)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
            }
        }
    }

    /// A value that cannot be typed over, and the button that changes it.
    private func credentialRow(label: String, value: String?, placeholder: String, actionTitle: String, kind: CredentialKind) -> some View {
        LabeledField(label) {
            HStack(spacing: MahamSpacing.small) {
                Text(value ?? placeholder)
                    .font(MahamFont.body)
                    .foregroundStyle(value == nil ? MahamColor.textSecondary : MahamColor.textPrimary)
                    .lineLimit(1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button(actionTitle) {
                    Task {
                        await model.startCredentialChange(kind)
                    }
                }
                .font(MahamFont.label)
                .buttonStyle(.borderedProminent)
                .tint(MahamColor.brand)
                .accessibilityLabel(actionTitle + " " + label)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .frame(minHeight: MahamSize.control)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }
}

/// An employee's fields: personal, professional and identification details.
struct EmployeeProfileFields: View {
    @Bindable var model: EditProfileModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            ProfileSectionTitle(localizer(.personalDetails))
            EmployeePersonalFields(model: model)
            ProfileSectionTitle(localizer(.professionalDetails))
            MahamTextField(
                localizer(.qualification),
                text: $model.qualification,
                prompt: localizer(.enterQualification),
                error: localizer.text(model.error(for: .qualification))
            )
            MahamTextField(
                localizer(.experience),
                text: $model.experience,
                prompt: localizer(.enterExperience),
                error: localizer.text(model.error(for: .experience))
            )
            .keyboardType(.numberPad)
            ProfileSectionTitle(localizer(.identificationDocuments))
            EmployeeDocumentFields(model: model)
        }
    }
}

private struct ProfileSectionTitle: View {
    let title: String

    init(_ title: String) {
        self.title = title
    }

    var body: some View {
        Text(title)
            .font(MahamFont.heading)
            .foregroundStyle(MahamColor.brand)
            .padding(.top, MahamSpacing.small)
            .accessibilityAddTraits(.isHeader)
    }
}

private struct EmployeePersonalFields: View {
    @Bindable var model: EditProfileModel

    @Environment(Localizer.self) private var localizer
    @State private var choosesCountry: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.fullName),
                text: $model.name,
                prompt: localizer(.fullName),
                error: localizer.text(model.error(for: .name))
            )
            .textContentType(.name)
            MahamTextField(
                localizer(.emailAddress),
                text: $model.email,
                prompt: localizer(.enterYourEmailAddress),
                error: localizer.text(model.error(for: .email))
            )
            .keyboardType(.emailAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            mobileField
            ProfileDateField(
                title: localizer(.dateOfBirth),
                date: model.dateOfBirth,
                range: model.birthRange,
                clock: model.clock,
                error: localizer.text(model.error(for: .dateOfBirth))
            ) { (date: Date?) in
                model.dateOfBirth = date
            }
            genderPicker
            NationalityField(model: model)
            measures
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
            localizer(.phoneNumber),
            text: $model.mobileNumber,
            prompt: localizer(.phoneNumber),
            error: localizer.text(model.error(for: .mobile))
        ) {
            CountryCodeButton(country: model.mobileCountry) {
                choosesCountry = true
            }
        }
        .keyboardType(.numberPad)
        .textContentType(.telephoneNumber)
        .environment(\.layoutDirection, .leftToRight)
    }

    private var genderPicker: some View {
        LabeledField(localizer(.gender)) {
            Picker(localizer(.selectGender), selection: $model.gender) {
                ForEach(EditProfileModel.genders, id: \.self) { (gender: Gender) in
                    Text(localizer(Self.title(of: gender))).tag(gender)
                }
            }
            .pickerStyle(.menu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(minHeight: MahamSize.control)
            .padding(.horizontal, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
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

    static func title(of gender: Gender) -> LKey {
        switch gender {
        case .male: return .male
        case .female: return .female
        case .other, .unknown: return .other
        }
    }
}

/// "Nationality": chosen from the countries' nationalities in a searchable list.
private struct NationalityField: View {
    let model: EditProfileModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.nationalityLabel)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectNationality),
                    options: model.nationalityChoices.map { (option: NationalityOption) in
                        OptionChoice(id: option.id, label: option.nationality ?? "")
                    },
                    selectedID: model.nationality?.id,
                    emptyTitle: localizer(.noDataFound)
                ) { (id: String?) in
                    if let option = model.nationalities.first(where: { (item: NationalityOption) in item.id == id }) {
                        model.selectNationality(option)
                    }
                }
            } label: {
                FieldValueLabel(text: model.nationality?.nationality, placeholder: localizer(.selectNationality))
            }
            .buttonStyle(.plain)
            .disabled(model.nationalities.isEmpty)
        }
    }
}

/// Civil ID, passport and driving licence, each with its expiry date.
private struct EmployeeDocumentFields: View {
    @Bindable var model: EditProfileModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.civilId),
                text: $model.civilID,
                prompt: localizer(.enterCivilId),
                error: localizer.text(model.error(for: .civilID))
            )
            .keyboardType(.numberPad)
            expiry(localizer(.civilIdExpiryDateLabel), date: $model.civilIDExpiry, field: .civilIDExpiryDate)
            MahamTextField(
                localizer(.passportNumber),
                text: $model.passportNumber,
                prompt: localizer(.enterPassportNumber),
                error: localizer.text(model.error(for: .passportNumber))
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
            expiry(localizer(.passportExpiryDate), date: $model.passportExpiry, field: .passportExpiryDate)
            MahamTextField(
                localizer(.drivingLicenceNumber),
                text: $model.drivingLicence,
                prompt: localizer(.enterDrivingLicenceNumber),
                error: localizer.text(model.error(for: .drivingLicence))
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
            expiry(localizer(.drivingLicenceExpiryDate), date: $model.drivingLicenceExpiry, field: .drivingLicenceExpiryDate)
        }
    }

    private func expiry(_ title: String, date: Binding<Date?>, field: ProfileField) -> some View {
        ProfileDateField(
            title: title,
            date: date.wrappedValue,
            range: model.expiryRange,
            clock: model.clock,
            error: localizer.text(model.error(for: field))
        ) { (chosen: Date?) in
            date.wrappedValue = chosen
        }
    }
}

/// A date that can be left empty, with its label and its message.
private struct ProfileDateField: View {
    let title: String
    let date: Date?
    let range: ClosedRange<Date>
    let clock: CompanyClock
    let error: String?
    let onChange: (Date?) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            LabeledField(title) {
                OptionalDateField(
                    title: title,
                    date: date,
                    range: range,
                    suggested: min(max(clock.now(), range.lowerBound), range.upperBound),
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
