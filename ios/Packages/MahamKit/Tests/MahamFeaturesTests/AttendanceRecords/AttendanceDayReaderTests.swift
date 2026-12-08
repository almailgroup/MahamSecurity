import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("How a day of attendance is read")
struct AttendanceDayReaderTests {
    private func request(_ site: AttendanceApprovalStatus?, _ company: AttendanceApprovalStatus?) -> AttendanceApprovalRequest {
        AttendanceApprovalRequest(id: "appr", siteStatus: site, companyStatus: company)
    }

    @Test("the six statuses keep the Flutter app's labels and colours")
    func statusStyle() {
        #expect(AttendanceDayStatus.allCases.map(\.label) == ["Present", "Absent", "Leave", "Holiday", "W-OFF", "Schedule"])
        #expect(AttendanceDayStatus.allCases.map(\.colorHex) == [0x4CAF50, 0xF1023B, 0x9486BE, 0x9DB339, 0xC2BAC8, 0x876A14])
        #expect(AttendanceDayStatus.allCases.filter(\.isNamedOnCard) == [.absent, .leave, .holiday, .weekOff])
        #expect(AttendanceApprovalStatus.allCases.map(\.label) == [.pending, .approved, .rejected, .escalated])
        #expect(AttendanceApprovalStatus.allCases.map(\.colorHex) == [0xF5AF19, 0x00AA73, 0xF1023B, 0x3B82F6])
    }

    @Test("a decided leave, holiday or week off wins over what the punches say")
    func shownStatus() {
        #expect(AttendanceDayReader.shownStatus(of: RecordSample.day(status: .leave, autoStatus: .present)) == .leave)
        #expect(AttendanceDayReader.shownStatus(of: RecordSample.day(status: .holiday, autoStatus: .absent)) == .holiday)
        #expect(AttendanceDayReader.shownStatus(of: RecordSample.day(status: .weekOff, autoStatus: nil)) == .weekOff)
        #expect(AttendanceDayReader.shownStatus(of: RecordSample.day(status: .present, autoStatus: .absent)) == .absent)
        #expect(AttendanceDayReader.shownStatus(of: RecordSample.day(status: .scheduled, autoStatus: nil)) == nil)
    }

    @Test("visits are ordered by check-in, and one without a check-in comes last")
    func sorting() {
        let day = RecordSample.day(periods: [
            RecordSample.visit("late", checkIn: "09:00:00"),
            RecordSample.visit("none", checkIn: nil),
            RecordSample.visit("early", checkIn: "05:00:00"),
        ])

        #expect(AttendanceDayReader.sortedPeriods(of: day).map(\.id) == ["early", "late", "none"])
    }

    @Test("hours are written padded on a card and unpadded in a person's own list")
    func hours() {
        #expect(AttendanceDayReader.paddedHours(minutes: 485) == "08h 05m")
        #expect(AttendanceDayReader.paddedHours(minutes: nil) == "00h 00m")
        #expect(AttendanceDayReader.hours(minutes: 485) == "8h 05m")
        #expect(AttendanceDayReader.hours(minutes: 725) == "12h 05m")
        #expect(AttendanceDayReader.hours(minutes: nil) == "0h 00m")
        #expect(AttendanceDayReader.amountText(5) == "5")
        #expect(AttendanceDayReader.amountText(2.5) == "2.5")
    }

    @Test("an open request counts for the site until it answers, then for the company")
    func backlog() {
        var visit = RecordSample.visit()
        visit.checkInApproval = request(.pending, .pending)
        visit.checkOutApproval = request(.approved, .pending)
        #expect(AttendanceDayReader.backlog(of: visit) == AttendanceApprovalBacklog(sitePending: 1, awaitingCompany: 1))

        var second = RecordSample.visit("visit-2")
        // Without a request, the visit's own pending status counts for the site.
        second.checkInApprovalStatus = .pending
        let day = RecordSample.day(periods: [visit, second])
        #expect(AttendanceDayReader.backlog(of: day) == AttendanceApprovalBacklog(sitePending: 2, awaitingCompany: 1))
        #expect(AttendanceDayReader.backlog(of: day).hasPending)
    }

