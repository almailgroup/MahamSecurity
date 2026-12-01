#if DEBUG
import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// A moment given in Kuwait time (`2026-12-01T09:41:00`), which is UTC+3 all year.
func kuwaitTime(_ text: String) throws -> Date {
    let utc = try #require(try? Date.ISO8601FormatStyle().parse(text + "Z"))
    return utc.addingTimeInterval(-3 * 3600)
}

@Suite("Demo mode: Kuwait's clock and the sample shifts")
struct DemoCalendarTests {
    @Test("days are counted in Kuwait, not in the device's zone")
    func kuwaitDays() throws {
        // 01:30 in Kuwait is still the evening before in UTC.
        let calendar = DemoCalendar(now: try kuwaitTime("2026-12-01T01:30:00"))
        #expect(calendar.dayText(0) == "2026-12-01")
        #expect(calendar.dayText(-1) == "2026-11-30")
        #expect(calendar.dayText(31) == "2027-01-01")
        #expect(calendar.offset(ofDay: "2026-11-30") == -1)
        #expect(calendar.offset(ofDay: "2026-12-01") == 0)
        #expect(calendar.offset(ofDay: "not a day") == nil)
        #expect(calendar.startOfDay(0) == (try kuwaitTime("2026-12-01T00:00:00")))
        #expect(calendar.moment(day: -1, minutes: 22 * 60 + 30) == (try kuwaitTime("2026-11-30T22:30:00")))
        // 4 December 2026 is a Friday.
        #expect(calendar.weekday(ofDay: 3) == 6)
        #expect(calendar.firstDayOfMonth(monthsBack: 0) == 0)
        #expect(calendar.firstDayOfMonth(monthsBack: 1) == -30)
        #expect(calendar.firstDayOfMonth(monthsBack: -1) == 31)
    }

    @Test("the three shifts are eight hours each and named as the app translates them")
    func shifts() {
        #expect(DemoShift.all.map(\.name) == ["Morning", "Afternoon", "Evening"])
        #expect(DemoShift.morning.startTime == "06:00")
        #expect(DemoShift.morning.endTime == "14:00")
        #expect(DemoShift.afternoon.endTime == "22:00")
        #expect(DemoShift.evening.startTime == "22:00")
        #expect(DemoShift.evening.endTime == "06:00")
        for shift in DemoShift.all {
            #expect(NamedShift.title(for: shift.name) != nil)
        }
    }

    @Test("the running shift and the next one, around the clock", arguments: [
        ("05:59", "Evening", -1, "Morning", 0),
        ("06:00", "Morning", 0, "Afternoon", 0),
        ("09:41", "Morning", 0, "Afternoon", 0),
        ("14:00", "Afternoon", 0, "Evening", 0),
        ("21:59", "Afternoon", 0, "Evening", 0),
        ("22:00", "Evening", 0, "Morning", 1),
        ("23:30", "Evening", 0, "Morning", 1),
        ("00:15", "Evening", -1, "Morning", 0),
    ])
    func currentAndNext(time: String, current: String, currentDay: Int, next: String, nextDay: Int) throws {
        let now = try kuwaitTime("2026-12-01T\(time):00")
        let calendar = DemoCalendar(now: now)

        #expect(calendar.currentShift.shift.name == current)
        #expect(calendar.currentShift.day == currentDay)
        #expect(calendar.currentShift.contains(now))
        #expect(calendar.nextShift.shift.name == next)
        #expect(calendar.nextShift.day == nextDay)
        #expect(calendar.nextShift.start > now)
        #expect(calendar.nextShift.end.timeIntervalSince(calendar.nextShift.start) == 8 * 3600)
    }
}
#endif
