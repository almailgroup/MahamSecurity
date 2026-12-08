import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Site" and "Edit Site": the site's name and contact, its sign-in password for a new
/// site, its address, its position on the map and the radius guards check in within.
struct SiteFormScreen: View {
    let arguments: SiteFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteFormModel?

    var body: some View {
        Group {
            if let model {
                SiteFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editSite : .addSite))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSiteFormModel(arguments: arguments)
            }
        }
    }
}

private struct SiteFormContent: View {
    let model: SiteFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                SiteFormBody(model: model)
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

private struct SiteFormBody: View {
    @Bindable var model: SiteFormModel

    @Environment(Localizer.self) private var localizer
    @State private var choosesCountry: Bool = false
    @State private var picksLocation: Bool = false

    var body: some View {
        MahamScreen(spacing: MahamSpacing.normal) {
            // The map first: the pin fills an empty address and country below.
            locationField
                .formField(SiteFormModel.Field.location)
            MahamTextField(
                localizer(.siteName),
                text: $model.name,
                prompt: localizer(.pleaseEnterSiteName),
                error: localizer.text(model.error(for: .name)),
                maxLength: SiteRules.nameLimit
            )
            .textContentType(.organizationName)
            .formField(SiteFormModel.Field.name)
            MahamTextField(
                localizer(.siteEmailAddress),
                text: $model.email,
                prompt: localizer(.pleaseEnterSiteEmailAddress),
                error: localizer.text(model.error(for: .email)),
                maxLength: SiteRules.emailLimit
            )
            .keyboardType(.emailAddress)
            .textContentType(.emailAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .formField(SiteFormModel.Field.email)
            mobileField
                .formField(SiteFormModel.Field.mobile)
            if !model.isEditing {
                MahamTextField(
                    localizer(.password),
                    text: $model.password,
                    prompt: localizer(.pleaseEnterPassword),
                    error: localizer.text(model.error(for: .password)),
                    isSecure: true,
                    maxLength: InputLimits.passwordMaxLength
                )
                .textContentType(.newPassword)
                .formField(SiteFormModel.Field.password)
            }
            MahamTextField(
                localizer(.addressLabel),
                text: $model.addressLine,
                prompt: localizer(.pleaseEnterAddress),
                error: localizer.text(model.error(for: .address)),
                maxLength: EmployeeRules.addressLimit
            )
            .textContentType(.fullStreetAddress)
            .formField(SiteFormModel.Field.address)
            PlaceAddressFields(model: model)
                .formField(SiteFormModel.Field.places)
            MahamTextField(
                localizer(.allowedRadiusLabel),
                text: $model.radius,
                prompt: localizer(.enterKilometers),
                helper: localizer(.radiusDistanceDescription),
                error: localizer.text(model.error(for: .radius))
            )
            .keyboardType(.decimalPad)
            .formField(SiteFormModel.Field.radius)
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
        .fullScreenCover(isPresented: $picksLocation) {
            SiteLocationPickerSheet(initial: model.location) { (choice: SiteLocationChoice) in
                Task {
                    await model.setLocation(choice)
                }
            }
        }
    }

    private var mobileField: some View {
        MahamTextField(
            localizer(.siteMobileNumber),
            text: $model.mobileNumber,
            prompt: localizer(.pleaseEnterSiteMobileNumber),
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

    /// The chosen position's address; a tap opens the map.
    private var locationField: some View {
        LabeledField(localizer(.location), error: localizer.text(model.error(for: .location))) {
            Button {
                KeyboardControl.dismiss()
                picksLocation = true
            } label: {
                FieldValueLabel(
                    text: model.location.map { (choice: SiteLocationChoice) in Self.locationText(choice) },
                    placeholder: localizer(.pleaseSelectLocation),
                    systemImage: "mappin.and.ellipse"
                )
            }
            .buttonStyle(.plain)
        }
    }

    /// The address, or the coordinates of a position whose address is not known.
    nonisolated private static func locationText(_ choice: SiteLocationChoice) -> String {
        choice.fullAddress.isEmpty ? SiteLocationPickerModel.coordinatesText(choice.position) : choice.fullAddress
    }
}