    @Test("a closed side counts for nobody")
    func resolved() {
        var visit = RecordSample.visit()
        visit.checkInApproval = request(.pending, .pending)
        visit.checkInApprovalStatus = .rejected
        visit.checkOutApproval = request(.approved, .approved)
        #expect(!AttendanceDayReader.backlog(of: visit).hasPending)
        #expect(AttendanceDayReader.openRequest(of: visit, side: .checkIn) == nil)
        #expect(AttendanceDayReader.openRequest(of: visit, side: .checkOut) == nil)

        // The site rejected: nothing waits for anyone.
        visit = RecordSample.visit()
        visit.checkInApproval = request(.rejected, .pending)
        #expect(!AttendanceDayReader.backlog(of: visit).hasPending)
        #expect(AttendanceDayReader.openRequest(of: visit, side: .checkIn) == nil)
    }

    @Test("the open request of a side is found while it waits")
    func openRequest() {
        var visit = RecordSample.visit()
        visit.checkOutApproval = request(.approved, .pending)
        #expect(AttendanceDayReader.openRequest(of: visit, side: .checkOut) == request(.approved, .pending))
        #expect(AttendanceDayReader.openRequest(of: visit, side: .checkIn) == nil)
    }

    @Test("the company answers while its status is pending; a site supervisor only before anyone has")
    func whoAnswers() {
        let fresh = request(.pending, .pending)
        let siteApproved = request(.approved, .pending)
        for company in [AccountType.company, .companyRole] {
            #expect(AttendanceDayReader.canAnswer(fresh, as: company))
            #expect(AttendanceDayReader.canAnswer(siteApproved, as: company))
            #expect(!AttendanceDayReader.canAnswer(request(.approved, .approved), as: company))
        }
        #expect(AttendanceDayReader.canAnswer(fresh, as: .siteSupervisor))
        #expect(!AttendanceDayReader.canAnswer(siteApproved, as: .siteSupervisor))
        #expect(!AttendanceDayReader.canAnswer(fresh, as: .guard))
    }

