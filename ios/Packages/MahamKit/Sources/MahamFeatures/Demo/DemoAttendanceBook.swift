#if DEBUG
import Foundation
import MahamCore

/// One day of one person in the sample attendance.
struct DemoDay: Sendable, Hashable {
    enum Kind: Sendable, Hashable {
        /// The shift has not begun, or the person has not arrived yet.
        case scheduled
        case present
        case absent
        case leave
        case weekOff

        /// `status`: what was decided for the day.
        var statusCode: Int {
            switch self {
            case .scheduled: return AttendanceDayStatus.scheduled.rawValue
            case .present: return AttendanceDayStatus.present.rawValue
            case .absent: return AttendanceDayStatus.absent.rawValue
            case .leave: return AttendanceDayStatus.leave.rawValue
            case .weekOff: return AttendanceDayStatus.weekOff.rawValue
            }
        }
    }

    struct Visit: Sendable, Hashable {
        let checkIn: Date
        let checkOut: Date?
        var isAutoCheckedOut = false
    }

    /// A late check-in's request, with the answers of the site supervisor and the company.
    struct LateArrival: Sendable, Hashable {
        let siteStatus: AttendanceApprovalStatus
        let companyStatus: AttendanceApprovalStatus

        /// The outcome written on the visit once both have answered.
        var outcome: AttendanceApprovalStatus? {
            siteStatus == .approved && companyStatus == .approved ? .approved : nil
        }
    }

    let person: DemoPerson
    /// The calendar day the shift starts on, as an offset from today.
    let offset: Int
    let shift: DemoShift
    let kind: Kind
    let visits: [Visit]
    let lateArrival: LateArrival?

    var isOpen: Bool { visits.contains { $0.checkOut == nil } }
}

/// The attendance of everyone in the sample company, made up day by day from each
/// person's shift, so that any range of days can be asked for. A day comes out the same
/// every time it is asked for, so a list and the detail of one of its days agree.
struct DemoAttendanceBook: Sendable {
    /// How far back anyone's attendance goes: enough for the six months the own
    /// attendance screen offers.
    static let historyDays = 200

    let scenario: DemoScenario
    let calendar: DemoCalendar

    // MARK: Shifts

    /// The guard and the supervisor the demo signs in as work the shift that runs now when
    /// they are checked in, and the next one when they are not. Everyone else keeps their
    /// usual shift.
    func shift(of person: DemoPerson) -> DemoShift? {
        guard isSignInPerson(person) else { return person.shift }
        return isCheckedIn(person) ? calendar.currentShift.shift : calendar.nextShift.shift
    }

    private func isSignInPerson(_ person: DemoPerson) -> Bool {
        person == DemoCompany.securityGuard || person == DemoCompany.supervisor
    }

    /// The signed-in person follows the scenario; the other one is at work.
    private func isCheckedIn(_ person: DemoPerson) -> Bool {
        DemoCompany.person(for: scenario.account) == person ? scenario.isCheckedIn : true
    }

    // MARK: Days

    /// The person's days between two offsets, both included, newest first.
    func days(of person: DemoPerson, from first: Int, to last: Int) -> [DemoDay] {
        guard first <= last else { return [] }
        return (first...last).reversed().compactMap { day(of: person, offset: $0) }
    }

    /// The person's day `offset` days from today. Nil when they had no shift that day.
    func day(of person: DemoPerson, offset: Int) -> DemoDay? {
        guard let shift = shift(of: person), offset >= -Self.historyDays else { return nil }
        let occurrence = calendar.occurrence(of: shift, onDay: offset)
        let now = calendar.now

        if occurrence.start > now {
            // Only today's coming shift has a record yet, and none while yesterday's
            // night shift is still running.
            let previous = calendar.occurrence(of: shift, onDay: offset - 1)
            guard offset == 0, !previous.contains(now) else { return nil }
            return make(person, offset, shift, isOnLeaveToday(person, offset) ? .leave : .scheduled)
        }

        if occurrence.contains(now) {
            if isOnLeaveToday(person, offset) { return make(person, offset, shift, .leave) }
            let late = lateMinutes(of: person, offset: offset)
            // The signed-in person came six minutes early to the shift on screen.
            let early = isSignInPerson(person) ? 6 : earlyMinutes(of: person, offset: offset)
            let arrival = late.map { occurrence.start.addingTimeInterval(TimeInterval($0 * 60)) }
                ?? occurrence.start.addingTimeInterval(-TimeInterval(early * 60))
            guard arrival <= now else { return make(person, offset, shift, .scheduled) }
            return DemoDay(
                person: person, offset: offset, shift: shift, kind: .present,
                visits: [DemoDay.Visit(checkIn: arrival, checkOut: nil)],
                lateArrival: late.map { _ in lateArrival(of: person, offset: offset, isToday: true) }
            )
        }

        return finishedDay(of: person, offset: offset, occurrence: occurrence)
    }

