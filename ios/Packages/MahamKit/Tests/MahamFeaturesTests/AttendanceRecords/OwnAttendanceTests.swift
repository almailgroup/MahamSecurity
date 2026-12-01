import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("A person's own attendance")
@MainActor
struct OwnAttendanceModelTests {
    @Test("the first load asks for the last thirty days in the company's time zone")
    func firstLoad() async {
        let harness = await RecordsHarness(.guard)
        harness.attendance.outcome.set(.success([RecordSample.day()]))
        let model = harness.ownAttendance()

        await model.loadIfNeeded()
        await model.loadIfNeeded()

        // 22:13 UTC on the 14th is already the 15th in Kuwait.
        #expect(harness.attendance.requests.get() == [.init(from: "2023-10-16", to: "2023-11-15")])
        #expect(model.phase == .loaded)
        #expect(model.days.map(\.id) == ["day-1"])
        #expect(!model.isEmpty)
    }

    @Test("the strip offers thirty days and the six months before this one")
    func spans() async {
        let harness = await RecordsHarness(.guard)
        let spans = harness.ownAttendance().spans(languageCode: "en")

        #expect(spans.map(\.id) == [0, 1, 2, 3, 4, 5, 6])
        #expect(spans.map(\.monthName) == [nil, "OCT", "SEP", "AUG", "JUL", "JUN", "MAY"])
    }

    @Test("a month is asked for from its first day to its last")
    func monthRange() async {
        let harness = await RecordsHarness(.siteSupervisor)
        let model = harness.ownAttendance()
        let spans = model.spans(languageCode: "en")

        await model.select(spans[1])
        await model.select(spans[1])
        await model.select(spans[2])
        await model.select(spans[0])

        #expect(model.selectedSpan == 0)
        #expect(harness.attendance.requests.get() == [
            .init(from: "2023-10-01", to: "2023-10-31"),
            .init(from: "2023-09-01", to: "2023-09-30"),
            .init(from: "2023-10-16", to: "2023-11-15"),
        ])
    }

    @Test("a failed load shows the error, and retrying loads the same span")
    func failure() async {
        let harness = await RecordsHarness(.guard)
        harness.attendance.outcome.set(.failure(.noConnection))
        let model = harness.ownAttendance()

        await model.loadIfNeeded()
        #expect(model.phase == .failed(APIError.noConnection.summary))
        #expect(model.days.isEmpty)
        #expect(!model.isEmpty)

        harness.attendance.outcome.set(.success([]))
        await model.load()
        #expect(model.phase == .loaded)
        #expect(model.isEmpty)
        #expect(harness.attendance.requests.get().count == 2)
    }

    @Test("a worked day shows its hours, the map and the log")
    func workedRow() async {
        let harness = await RecordsHarness(.guard)
        let row = OwnAttendanceModel.row(for: RecordSample.day(), index: 0, clock: harness.clock, languageCode: "en")

        #expect(row.id == "day-1")
        #expect(row.dateText == "Nov 14, Tue")
        #expect(row.tintHex == nil)
        #expect(row.sideLabel == nil)
        #expect(row.detail == .worked(hours: "7h 50m", hasPunches: true))
    }

    @Test("a holiday, an absence and a leave without punches show only their name")
    func statusRows() async {
        let harness = await RecordsHarness(.guard)
        func row(_ day: DailyAttendance) -> OwnAttendanceRow {
            OwnAttendanceModel.row(for: day, index: 3, clock: harness.clock, languageCode: "en")
        }

        let holiday = row(RecordSample.day(nil, periods: [], status: .holiday, autoStatus: .holiday))
        #expect(holiday.id == "row-3")
        #expect(holiday.detail == .status("Holiday"))
        #expect(holiday.tintHex == 0x9DB339)
        #expect(holiday.sideLabel == nil)

        let absent = row(RecordSample.day(periods: [], status: .scheduled, autoStatus: .absent))
        #expect(absent.detail == .status("Absent"))
        #expect(absent.tintHex == 0xF1023B)

        let leave = row(RecordSample.day(periods: [], status: .leave, autoStatus: .leave))
        #expect(leave.detail == .status("Leave"))
        #expect(leave.tintHex == 0x9486BE)
    }

    @Test("a week off and a leave with punches are named beside the date and keep their hours")
    func sideLabels() async {
        let harness = await RecordsHarness(.guard)
        func row(_ day: DailyAttendance) -> OwnAttendanceRow {
            OwnAttendanceModel.row(for: day, index: 0, clock: harness.clock, languageCode: "en")
        }

        let weekOff = row(RecordSample.day(periods: [], status: .scheduled, autoStatus: .weekOff))
        #expect(weekOff.sideLabel == "W-OFF")
        #expect(weekOff.tintHex == 0xC2BAC8)
        #expect(weekOff.detail == .worked(hours: "7h 50m", hasPunches: false))

        let workedLeave = row(RecordSample.day(status: .leave, autoStatus: .leave))
        #expect(workedLeave.sideLabel == "Leave")
        #expect(workedLeave.detail == .worked(hours: "7h 50m", hasPunches: true))

        let scheduled = row(RecordSample.day(periods: [], status: .scheduled, autoStatus: .scheduled))
        #expect(scheduled.tintHex == nil)
        #expect(scheduled.sideLabel == nil)
    }

    @Test("the time log lists the visits in order with the shift's name and hours")
    func timeLog() async {
        let harness = await RecordsHarness(.guard)
        var auto = RecordSample.visit("second", checkIn: "10:30:15", checkOut: "13:00:00")
        auto.isAutoCheckedOut = true
        let day = RecordSample.day(periods: [
            RecordSample.visit("open", checkIn: "13:30:00", checkOut: nil),
            auto,
            RecordSample.visit("first", checkIn: "05:00:05", checkOut: "10:00:00"),
        ])

        let log = OwnAttendanceModel.timeLog(for: day, id: "day-1", clock: harness.clock, languageCode: "en")

        #expect(log.shiftName == .morning)
        #expect(log.dateText == "Nov 14")
        #expect(log.startTime == "08:00 AM")
        #expect(log.endTime == "04:00 PM")
        #expect(log.entries.map(\.checkIn) == ["08:00:05 AM", "01:30:15 PM", "04:30:00 PM"])
        #expect(log.entries.map(\.checkOut) == ["01:00:00 PM", "04:00:00 PM", nil])
        #expect(log.entries.map(\.isAutoCheckedOut) == [false, true, false])
    }

    @Test("the map of a day carries the user's own name and every punch that has a time")
    func map() async {
        let harness = await RecordsHarness(.guard)
        var visit = RecordSample.visit(checkIn: "05:00:00", checkOut: nil)
        visit.checkInPlace = RecordSample.place("Gate 1")
        let model = harness.ownAttendance()
        let row = OwnAttendanceModel.row(
            for: RecordSample.day(periods: [visit]), index: 0, clock: harness.clock, languageCode: "en"
        )

        let request = model.map(for: row)

        #expect(request.personName == "sara ahmed")
        #expect(request.stops.map(\.id) == ["0-in"])
        #expect(request.stops.first?.time == "08:00 AM")
        #expect(request.stops.first?.address == "Gate 1")
        #expect(request.stops.first?.coordinatesText == "29.3, 47.9")
    }
}