    @Test("a card names the manual action first, then a rejected approval's")
    func cardAction() {
        var day = RecordSample.day()
        #expect(AttendanceDayReader.cardAction(of: day) == nil)

        day.hasApprovalRejection = true
        day.approvalRejectionActionType = 3
        day.periods[0].checkInPenaltyAmount = 1.5
        day.periods[0].checkOutPenaltyAmount = 4
        #expect(AttendanceDayReader.cardAction(of: day) == AttendanceDayAction(
            title: .attendanceApprovalPenaltyDeduction, amount: "4", tone: .danger
        ))
        day.approvalRejectionActionType = 2
        #expect(AttendanceDayReader.cardAction(of: day) == AttendanceDayAction(title: .attendanceApprovalHalfDay, tone: .warning))
        day.approvalRejectionActionType = 1
        #expect(AttendanceDayReader.cardAction(of: day) == AttendanceDayAction(title: .attendanceApprovalAbsent, tone: .danger))

        day.hasManualEntryAction = true
        day.manualEntryActionType = 1
        day.manualEntryPenaltyAmount = 2.5
        #expect(AttendanceDayReader.cardAction(of: day) == AttendanceDayAction(
            title: .attendanceApprovalPenaltyDeduction, amount: "2.5", tone: .danger
        ))
        day.manualEntryActionType = 3
        #expect(AttendanceDayReader.cardAction(of: day) == AttendanceDayAction(title: .attendanceApprovalAbsent, tone: .danger))
    }

    @Test("the final action of a manual entry says so")
    func manualFinalAction() {
        var day = RecordSample.day()
        day.hasManualEntryAction = true
        day.manualEntryActionType = 1
        day.manualEntryPenaltyAmount = 3
        #expect(AttendanceDayReader.finalAction(of: day) == AttendanceDayAction(
            title: .attendanceDeductPenalty, amount: "3", tone: .danger, source: .attendanceFromManualEntry
        ))
        day.manualEntryActionType = 2
        #expect(AttendanceDayReader.finalAction(of: day)?.title == .attendanceApprovalHalfDay)
        #expect(AttendanceDayReader.finalAction(of: day)?.tone == .warning)
        // A manual action of an unknown kind hides the day's other action too.
        day.manualEntryActionType = nil
        day.dayFinalActionType = 1
        #expect(AttendanceDayReader.finalAction(of: day) == nil)
    }

    @Test("the final action names where it came from")
    func finalActionSource() {
        var day = RecordSample.day()
        #expect(AttendanceDayReader.finalAction(of: day) == nil)

        day.dayFinalActionType = 3
        day.dayFinalActionSource = 2
        day.periods[0].checkOutPenaltyAmount = 6
        #expect(AttendanceDayReader.finalAction(of: day) == AttendanceDayAction(
            title: .attendanceDeductPenalty, amount: "6", tone: .danger, source: .attendanceFromMissedSelfie
        ))

        day.dayFinalActionPenaltyAmount = 1.25
        day.dayFinalActionSource = 1
        day.dayFinalActionApprovalType = 2
        #expect(AttendanceDayReader.finalAction(of: day) == AttendanceDayAction(
            title: .attendanceDeductPenalty, amount: "1.25", tone: .danger, source: .attendanceFromEarlyCheckOut
        ))

        day.dayFinalActionApprovalType = 1
        day.dayFinalActionType = 1
        #expect(AttendanceDayReader.finalAction(of: day) == AttendanceDayAction(
            title: .attendanceApprovalAbsent, tone: .danger, source: .attendanceFromLateCheckIn
        ))

        // Without a final action the rejected approval stands in for it.
        day = RecordSample.day()
        day.hasApprovalRejection = true
        day.approvalRejectionActionType = 2
        #expect(AttendanceDayReader.finalAction(of: day) == AttendanceDayAction(
            title: .attendanceApprovalHalfDay, tone: .warning, source: .attendanceFromLateCheckIn
        ))
    }

    @Test("a pending manual change is named by what it asks for")
    func pendingTitles() {
        let titles = [1, 2, 3, 4, 5, 9].map { AttendanceDayReader.title(of: PendingManualEntry(actionType: $0)) }
        #expect(titles == [
            .attendanceApprovalPenalty, .attendanceApprovalHalfDay, .attendanceApprovalAbsent,
            .delete, .manualEntryAttendanceEdited, .pending,
        ])
        #expect(AttendanceDayReader.title(of: PendingManualEntry()) == .pending)
    }

    @Test("the badge of a manual entry shortens the name of whoever made it")
    func badgeInitials() {
        #expect(AttendanceDayReader.badgeInitials(of: nil) == "?")
        #expect(AttendanceDayReader.badgeInitials(of: "   ") == "?")
        #expect(AttendanceDayReader.badgeInitials(of: "ali") == "ALI")
        #expect(AttendanceDayReader.badgeInitials(of: "alexander") == "ALE")
        #expect(AttendanceDayReader.badgeInitials(of: "ali khan") == "A KHAN")
        #expect(AttendanceDayReader.badgeInitials(of: "sara  bint ahmed") == "SA")
        #expect(AttendanceDayReader.badgeInitials(of: "omar aziz / عمر عزيز") == "O AZIZ")
        #expect(AttendanceDayReader.capitalized("sara ahmed") == "Sara ahmed")
        #expect(AttendanceDayReader.capitalized("  ") == nil)
    }

    @Test("only the three named shifts have a translated name")
    func shiftNames() {
        #expect(NamedShift.title(for: "Morning") == .morning)
        #expect(NamedShift.title(for: "AFTERNOON") == .afternoon)
        #expect(NamedShift.title(for: "evening") == .evening)
        #expect(NamedShift.title(for: "Night") == nil)
        #expect(NamedShift.title(for: nil) == nil)
    }
}

