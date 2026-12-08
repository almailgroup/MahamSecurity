import MahamCore
import MahamFeatures
import SwiftUI

/// A form whose address takes its country, state and city from the server's lists: a
/// site's and the company's.
@MainActor
protocol PlaceAddressForm: AnyObject {
    var address: EmployeeAddressState { get }
    var countryChoices: [NationalityOption] { get }
    var canChooseState: Bool { get }
    var canChooseCity: Bool { get }
    /// False on a read-only form, which shows the places without letting them change.
    var canEditPlaces: Bool { get }
    /// The place still to choose, once the form's button was tapped too early.
    var placesError: DisplayText? { get }
    func selectCountry(id: String) async
    func selectState(id: String) async
    func selectCity(id: String)
}

extension SiteFormModel: PlaceAddressForm {
    var canEditPlaces: Bool { true }
}

extension CompanySettingsModel: PlaceAddressForm {
    var canEditPlaces: Bool { canUpdate }
}

/// The country, state and city of an address, from the server's lists. A state before
/// its country, or a city before its state, says which to pick first.
struct PlaceAddressFields<Model: PlaceAddressForm>: View {
    let model: Model

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            if model.canEditPlaces {
                countryField
                stateField
                cityField
                if let placesError = localizer.text(model.placesError) {
                    FieldErrorText(text: placesError)
                }
            } else {
                readOnlyField(localizer(.country), text: address.countryName.isEmpty ? nil : address.countryName, placeholder: localizer(.pleaseSelectCountry))
                readOnlyField(localizer(.state), text: stateText, placeholder: localizer(.pleaseSelectState))
                readOnlyField(localizer(.city), text: cityText, placeholder: localizer(.pleaseSelectCity))
            }
        }
    }

    private var address: EmployeeAddressState { model.address }

    private func readOnlyField(_ title: String, text: String?, placeholder: String) -> some View {
        LabeledField(title) {
            FieldValueLabel(text: text, placeholder: placeholder, isEnabled: false)
        }
    }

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