    private func finishedDay(of person: DemoPerson, offset: Int, occurrence: DemoShiftOccurrence) -> DemoDay {
        let shift = occurrence.shift
        if isOnLeaveToday(person, offset) || (person.key == "ahmed" && offset == -9) {
            return make(person, offset, shift, .leave)
        }
        if (person.key == "ahmed" && offset == -16) || (person.key == "tariq" && offset == -1) {
            return make(person, offset, shift, .absent)
        }
        // The days written out below happen whatever day of the week they fall on, so
        // that the screens that show them always find them.
        if !Self.plannedDays.contains(PlannedDay(key: person.key, offset: offset)),
           calendar.weekday(ofDay: offset) == person.weekOffDay {
            return make(person, offset, shift, .weekOff)
        }

        let start = occurrence.start
        let end = occurrence.end
        let leave = end.addingTimeInterval(TimeInterval(leavingMinutes(of: person, offset: offset) * 60))
        if person.key == "ahmed" && offset == -5 {
            // A break in the middle of the shift, checked out and in again.
            let visits = [
                DemoDay.Visit(checkIn: start.addingTimeInterval(-4 * 60), checkOut: start.addingTimeInterval(245 * 60)),
                DemoDay.Visit(checkIn: start.addingTimeInterval(280 * 60), checkOut: leave),
            ]
            return DemoDay(person: person, offset: offset, shift: shift, kind: .present, visits: visits, lateArrival: nil)
        }
        if person.key == "ahmed" && offset == -12 {
            // Forgot to check out; the server ended the visit an hour after the shift.
            let visit = DemoDay.Visit(
                checkIn: start.addingTimeInterval(-5 * 60),
                checkOut: end.addingTimeInterval(60 * 60),
                isAutoCheckedOut: true
            )
            return DemoDay(person: person, offset: offset, shift: shift, kind: .present, visits: [visit], lateArrival: nil)
        }
        let late = lateMinutes(of: person, offset: offset)
        let arrival = late.map { start.addingTimeInterval(TimeInterval($0 * 60)) }
            ?? start.addingTimeInterval(-TimeInterval(earlyMinutes(of: person, offset: offset) * 60))
        return DemoDay(
            person: person, offset: offset, shift: shift, kind: .present,
            visits: [DemoDay.Visit(checkIn: arrival, checkOut: leave)],
            lateArrival: late.map { _ in lateArrival(of: person, offset: offset, isToday: false) }
        )
    }

    private func make(_ person: DemoPerson, _ offset: Int, _ shift: DemoShift, _ kind: DemoDay.Kind) -> DemoDay {
        DemoDay(person: person, offset: offset, shift: shift, kind: kind, visits: [], lateArrival: nil)
    }

    // MARK: Variation

    private struct PlannedDay: Hashable {
        let key: String
        let offset: Int
    }

    /// Finished days with something of their own: a late arrival, a break, a missed
    /// check-out.
    private static let plannedDays: Set<PlannedDay> = [
        PlannedDay(key: "ahmed", offset: -2),
        PlannedDay(key: "ahmed", offset: -5),
        PlannedDay(key: "ahmed", offset: -12),
        PlannedDay(key: "bilal", offset: -1),
    ]

    /// A number that differs from person to person and day to day, the same on every call.
    private func seed(_ person: DemoPerson, _ offset: Int) -> Int {
        let index = DemoCompany.fieldStaff.firstIndex(of: person) ?? 0
        return index * 37 + abs(offset) * 11
    }

    /// Minutes early on an ordinary day.
    private func earlyMinutes(of person: DemoPerson, offset: Int) -> Int {
        2 + seed(person, offset) % 9
    }

    private func leavingMinutes(of person: DemoPerson, offset: Int) -> Int {
        1 + (seed(person, offset) * 7) % 9
    }

    /// Minutes late, on the days a person arrives late. Never on a day the signed-in
    /// person is at work now, so that Home shows an ordinary shift.
    private func lateMinutes(of person: DemoPerson, offset: Int) -> Int? {
        switch (person.key, offset) {
        case ("ahmed", -2): return 14
        case ("bilal", 0): return 11
        case ("bilal", -1): return 18
        default:
            guard offset < 0, !isSignInPerson(person) else { return nil }
            return seed(person, offset) % 23 == 4 ? 6 + seed(person, offset) % 12 : nil
        }
    }

    private func lateArrival(of person: DemoPerson, offset: Int, isToday: Bool) -> DemoDay.LateArrival {
        if isToday {
            return DemoDay.LateArrival(siteStatus: .pending, companyStatus: .pending)
        }
        if person.key == "bilal" && offset == -1 {
            // Approved by the supervisor, waiting for the company.
            return DemoDay.LateArrival(siteStatus: .approved, companyStatus: .pending)
        }
        return DemoDay.LateArrival(siteStatus: .approved, companyStatus: .approved)
    }

    private func isOnLeaveToday(_ person: DemoPerson, _ offset: Int) -> Bool {
        person.key == "arjun" && offset == 0
    }

    // MARK: Lookups

    /// The day of a record id made by `DemoPayloads.dayID(of:)`.
    func day(withID id: String) -> DemoDay? {
        let parts = id.split(separator: "-")
        // demo-day-<key>-<yyyyMMdd>
        guard parts.count == 4, parts[0] == "demo", parts[1] == "day",
              let person = DemoCompany.person(key: String(parts[2])),
              let offset = offset(ofCompactDay: String(parts[3]))
        else { return nil }
        return day(of: person, offset: offset)
    }

    private func offset(ofCompactDay text: String) -> Int? {
        guard text.count == 8 else { return nil }
        let year = text.prefix(4)
        let month = text.dropFirst(4).prefix(2)
        let day = text.suffix(2)
        return calendar.offset(ofDay: "\(year)-\(month)-\(day)")
    }

    /// The signed-in person's most recent day that is over and has punches: what
    /// "Attendance Info" shows in the demo.
    func latestFinishedDay(of person: DemoPerson) -> DemoDay? {
        for offset in stride(from: -1, through: -30, by: -1) {
            if let day = day(of: person, offset: offset), day.kind == .present, !day.isOpen {
                return day
            }
        }
        return nil
    }
}
#endif
