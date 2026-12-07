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
            MahamTextField(
                localizer(.siteName),
                text: $model.name,
                prompt: localizer(.pleaseEnterSiteName),
                error: localizer.text(model.error(for: .name)),
                maxLength: SiteRules.nameLimit
            )
            .textContentType(.organizationName)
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
            mobileField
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
            }
            MahamTextField(
                localizer(.addressLabel),
                text: $model.addressLine,
                prompt: localizer(.pleaseEnterAddress),
                error: localizer.text(model.error(for: .address)),
                maxLength: EmployeeRules.addressLimit
            )
            .textContentType(.fullStreetAddress)
            SiteAddressFields(model: model)
            locationField
            MahamTextField(
                localizer(.allowedRadiusLabel),
                text: $model.radius,
                prompt: localizer(.enterKilometers),
                helper: localizer(.radiusDistanceDescription),
                error: localizer.text(model.error(for: .radius))
            )
            .keyboardType(.decimalPad)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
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
                model.setLocation(choice)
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
        .environment(\.layoutDirection, .leftToRight)
    }

    /// The chosen position's address; a tap opens the map.
    private var locationField: some View {
        LabeledField(localizer(.location)) {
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

/// The country, state and city of the site's address, from the server's lists.
private struct SiteAddressFields: View {
    let model: SiteFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            countryField
            stateField
            cityField
        }
    }

    private var address: EmployeeAddressState { model.address }

    private var countryField: some View {
        LabeledField(localizer(.country)) {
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
                        await model.selectCountry(id: id)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: address.countryName.isEmpty ? nil : address.countryName,
                    placeholder: localizer(.pleaseSelectCountry)
                )
            }
            .buttonStyle(.plain)
        }
    }

    @ViewBuilder
    private var stateField: some View {
        LabeledField(localizer(.state)) {
            if model.canChooseState, let states = address.states, !states.isEmpty {
                NavigationLink {
                    placeList(title: localizer(.stateList), places: states, selectedID: address.stateID) { (id: String) in
                        Task {
                            await model.selectState(id: id)
                        }
                    }
                } label: {
                    FieldValueLabel(text: stateText, placeholder: localizer(.pleaseSelectState))
                }
                .buttonStyle(.plain)
            } else if model.canChooseState {
                // The country's states are still being read, or it has none.
                FieldValueLabel(text: stateText, placeholder: localizer(.pleaseSelectState), isEnabled: false)
            } else {
                Button {
                    app.messages.show(.key(.pleaseSelectCountryFirst), kind: .error)
                } label: {
                    FieldValueLabel(text: stateText, placeholder: localizer(.pleaseSelectState))
                }
                .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder
    private var cityField: some View {
        LabeledField(localizer(.city)) {
            if model.canChooseCity, let cities = address.cities, !cities.isEmpty {
                NavigationLink {
                    placeList(title: localizer(.cityList), places: cities, selectedID: address.cityID) { (id: String) in
                        model.selectCity(id: id)
                    }
                } label: {
                    FieldValueLabel(text: cityText, placeholder: localizer(.pleaseSelectCity))
                }
                .buttonStyle(.plain)
            } else if model.canChooseCity || address.hasNoCities {
                FieldValueLabel(text: cityText, placeholder: localizer(.pleaseSelectCity), isEnabled: false)
            } else {
                Button {
                    app.messages.show(.key(.pleaseSelectStateFirst), kind: .error)
                } label: {
                    FieldValueLabel(text: cityText, placeholder: localizer(.pleaseSelectCity))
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
