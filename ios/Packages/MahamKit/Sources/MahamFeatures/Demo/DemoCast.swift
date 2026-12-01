#if DEBUG
import Foundation
import MahamCore

/// A site of the sample company. The places are real ones in Kuwait; the company and its
/// people are made up.
public struct DemoSite: Sendable, Hashable {
    public let id: String
    public let name: String
    public let street: String
    public let area: String
    public let city: String
    public let governorate: String
    public let latitude: Double
    public let longitude: Double
    /// How far from the site a check-in is accepted, in kilometres.
    public let allowedRadius: Double

    /// The address as the server stores it on a site.
    public var fullAddress: String {
        "\(street), \(area), \(city), Kuwait"
    }

    /// What the device's address lookup finds standing at the site.
    public var placeAddress: PlaceAddress {
        PlaceAddress(
            name: name,
            street: street,
            subLocality: area,
            locality: city,
            administrativeArea: governorate,
            country: "Kuwait"
        )
    }

    public var position: DevicePosition {
        DevicePosition(latitude: latitude, longitude: longitude)
    }

    public static let alHamraTower = DemoSite(
        id: "demo-site-al-hamra-tower", name: "Al Hamra Tower", street: "Al Shuhada Street",
        area: "Sharq", city: "Kuwait City", governorate: "Al Asimah",
        latitude: 29.3792, longitude: 47.9934, allowedRadius: 0.3
    )
    public static let avenuesGate3 = DemoSite(
        id: "demo-site-avenues-gate-3", name: "Avenues Mall Gate 3", street: "Fifth Ring Road",
        area: "Al Rai", city: "Al Rai", governorate: "Al Farwaniyah",
        latitude: 29.3036, longitude: 47.9368, allowedRadius: 0.5
    )
    public static let marinaMall = DemoSite(
        id: "demo-site-marina-mall", name: "Marina Mall Car Park", street: "Arabian Gulf Street",
        area: "Salmiya", city: "Salmiya", governorate: "Hawalli",
        latitude: 29.3412, longitude: 48.0661, allowedRadius: 0.4
    )
    public static let shuwaikhPort = DemoSite(
        id: "demo-site-shuwaikh-port", name: "Shuwaikh Port Warehouse 12", street: "Jamal Abdul Nasser Street",
        area: "Shuwaikh Port", city: "Kuwait City", governorate: "Al Asimah",
        latitude: 29.3541, longitude: 47.9296, allowedRadius: 0.6
    )
    public static let mall360 = DemoSite(
        id: "demo-site-360-mall", name: "360 Mall Main Entrance", street: "Sixth Ring Road",
        area: "Zahra", city: "Zahra", governorate: "Hawalli",
        latitude: 29.2661, longitude: 48.0002, allowedRadius: 0.4
    )

    public static let all: [DemoSite] = [.alHamraTower, .avenuesGate3, .marinaMall, .shuwaikhPort, .mall360]
}

/// A person of the sample company.
public struct DemoPerson: Sendable, Hashable {
    /// Short and unique; part of every id made for the person.
    public let key: String
    public let name: String
    public let accountType: AccountType
    public let site: DemoSite?
    /// The person's usual shift. Nil for someone without a schedule. The two people the
    /// demo can sign in as on the field side work the shift the scenario needs instead.
    public let shift: DemoShift?
    /// 1 for Sunday to 7 for Saturday.
    public let weekOffDay: Int
    public let employeeNumber: String?
    public let mobile: String

    public var id: String {
        switch accountType {
        case .guard: return "demo-emp-\(key)"
        case .siteSupervisor: return "demo-sup-\(key)"
        default: return "demo-user-\(key)"
        }
    }

    public var email: String {
        let local = name.lowercased()
            .replacingOccurrences(of: "al-", with: "")
            .split(separator: " ")
            .prefix(2)
            .joined(separator: ".")
        return "\(local)@\(DemoCompany.emailDomain)"
    }

    /// The schedule that puts the person at their site this month.
    public var scheduleID: String { "demo-schedule-\(key)" }
}

/// The sample company and everyone in it.
public enum DemoCompany {
    public static let name = "Najm Security Services"
    public static let detailsID = "demo-company-details"
    public static let emailDomain = "najmsecurity.com.kw"
    public static let roleID = "demo-role-operations"
    public static let roleName = "Operations Coordinator"