@Suite("Small attendance rules")
@MainActor
struct AttendanceSupportTests {
    @Test("the Attendance row opens a guard's own days and a manager's employees")
    func screenKind() {
        #expect(AttendanceScreenKind(for: .guard) == .own)
        #expect(AttendanceScreenKind(for: .company) == .employees)
        #expect(AttendanceScreenKind(for: .companyRole) == .employees)
        #expect(AttendanceScreenKind(for: .siteSupervisor) == .employees)
        #expect(AttendanceScreenKind(for: .admin) == nil)
        #expect(AttendanceScreenKind(for: .unknown) == nil)
    }

    @Test("the new screens have the Flutter titles while they are not built")
    func routeTitles() {
        let day = RecordSample.day()
        #expect(Route.attendanceDetails(attendanceID: "x").title == .attendanceInfo)
        #expect(Route.attendanceDay(day).title == .viewAttendanceInfo)
        #expect(Route.manualAttendance(ManualAttendanceArguments(day: day, purpose: .add)).title == .addAttendance)
        #expect(Route.manualAttendance(ManualAttendanceArguments(day: day, purpose: .edit)).title == .editAttendance)
        #expect(Route.attendanceApprovalDecision(
            AttendanceApprovalDecisionArguments(requestID: "a", approves: true)
        ).title == .attendanceApproval)
    }

    @Test("requested selfies are numbered from one, with their source and times")
    func selfieReminders() async {
        let harness = await RecordsHarness(.company)
        var day = RecordSample.day()
        day.selfieReminders = [
            SelfieReminder(id: "r1", sentAt: RecordSample.time("06:00:00"), source: 1, imagePath: "a.jpg", uploadedAt: RecordSample.time("06:04:00")),
            SelfieReminder(id: nil, sentAt: nil, source: 2, imagePath: nil, uploadedAt: nil),
            SelfieReminder(id: "r3", source: 7),
        ]

        let rows = SelfieReminderRow.rows(for: day, clock: harness.clock)

        #expect(rows.map(\.id) == ["r1", "reminder-1", "r3"])
        #expect(rows.map(\.number) == [1, 2, 3])
        #expect(rows.map(\.source) == [.scheduled, .manual, .unknown])
        #expect(rows[0].sentTime == "09:00 AM")
        #expect(rows[0].uploadedTime == "09:04 AM")
        #expect(rows[1].sentTime == "--:--")
        #expect(rows[1].uploadedTime == "--:--")
        #expect(rows[0].imagePath == "a.jpg")
    }

    @Test("export formats carry their product names")
    func exportTitles() {
        #expect(AttendanceExportFormat.allCases.map(\.title) == ["Excel", "PDF"])
    }

    @Test("the status choices of the filter have the Flutter labels")
    func filterTitles() {
        #expect(AttendanceListFilter.allCases.map(\.title) == [.onTimeGuards, .lateCheckins, .attendanceApprovalAbsent, .leave])
    }
}

@Suite("Attendance photos")
struct AttendancePhotoURLTests {
    @Test("a stored path is read from the bucket and a complete address is used as it is")
    func photoURL() throws {
        let configuration = AppConfiguration(
            environment: "development",
            apiBaseURL: try #require(URL(string: "https://api.example.test/api")),
            socketURL: try #require(URL(string: "https://socket.example.test")),
            requestKeys: CipherKeys(key: String(repeating: "a", count: 32), iv: String(repeating: "b", count: 16)),
            responseKeys: CipherKeys(key: String(repeating: "c", count: 32), iv: String(repeating: "d", count: 16)),
            s3Bucket: "example-bucket",
            s3Region: "eu-west-2"
        )

        #expect(configuration.attendancePhotoURL("selfies/in.jpg")?.absoluteString
            == "https://example-bucket.s3.eu-west-2.amazonaws.com/selfies/in.jpg")
        #expect(configuration.attendancePhotoURL("https://cdn.example.test/in.jpg")?.absoluteString
            == "https://cdn.example.test/in.jpg")
        #expect(configuration.attendancePhotoURL(nil) == nil)
        #expect(configuration.attendancePhotoURL("  ") == nil)
    }
}
