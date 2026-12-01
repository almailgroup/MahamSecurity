import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("The attendance filter sheet")
@MainActor
struct AttendanceFilterDraftTests {
    private func draft(
        _ harness: RecordsHarness,
        applied: AttendanceFilters = AttendanceFilters(),
        showsSiteFilter: Bool = true,
        createdAt: Date? = HomeSample.date("2023-06-10T08:00:00Z")
    ) -> AttendanceFilterDraft {
        AttendanceFilterDraft(
            applied: applied,
            sites: RecordSample.sites,
            employees: RecordSample.employees,
            showsSiteFilter: showsSiteFilter,
            canClear: false,
            accountCreatedAt: createdAt,
            clock: harness.clock
        )
    }

    @Test("choosing a site narrows the employees and drops one from elsewhere")
    func site() async {
        let harness = await RecordsHarness(.company)
        var draft = draft(harness)
        #expect(draft.employeeChoices.map(\.id) == ["emp-1", "emp-2", "emp-3"])

        draft.selectEmployee(RecordSample.employees[2])
        #expect(draft.site == nil)
        draft.selectSite(RecordSample.sites[1])
        #expect(draft.employeeChoices.map(\.id) == ["emp-2"])
        #expect(draft.employee == nil)

        draft.selectEmployee(RecordSample.employees[1])
        draft.selectSite(RecordSample.sites[1])
        #expect(draft.employee?.id == "emp-2")

        draft.selectSite(nil)
        #expect(draft.employee?.id == "emp-2")
        #expect(draft.employeeChoices.count == 3)
    }

    @Test("choosing an employee chooses their site where sites are offered")
    func employee() async {
        let harness = await RecordsHarness(.company)
        var draft = draft(harness)
        draft.selectEmployee(RecordSample.employees[0])
        #expect(draft.site?.id == "site-1")

        var locked = self.draft(harness, showsSiteFilter: false)
        locked.selectEmployee(RecordSample.employees[0])
        #expect(locked.site == nil)
    }

    @Test("dates run from the day the account was created to today, and stay in order")
    func dates() async {
        let harness = await RecordsHarness(.company)
        var draft = draft(harness)
        let calendar = harness.clock.calendar

        #expect(harness.clock.dayText(draft.earliestDate) == "2023-06-10")
        #expect(draft.latestDate == harness.time.now)
        #expect(draft.selection.fromDate == nil)

        draft.setToDate(HomeSample.date("2023-11-01T09:00:00Z"))
        #expect(harness.clock.dayText(draft.fromRange.upperBound) == "2023-11-01")
        // A "from" after "to" is pulled back to it.
        draft.setFromDate(HomeSample.date("2023-11-10T09:00:00Z"))
        #expect(draft.selection == AttendanceFilters(fromDate: "2023-11-01", toDate: "2023-11-01"))

        draft.setFromDate(HomeSample.date("2023-10-05T09:00:00Z"))
        #expect(harness.clock.dayText(draft.toRange.lowerBound) == "2023-10-05")
        // Nothing before the account existed, nothing after today.
        draft.setFromDate(HomeSample.date("2020-01-01T00:00:00Z"))
        draft.setToDate(HomeSample.date("2030-01-01T00:00:00Z"))
        #expect(draft.selection.fromDate == "2023-06-10")
        #expect(draft.selection.toDate == "2023-11-15")
        #expect(draft.displayText(draft.toDate) == "15-11-2023")

        draft.setFromDate(nil)
        draft.setToDate(nil)
        #expect(draft.selection == AttendanceFilters())
        #expect(calendar.timeZone.identifier == "Asia/Kuwait")
    }

    @Test("the sheet opens on what is applied, and an account without a creation date reaches back five years")
    func prefill() async {
        let harness = await RecordsHarness(.company)
        let applied = AttendanceFilters(
            site: RecordSample.sites[0], employee: RecordSample.employees[0], status: .late,
            fromDate: "2023-11-01", toDate: "2023-11-10"
        )
        let draft = draft(harness, applied: applied, createdAt: nil)

        #expect(draft.selection == applied)
        #expect(draft.status == .late)
        #expect(draft.displayText(draft.fromDate) == "01-11-2023")
        #expect(harness.clock.dayText(draft.earliestDate) == "2018-11-15")
    }
}

