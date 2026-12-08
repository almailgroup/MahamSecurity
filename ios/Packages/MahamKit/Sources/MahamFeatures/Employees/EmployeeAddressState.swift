import Foundation
import MahamCore

/// Which address of the employee form.
public enum EmployeeAddressKind: Sendable, Hashable {
    case permanent
    case present
}

/// One address of the employee form: the line, and the country, state and city chosen
/// from the server's lists. The names are what the record and the request carry; the ids
/// are resolved against the lists.
public struct EmployeeAddressState: Sendable, Hashable {
    public var line = ""
    public var countryID: String?
    public var countryName = ""
    public var stateID: String?
    public var stateName = ""
    public var cityID: String?
    public var cityName = ""
    /// The chosen country's states; nil until they were read.
    public var states: [PlaceOption]?
    /// The chosen state's cities; nil until they were read.
    public var cities: [PlaceOption]?

    public init() {}

    /// The chosen country has no states, so it has no cities either.
    public var hasNoStates: Bool { states?.isEmpty == true }

    public var hasNoCities: Bool { hasNoStates || cities?.isEmpty == true }

    public var hasCountry: Bool { countryID != nil || !countryName.isEmpty }

    /// The state field's text: the state, "This country has no state", or nil for the
    /// placeholder.
    public var stateText: ComposedText? {
        if !stateName.isEmpty { return .verbatim(stateName) }
        return hasCountry && hasNoStates ? .key(.thisCountryHasNoState) : nil
    }

    public var cityText: ComposedText? {
        if !cityName.isEmpty { return .verbatim(cityName) }
        return hasCountry && hasNoCities ? .key(.thisStateHasNoCity) : nil
    }

    /// The country is chosen, and so are a state and a city wherever the lists have any.
    var isComplete: Bool {
        missingPlace == nil
    }

    /// The first place still to choose, as a form says it under the address after an
    /// early tap on its button: the country, then the state, then the city, the last two
    /// only where the lists have any.
    public var missingPlace: DisplayText? {
        if !hasCountry { return .key(.pleaseSelectCountry) }
        if stateName.isEmpty && !hasNoStates { return .key(.pleaseSelectState) }
        if cityName.isEmpty && !hasNoCities { return .key(.pleaseSelectCity) }
        return nil
    }

    /// The state's id, when the state is one of the country's.
    var resolvedStateID: String? {
        Self.resolve(id: stateID, name: stateName, in: states)
    }

    var resolvedCityID: String? {
        Self.resolve(id: cityID, name: cityName, in: cities)
    }

    /// The id a name stands for: the stored id while the list is not read, else the list's
    /// entry with that id or, failing that, with that name.
    static func resolve(id: String?, name: String, in list: [PlaceOption]?) -> String? {
        guard let list else { return id }
        if let id, list.contains(where: { $0.id == id }) { return id }
        let wanted = name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !wanted.isEmpty else { return nil }
        return list.first { ($0.name ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == wanted }?.id
    }

    /// The same address, as the "Same as permanent address" switch compares them.
    func isSameAddress(as other: EmployeeAddressState) -> Bool {
        let line = self.line.trimmingCharacters(in: .whitespacesAndNewlines)
        return !line.isEmpty
            && line == other.line.trimmingCharacters(in: .whitespacesAndNewlines)
            && countryName.trimmingCharacters(in: .whitespacesAndNewlines) == other.countryName.trimmingCharacters(in: .whitespacesAndNewlines)
            && stateName.trimmingCharacters(in: .whitespacesAndNewlines) == other.stateName.trimmingCharacters(in: .whitespacesAndNewlines)
            && cityName.trimmingCharacters(in: .whitespacesAndNewlines) == other.cityName.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
