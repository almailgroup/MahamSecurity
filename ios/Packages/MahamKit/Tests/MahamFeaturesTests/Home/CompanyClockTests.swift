import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Company time")
struct CompanyClockTests {
    private func clock(_ zone: String?, at date: Date = HomeSample.now) -> CompanyClock {
        CompanyClock(timeZoneName: zone, now: { date })
    }

    @Test("the calendar day is the company's, not UTC's")
    func days() {
        #expect(clock("Asia/Kuwait").today == "2023-11-15")
        #expect(clock("Asia/Kuwait").yesterday == "2023-11-14")
        #expect(clock("America/New_York").today == "2023-11-14")
        #expect(clock("America/New_York").yesterday == "2023-11-13")
    }

    @Test("an old zone name is still understood, an unknown one means Kuwait, none means the device")
    func zones() {
        #expect(CompanyClock.timeZone(named: "Asia/Calcutta").identifier == "Asia/Kolkata")
        #expect(CompanyClock.timeZone(named: "Mars/Olympus").identifier == "Asia/Kuwait")
        #expect(CompanyClock.timeZone(named: nil) == TimeZone.current)
        #expect(CompanyClock.timeZone(named: "  ") == TimeZone.current)
    }

    @Test("patterns are written in the company's zone with Western digits")
    func patterns() {
        let kuwait = clock("Asia/Kuwait")
        #expect(kuwait.text(HomeSample.now, pattern: "EEEE d, MMM y") == "Wednesday 15, Nov 2023")
        #expect(kuwait.text(HomeSample.now, pattern: "hh:mm:ss a") == "01:13:20 AM")
        #expect(kuwait.text(HomeSample.now, pattern: "dd-MM-yyyy") == "15-11-2023")
        let arabic = kuwait.text(HomeSample.now, pattern: "d MMM yyyy, hh:mm", languageCode: "ar")
        #expect(arabic.hasPrefix("15 "))
        #expect(arabic.hasSuffix("2023, 01:13"))
    }

    private static let ages: [(Double, RelativeAge)] = [
        (30, .justNow),
        (90, .minutes(1)),
        (3_580, .minutes(59)),
        (10_800, .hours(3)),
        (93_600, .days(1)),
        (2_505_600, .days(29)),
        (3_456_000, .date("06 Oct 2023")),
    ]

    @Test("an age is counted in whole minutes", arguments: ages)
    func age(secondsAgo: Double, expected: RelativeAge) {
        // Both moments are cut to the minute before they are compared, as in the Flutter
        // app. The clock stands 45 seconds into a minute.
        let now = Date(timeIntervalSince1970: 1_700_000_085)
        let then = now.addingTimeInterval(-secondsAgo)
        #expect(clock("Asia/Kuwait", at: now).age(of: then) == expected)
    }

    @Test("a moment in the minute before counts as a minute ago, however few seconds passed")
    func minuteBoundary() {
        let now = Date(timeIntervalSince1970: 1_700_000_040)
        #expect(clock("Asia/Kuwait", at: now).age(of: now.addingTimeInterval(-1)) == .minutes(1))
    }

    @Test("the short ages are written the Flutter way")
    func ageText() {
        #expect(RelativeAge.justNow.displayText == .key(.justNow))
        #expect(RelativeAge.minutes(5).displayText == .verbatim("5m"))
        #expect(RelativeAge.hours(2).displayText == .verbatim("2h"))
        #expect(RelativeAge.days(3).displayText == .verbatim("3d"))
    }

    @Test("whole days are counted between calendar days of the company")
    func daysSince() {
        let kuwait = clock("Asia/Kuwait")
        // Two hours ago is 23:13 on the 14th in Kuwait: yesterday.
        #expect(kuwait.daysSince(HomeSample.now.addingTimeInterval(-2 * 3600)) == 1)
        #expect(kuwait.daysSince(HomeSample.now.addingTimeInterval(-3600)) == 0)
        #expect(kuwait.daysSince(HomeSample.now.addingTimeInterval(-8 * 86_400)) == 8)
    }

    @Test("shift times are shown on a twelve-hour clock", arguments: [
        ("08:00", "08:00 AM"), ("00:15", "12:15 AM"), ("12:00", "12:00 PM"), ("23:59", "11:59 PM"),
        ("9:5", "09:05 AM"), ("16:30:00", "04:30 PM"), ("", ""), ("late", "late"), ("25:00", "25:00"),
    ])
    func twelveHour(time: String, expected: String) {
        #expect(CompanyClock.twelveHour(time) == expected)
    }

    @Test("a duration keeps counting hours past a day")
    func duration() {
        #expect(CompanyClock.durationText(seconds: 0) == "00:00:00")
        #expect(CompanyClock.durationText(seconds: 3_725) == "01:02:05")
        #expect(CompanyClock.durationText(seconds: 100 * 3600 + 59) == "100:00:59")
        #expect(CompanyClock.durationText(seconds: -5) == "00:00:00")
    }
}