@Suite("Employee attendance")
@MainActor
struct EmployeeAttendanceModelTests {
    private func page(_ ids: [String], total: Int? = nil) -> Result<AttendancePage, APIError> {
        .success(AttendancePage(days: ids.map { RecordSample.day($0) }, total: total))
    }

    @Test("the owner's list loads the sites, the employees and the first page of employees' days")
    func ownerStart() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.listPages.set([1: page(["day-1", "day-2"], total: 2)])
        let model = harness.employeeAttendance()

        await model.start()
        await model.start()

        #expect(model.canView)
        #expect(model.showsWorkforceTabs)
        #expect(model.showsSiteFilter)
        #expect(model.titleParts == [.attendance])
        #expect(harness.directory.siteCalls.get() == 1)
        #expect(harness.directory.employeeCalls.get() == 1)
        #expect(model.sites == RecordSample.sites)
        #expect(model.employees == RecordSample.employees)
        #expect(harness.attendance.listRequests.get() == [
            .init(query: AttendanceListQuery(workforce: .employees), page: 1, limit: 10),
        ])
        #expect(model.list.items.map(\.id) == ["day-1", "day-2"])
        #expect(!model.isFilterApplied)
    }

    @Test("a staff member without attendance_list sees the denial and nothing is requested")
    func denied() async {
        let harness = await RecordsHarness(.companyRole, permissions: [.attendanceApprovalList])
        let model = harness.employeeAttendance()

        await model.start()
        await model.export(.excel)

        #expect(!model.canView)
        #expect(harness.directory.siteCalls.get() == 0)
        #expect(harness.directory.employeeCalls.get() == 0)
        #expect(harness.attendance.listRequests.get().isEmpty)
        #expect(harness.attendance.exportRequests.get().isEmpty)
    }

    @Test("a staff member with attendance_list sees what the owner sees")
    func allowedRole() async {
        let harness = await RecordsHarness(.companyRole, permissions: [.attendanceList])
        let model = harness.employeeAttendance()

        await model.start()

        #expect(model.canView)
        #expect(model.showsWorkforceTabs)
        #expect(harness.directory.siteCalls.get() == 1)
        #expect(harness.attendance.listRequests.get().count == 1)
    }

    @Test("a site supervisor sees employees only, without tabs or a site filter")
    func siteSupervisor() async {
        let harness = await RecordsHarness(.siteSupervisor)
        let model = harness.employeeAttendance()

        await model.start()
        await model.selectWorkforce(.siteSupervisors)

        #expect(model.canView)
        #expect(!model.showsWorkforceTabs)
        #expect(!model.showsSiteFilter)
        #expect(model.titleParts == [.employee, .attendance])
        #expect(harness.directory.siteCalls.get() == 0)
        #expect(harness.directory.employeeCalls.get() == 1)
        #expect(model.workforce == .employees)
        #expect(harness.attendance.listRequests.get().map(\.query.workforce) == [.employees])
    }

    @Test("switching to site supervisors drops the chosen employee and loads again")
    func workforce() async {
        let harness = await RecordsHarness(.company)
        let model = harness.employeeAttendance()
        await model.start()
        var draft = model.makeFilterDraft()
        draft.selectEmployee(RecordSample.employees[0])
        await model.apply(draft)

        await model.selectWorkforce(.siteSupervisors)
        await model.selectWorkforce(.siteSupervisors)

        #expect(model.workforce == .siteSupervisors)
        #expect(model.filters.employee == nil)
        // The employee's site stays chosen.
        #expect(harness.attendance.listRequests.get().last == .init(
            query: AttendanceListQuery(siteID: "site-1", workforce: .siteSupervisors), page: 1, limit: 10
        ))
        #expect(harness.attendance.listRequests.get().count == 3)
    }

    @Test("applied filters are sent with the list, and clearing removes them all")
    func filters() async {
        let harness = await RecordsHarness(.company, createdAt: HomeSample.date("2023-01-01T00:00:00Z"))
        let model = harness.employeeAttendance()
        await model.start()

        var draft = model.makeFilterDraft()
        #expect(!draft.canClear)
        #expect(draft.showsSiteFilter)
        draft.selectSite(RecordSample.sites[1])
        draft.selectEmployee(RecordSample.employees[1])
        draft.status = .absent
        draft.setFromDate(HomeSample.date("2023-11-01T09:00:00Z"))
        draft.setToDate(HomeSample.date("2023-11-10T09:00:00Z"))
        await model.apply(draft)

        #expect(model.isFilterApplied)
        #expect(model.makeFilterDraft().canClear)
        #expect(harness.attendance.listRequests.get().last?.query == AttendanceListQuery(
            siteID: "site-2", personID: "emp-2", fromDate: "2023-11-01", toDate: "2023-11-10",
            filter: .absent, workforce: .employees
        ))

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(model.filters == AttendanceFilters())
        #expect(harness.attendance.listRequests.get().last?.query == AttendanceListQuery(workforce: .employees))
    }

    @Test("each single filter counts as applied")
    func appliedFlag() async {
        let harness = await RecordsHarness(.company)
        let model = harness.employeeAttendance()
        var draft = model.makeFilterDraft()
        draft.status = .onTime
        await model.apply(draft)
        #expect(model.isFilterApplied)
        #expect(harness.attendance.listRequests.get().last?.query.filter == .onTime)

        await model.clearFilters()
        draft = model.makeFilterDraft()
        draft.setToDate(harness.time.now)
        await model.apply(draft)
        #expect(model.isFilterApplied)
        #expect(model.filters.toDate == "2023-11-15")
    }

    @Test("a list opened for one site stays on it, and the site is not a filter")
    func initialSite() async {
        let harness = await RecordsHarness(.company)
        let model = harness.employeeAttendance(initialSite: RecordSample.sites[0])
        await model.start()

        #expect(!model.showsSiteFilter)
        #expect(!model.isFilterApplied)
        #expect(harness.attendance.listRequests.get().last?.query.siteID == "site-1")

        var draft = model.makeFilterDraft()
        #expect(!draft.showsSiteFilter)
        draft.selectSite(nil)
        draft.status = .leave
        await model.apply(draft)
        #expect(harness.attendance.listRequests.get().last?.query == AttendanceListQuery(
            siteID: "site-1", filter: .leave, workforce: .employees
        ))

        await model.clearFilters()
        #expect(model.filters == AttendanceFilters(site: RecordSample.sites[0]))
    }

    @Test("further pages are asked for with the same filters")
    func paging() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.listPages.set([
            1: page((1...10).map { "day-\($0)" }, total: 12),
            2: page(["day-11", "day-12"], total: 12),
        ])
        let model = harness.employeeAttendance()
        await model.start()
        #expect(model.list.hasMore)

        await model.list.loadMore()

        #expect(harness.attendance.listRequests.get().map(\.page) == [1, 2])
        #expect(model.list.items.count == 12)
        #expect(!model.list.hasMore)
    }

    @Test("a day without an id still gets a row of its own")
    func rowIDs() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.listPages.set([1: .success(AttendancePage(days: [RecordSample.day(nil), RecordSample.day(nil)]))])
        let model = harness.employeeAttendance()
        await model.start()

        #expect(model.list.items.map(\.id) == ["page-1-0", "page-1-1"])
    }

    @Test("a failed list shows the error state; failed choices only a message")
    func failures() async {
        let harness = await RecordsHarness(.company)
        harness.directory.siteOutcome.set(.failure(.noConnection))
        harness.attendance.listPages.set([1: .failure(.timeout)])
        let model = harness.employeeAttendance()

        await model.start()

        #expect(model.list.phase == .failed(APIError.timeout.summary))
        #expect(model.sites.isEmpty)
        #expect(model.employees == RecordSample.employees)
        #expect(harness.menu.errorText == APIError.noConnection.displayText)
    }

    @Test("opening a row pushes the day with the list's record")
    func open() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.listPages.set([1: page(["day-1"])])
        let model = harness.employeeAttendance()
        await model.start()
        let entry = model.list.items[0]

        model.open(entry)

        #expect(harness.pushed == [.attendanceDay(RecordSample.day("day-1"))])
        #expect(model.map(for: entry).personName == "sara ahmed")
    }

    @Test("the list loads again after a day was changed above it, and only then")
    func reappeared() async {
        let harness = await RecordsHarness(.company)
        let model = harness.employeeAttendance()
        await model.start()

        await model.reappeared()
        #expect(harness.attendance.listRequests.get().count == 1)

        harness.changes.recordChange()
        await model.reappeared()
        await model.reappeared()
        #expect(harness.attendance.listRequests.get().count == 2)
    }

    @Test("a card shows the person, the day, the hours and what is open")
    func card() async {
        let harness = await RecordsHarness(.company)
        var day = RecordSample.day(status: .leave, autoStatus: .present)
        day.periods[0].checkInApproval = AttendanceApprovalRequest(id: "a", siteStatus: .pending, companyStatus: .pending)
        day.pendingManualEntries = [PendingManualEntry(id: "m1"), PendingManualEntry(id: "m2")]
        day.selfieReminders = [SelfieReminder(id: "r1")]
        let card = AttendanceDayCard(day: day, clock: harness.clock)

        #expect(card.personName == "Sara ahmed")
        #expect(card.profileImagePath == "users/sara.jpg")
        #expect(card.siteName == "Tower A")
        #expect(card.dateText == "Nov, 14, 2023")
        #expect(card.status == .leave)
        #expect(card.effectiveHours == "07h 50m")
        #expect(card.grossHours == "08h 00m")
        #expect(card.action == nil)
        #expect(card.backlog == AttendanceApprovalBacklog(sitePending: 1))
        #expect(card.selfieReminderCount == 1)
        #expect(card.pendingManualEntryCount == 2)
        #expect(card.hasPunches)

        var bare = DailyAttendance(id: "d")
        bare.site = ScheduleSite(id: "s", name: "  ")
        let empty = AttendanceDayCard(day: bare, clock: harness.clock)
        #expect(empty.personName == nil)
        #expect(empty.siteName == nil)
        #expect(empty.dateText == nil)
        // A present day names no status.
        #expect(AttendanceDayCard(day: RecordSample.day(), clock: harness.clock).status == nil)
        #expect(!empty.hasPunches)
    }

    @Test("an export sends the list's filters, saves the file and offers it for sharing")
    func export() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.exportOutcome.set(.success(Data([1, 2, 3])))
        let model = harness.employeeAttendance()
        var draft = model.makeFilterDraft()
        draft.status = .late
        await model.apply(draft)

        await model.export(.pdf)

        #expect(harness.attendance.exportRequests.get() == [
            .init(query: AttendanceListQuery(filter: .late, workforce: .employees), format: .pdf),
        ])
        // 01:13:20 on 15 November in Kuwait.
        #expect(harness.files.saved.get().map(\.name) == ["attendance-list-report-20231115011320.pdf"])
        #expect(harness.files.saved.get().first?.data == Data([1, 2, 3]))
        #expect(model.exportedFile?.url.lastPathComponent == "attendance-list-report-20231115011320.pdf")
        #expect(harness.menu.successText == .key(.fileDownloadedSuccessfully))
        #expect(!model.isExporting)
        #expect(model.exportFileName(.excel) == "attendance-list-report-20231115011320.xlsx")
    }

    @Test("a failed export shows the server's message and offers no file")
    func exportFailure() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.exportOutcome.set(.failure(.noConnection))
        let model = harness.employeeAttendance()

        await model.export(.excel)

        #expect(model.exportedFile == nil)
        #expect(harness.files.saved.get().isEmpty)
        #expect(harness.menu.errorText == APIError.noConnection.displayText)
        #expect(!model.isExporting)

        harness.attendance.exportOutcome.set(.success(Data()))
        harness.files.fails.set(true)
        await model.export(.excel)
        #expect(model.exportedFile == nil)
        #expect(harness.menu.errorText != nil)
    }

    @Test("the temporary store writes the file under its name")
    func fileStore() throws {
        let url = try TemporaryExportFileStore().save(Data([9, 8]), named: "attendance-test-export.pdf")
        defer { try? FileManager.default.removeItem(at: url) }

        #expect(url.lastPathComponent == "attendance-test-export.pdf")
        #expect(try Data(contentsOf: url) == Data([9, 8]))
    }
}