@Suite("The attendance map")
@MainActor
struct AttendanceMapModelTests {
    @Test("the punches are listed in the order they happened and the first is chosen")
    func stops() async {
        let harness = await RecordsHarness(.company)
        var early = RecordSample.visit("early", checkIn: "05:00:00", checkOut: "09:00:00")
        early.checkInPlace = RecordSample.place("Gate 1")
        early.checkOutPlace = AttendancePlace(address: nil, point: nil)
        let late = RecordSample.visit("late", checkIn: "10:00:00", checkOut: nil)
        let request = AttendanceMapRequest(
            day: RecordSample.day(periods: [late, early]), personName: "Sara", clock: harness.clock
        )
        let model = AttendanceMapModel(request: request)

        #expect(model.personName == "Sara")
        #expect(model.stops.map(\.id) == ["0-in", "0-out", "1-in"])
        #expect(model.stops.map(\.title) == [.checkIn, .checkOut, .checkIn])
        #expect(model.stops.map(\.time) == ["08:00 AM", "12:00 PM", "01:00 PM"])
        // A place without an address reads "-"; a punch without a place has no card.
        #expect(model.stops.map(\.address) == ["Gate 1", "-", nil])
        #expect(model.stops[1].point == nil)
        #expect(model.stops[1].coordinatesText == nil)
        #expect(model.selected?.id == "0-in")
        #expect(model.showsStops)

        model.select(model.stops[2])
        #expect(model.selected?.id == "1-in")
        #expect(model.isSelected(model.stops[2]))
        #expect(!model.isSelected(model.stops[0]))
    }