    public static let owner = DemoPerson(
        key: "yousef", name: "Yousef Al-Rashidi", accountType: .company, site: nil, shift: nil,
        weekOffDay: 6, employeeNumber: nil, mobile: "+965 99550101"
    )
    public static let staff = DemoPerson(
        key: "mariam", name: "Mariam Al-Kandari", accountType: .companyRole, site: nil, shift: nil,
        weekOffDay: 6, employeeNumber: nil, mobile: "+965 99550102"
    )

    /// The site supervisor the demo signs in as.
    public static let supervisor = DemoPerson(
        key: "abdullah", name: "Abdullah Al-Enezi", accountType: .siteSupervisor, site: .avenuesGate3,
        shift: .morning, weekOffDay: 6, employeeNumber: "NSS-S-07", mobile: "+965 66550107"
    )
    /// The guard the demo signs in as.
    public static let securityGuard = DemoPerson(
        key: "ahmed", name: "Ahmed Saeed", accountType: .guard, site: .alHamraTower,
        shift: .morning, weekOffDay: 6, employeeNumber: "NSS-1042", mobile: "+965 65551042"
    )

    public static let siteSupervisors: [DemoPerson] = [
        supervisor,
        DemoPerson(
            key: "faisal", name: "Faisal Al-Ajmi", accountType: .siteSupervisor, site: .marinaMall,
            shift: .morning, weekOffDay: 7, employeeNumber: "NSS-S-11", mobile: "+965 66550111"
        ),
        DemoPerson(
            key: "saad", name: "Saad Al-Dosari", accountType: .siteSupervisor, site: .shuwaikhPort,
            shift: .afternoon, weekOffDay: 1, employeeNumber: "NSS-S-14", mobile: "+965 66550114"
        ),
    ]

    public static let employees: [DemoPerson] = [
        securityGuard,
        employee("ramesh", "Ramesh Thapa", .alHamraTower, .morning, 2, "NSS-1017"),
        employee("arjun", "Arjun Nair", .alHamraTower, .afternoon, 3, "NSS-1023"),
        employee("joseph", "Joseph Fernandes", .avenuesGate3, .morning, 4, "NSS-1031"),
        employee("bilal", "Bilal Hussain", .avenuesGate3, .morning, 5, "NSS-1036"),
        employee("rafiq", "Mohammed Rafiq", .avenuesGate3, .afternoon, 7, "NSS-1048"),
        employee("noura", "Noura Al-Shammari", .mall360, .morning, 1, "NSS-1052"),
        employee("ronaldo", "Ronaldo Bautista", .mall360, .afternoon, 2, "NSS-1055"),
        employee("mark", "Mark Anthony Reyes", .marinaMall, .morning, 3, "NSS-1061"),
        employee("sunil", "Sunil Perera", .marinaMall, .afternoon, 4, "NSS-1064"),
        employee("dilip", "Dilip Rai", .marinaMall, .evening, 5, "NSS-1070"),
        employee("prakash", "Prakash Gurung", .shuwaikhPort, .morning, 7, "NSS-1073"),
        employee("tariq", "Tariq Mehmood", .shuwaikhPort, .afternoon, 1, "NSS-1079"),
        employee("hassan", "Hassan Ali Mahmoud", .shuwaikhPort, .evening, 2, "NSS-1082"),
        // Hired this week and not scheduled yet.
        employee("vikram", "Vikram Shrestha", nil, nil, 6, "NSS-1090"),
        employee("kevin", "Kevin Mendoza", nil, nil, 6, "NSS-1091"),
    ]

    /// Everyone who checks in, employees first.
    public static var fieldStaff: [DemoPerson] { employees + siteSupervisors }

    /// The sites the signed-in supervisor looks after.
    public static let supervisedSites: [DemoSite] = [.avenuesGate3, .alHamraTower]

    public static func person(key: String) -> DemoPerson? {
        (fieldStaff + [owner, staff]).first { $0.key == key }
    }

    /// The person the demo signs in as.
    public static func person(for account: DemoScenario.Account) -> DemoPerson {
        switch account {
        case .guard: return securityGuard
        case .siteSupervisor: return supervisor
        case .company: return owner
        case .companyStaff: return staff
        }
    }

    private static func employee(
        _ key: String,
        _ name: String,
        _ site: DemoSite?,
        _ shift: DemoShift?,
        _ weekOffDay: Int,
        _ number: String
    ) -> DemoPerson {
        let digits = number.filter(\.isNumber)
        return DemoPerson(
            key: key, name: name, accountType: .guard, site: site, shift: shift,
            weekOffDay: weekOffDay, employeeNumber: number, mobile: "+965 6555\(digits)"
        )
    }
}
#endif
