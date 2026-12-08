import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Call and View on map")
@MainActor
struct ContactLinksTests {
    @Test("a number is dialled as written, without its spaces and signs, keeping a leading plus")
    func call() {
        #expect(ContactLinks.call("+965 5551-2345")?.absoluteString == "tel:+96555512345")
        #expect(ContactLinks.call(" (965) 2223.3344 ")?.absoluteString == "tel:96522233344")
        // Arabic-Indic digits, as an Arabic keyboard types them.
        #expect(ContactLinks.call("٩٩٨٨٧٧٦٦")?.absoluteString == "tel:99887766")
        // A plus inside the number is not a country prefix.
        #expect(ContactLinks.call("112+")?.absoluteString == "tel:112")
    }

    @Test("nothing to dial offers no Call")
    func noCall() {
        #expect(ContactLinks.call(nil) == nil)
        #expect(ContactLinks.call("") == nil)
        #expect(ContactLinks.call("-") == nil)
        #expect(ContactLinks.call("+12") == nil)
    }

    @Test("a position opens Apple Maps at that point, named by the address")
    func map() throws {
        let url = try #require(ContactLinks.map(at: GeoPoint(longitude: 47.9776, latitude: 29.3763), label: "Tower A, Gulf Road"))
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        #expect(url.host == "maps.apple.com")
        #expect(items.first { $0.name == "ll" }?.value == "29.3763,47.9776")
        #expect(items.first { $0.name == "q" }?.value == "Tower A, Gulf Road")
    }

    @Test("an address without a position, or at zero, offers no View on map")
    func noMap() {
        #expect(ContactLinks.map(at: nil, label: "Tower A") == nil)
        #expect(ContactLinks.map(at: GeoPoint(longitude: 0, latitude: 0), label: "Tower A") == nil)
    }

    @Test("Home's schedule card, the shift details and the site details offer the map where the site has a position")
    func screens() {
        let site = ScheduleSite(
            id: "site-1",
            name: "Tower A",
            address: Address(fullAddress: "Block 4, Kuwait City"),
            location: GeoPoint(longitude: 47.9776, latitude: 29.3763)
        )
        let placed = AssignedShift(id: "a-1", siteID: "site-1", site: site)
        var unplaced = placed
        unplaced.site?.location = nil

        guard case .assignments(let entries, _) = TodaySchedule.all(shifts: [placed, unplaced], isLoading: false, failure: nil) else {
            Issue.record("Expected the assignments.")
            return
        }
        #expect(entries[0].mapURL?.host == "maps.apple.com")
        #expect(entries[1].mapURL == nil)

        let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { HomeSample.now })
        #expect(ShiftDetails(shift: placed, clock: clock).addressMapURL?.host == "maps.apple.com")
        #expect(ShiftDetails(shift: unplaced, clock: clock).addressMapURL == nil)
    }
}