    @Test("one punch alone opens the map on itself")
    func singlePunch() async {
        let harness = await RecordsHarness(.guard)
        var visit = RecordSample.visit()
        visit.checkOutPlace = RecordSample.place("Gate 2", longitude: 48, latitude: 29)
        let model = AttendanceMapModel(request: AttendanceMapRequest(period: visit, side: .checkOut, clock: harness.clock))

        #expect(model.personName == nil)
        #expect(model.stops.map(\.id) == ["0-out"])
        #expect(model.selected?.point == GeoPoint(longitude: 48, latitude: 29))
        #expect(!model.showsStops)
    }

    @Test("a day without a timed punch has nothing to show")
    func empty() async {
        let harness = await RecordsHarness(.guard)
        let day = RecordSample.day(periods: [RecordSample.visit(checkIn: nil, checkOut: nil)])
        let model = AttendanceMapModel(request: AttendanceMapRequest(day: day, personName: nil, clock: harness.clock))

        #expect(model.stops.isEmpty)
        #expect(model.selected == nil)
    }
}

@Suite("Attendance Info: one day of the user's own")
@MainActor
struct AttendanceInfoModelTests {
    @Test("the day is fetched by its id and written in the company's time")
    func load() async {
        let harness = await RecordsHarness(.guard)
        var first = RecordSample.visit("first", checkIn: "05:00:05", checkOut: "09:00:00")
        first.checkInPlace = RecordSample.place("Gate 1")
        first.checkOutPlace = AttendancePlace(address: Address(fullAddress: "Gate 2"), point: nil)
        let second = RecordSample.visit("second", checkIn: "10:00:00", checkOut: nil)
        harness.attendance.dayOutcomes.set([.success(RecordSample.day(periods: [first, second]))])
        let model = harness.info("day-1")

        await model.loadIfNeeded()
        await model.loadIfNeeded()

        #expect(harness.attendance.dayRequests.get() == ["day-1"])
        #expect(model.phase == .loaded)
        #expect(!model.isEmpty)
        #expect(model.dateText(languageCode: "en") == "14 Nov Tuesday")
        #expect(model.shiftHours?.name == .morning)
        #expect(model.shiftHours?.start == "08:00 AM")
        #expect(model.shiftHours?.end == "04:00 PM")
        #expect(model.clockIn(languageCode: "en") == "08:00 AM")
        // The last visit is still open.
        #expect(model.clockOut(languageCode: "en") == nil)

        let visits = model.visits(languageCode: "en")
        #expect(visits.map(\.checkIn) == ["08:00:05 AM", "01:00:00 PM"])
        #expect(visits.map(\.checkOut) == ["12:00:00 PM", nil])
        #expect(visits.map(\.checkInAddress) == ["Gate 1", ""])
        #expect(visits.map(\.checkOutAddress) == ["Gate 2", ""])
        #expect(model.map(for: visits[0], side: .checkIn)?.stops.map(\.id) == ["0-in"])
        // No position, no map.
        #expect(model.map(for: visits[0], side: .checkOut) == nil)
        #expect(model.map(for: visits[1], side: .checkIn) == nil)
    }

    @Test("a day without a shift start shows no shift line, and one without punches is empty")
    func emptyDay() async {
        let harness = await RecordsHarness(.guard)
        var day = RecordSample.day(periods: [])
        day.shift = ShiftTiming(id: "s", name: "Night", startTime: "", endTime: "06:00")
        harness.attendance.dayOutcomes.set([.success(day)])
        let model = harness.info("day-1")

        await model.loadIfNeeded()

        #expect(model.isEmpty)
        #expect(model.shiftHours == nil)
        #expect(model.clockIn(languageCode: "en") == "")
    }

    @Test("opened without a day, nothing is asked for and the screen is empty")
    func noID() async {
        let harness = await RecordsHarness(.guard)
        let model = harness.info(nil)

        await model.loadIfNeeded()

        #expect(harness.attendance.dayRequests.get().isEmpty)
        #expect(model.phase == .loaded)
        #expect(model.isEmpty)
    }

    @Test("a failed load shows the error and can be retried")
    func failure() async {
        let harness = await RecordsHarness(.guard)
        harness.attendance.dayOutcomes.set([.failure(.timeout), .success(RecordSample.day())])
        let model = harness.info("day-1")

        await model.loadIfNeeded()
        #expect(model.phase == .failed(APIError.timeout.summary))
        #expect(!model.isEmpty)

        await model.load()
        #expect(model.phase == .loaded)
        #expect(model.day?.id == "day-1")
    }

    @Test("the info button leads to the whole of the user's own attendance")
    func history() async {
        let harness = await RecordsHarness(.guard)
        harness.info("day-1").openHistory()

        #expect(harness.pushed == [.ownAttendance])
    }
}
