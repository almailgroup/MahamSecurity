import Foundation
import MahamCore

/// The values a new form starts with, so that a person changes only what differs from the
/// usual case: today for a start date, Kuwait for a country. A change of a record keeps the
/// record's own values.
public enum Prefill {
    /// The country of a new address: the company works in Kuwait. Found by its English name,
    /// the name the server's country list holds, and nil when the list does not have it.
    public nonisolated static func homeCountry(in countries: [NationalityOption]) -> NationalityOption? {
        let wanted = Country.kuwait.englishName.lowercased()
        return countries.first { (option: NationalityOption) in
            (option.name ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == wanted
        }
    }

    /// Today, at the start of the day in the company's time zone.
    public nonisolated static func today(_ clock: CompanyClock) -> Date {
        clock.calendar.startOfDay(for: clock.now())
    }
}
