import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Visitors: the list")
struct VisitorListTests {
    @Test("a guard registers, scans, changes and deletes, filters by days only and loads no choices")
    func guardLog() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [VisitorSample.visitor()], total: 1))])
        let model = harness.list()

        await model.start()

        #expect(model.canView)
        #expect(model.canAdd && model.canScan)
        #expect(model.showsEdit && model.showsDelete)
        #expect(!model.showsSiteFilter && !model.showsEmployeeFilter)
        #expect(!model.canExport)
        // The empty state offers "Add Visitor" itself.
        #expect(model.emptyMessage == nil)
        #expect(harness.directory.siteCalls.get() == 0)
        #expect(harness.directory.employeeCalls.get() == 0)
        #expect(model.list.items.map(\.id) == ["v-1"])
    }

    @Test("the owner reads, filters by site and employee, exports and deletes, but does not change")
    func ownerLog() async {
        let harness = await VisitorHarness(.company)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [VisitorSample.visitor()], total: 1))])
        let model = harness.list()

        await model.start()

        #expect(model.canView && !model.canAdd && !model.canScan)
        #expect(!model.showsEdit && model.showsDelete)
        #expect(model.showsSiteFilter && model.showsEmployeeFilter)
        #expect(model.canExport)
        #expect(model.emptyMessage == .showVisitorListDesc)
        #expect(model.sites == RecordSample.sites)
        #expect(model.employees == RecordSample.employees)
    }

    @Test("staff need visitor_list to read and visitor_delete to delete; a site supervisor reads only")
    func permissions() async {
        let without = await VisitorHarness(.companyRole)
        let hidden = without.list()
        await hidden.start()
        #expect(!hidden.canView)
        #expect(without.visitors.listRequests.get().isEmpty)

        let reader = await VisitorHarness(.companyRole, permissions: [.visitorList])
        #expect(reader.list().canView)
        #expect(!reader.list().showsDelete)
        let deleter = await VisitorHarness(.companyRole, permissions: [.visitorList, .visitorDelete])
        #expect(deleter.list().showsDelete)

        let supervisor = await VisitorHarness(.siteSupervisor)
        let model = supervisor.list()
        await model.start()
        #expect(model.canView && !model.showsDelete && !model.showsEdit)
        #expect(!model.showsSiteFilter && model.showsEmployeeFilter)
        #expect(supervisor.directory.siteCalls.get() == 0)
        #expect(supervisor.directory.employeeCalls.get() == 1)
    }

    @Test("the search is trimmed and lower-cased; the filters reach the query; clearing keeps the search")
    func searchAndFilters() async throws {
        let harness = await VisitorHarness(.company)
        let model = harness.list()
        await model.start()

        await model.search("  SARA ")
        var draft = model.makeFilterDraft()
        draft.selectEmployee(RecordSample.employees[0])
        let day = try #require(model.clock.calendar.date(byAdding: .day, value: -3, to: model.clock.now()))
        draft.dates.setFromDate(day)
        await model.apply(draft)

        #expect(model.isFilterApplied)
        let filtered = try #require(harness.visitors.listRequests.get().last)
        #expect(filtered.query == VisitorQuery(
            search: "sara",
            siteID: "site-1",
            employeeID: "emp-1",
            fromDate: model.clock.dayText(day),
            toDate: nil
        ))

        await model.clearFilters()

        #expect(!model.isFilterApplied)
        #expect(harness.visitors.listRequests.get().last?.query == VisitorQuery(search: "sara"))
    }

    @Test("opened for a site, the list keeps to it, hides the site filter and is not counted as filtered")
    func initialSite() async {
        let harness = await VisitorHarness(.company)
        let site = SiteOption(id: "site-2", name: "Tower B")
        let model = harness.list(initialSite: site)

        await model.start()
        await model.clearFilters()

        #expect(!model.showsSiteFilter)
        #expect(!model.isFilterApplied)
        #expect(harness.visitors.listRequests.get().map(\.query.siteID) == ["site-2", "site-2"])
        #expect(harness.directory.siteCalls.get() == 0)
    }

    @Test("the filter offers the site's employees and five years of days up to today")
    func filterDraft() async throws {
        let harness = await VisitorHarness(.company)
        let model = harness.list()
        await model.start()

        var draft = model.makeFilterDraft()
        draft.selectSite(RecordSample.sites[1])
        #expect(draft.employeeChoices.map(\.id) == ["emp-2"])
        draft.selectEmployee(RecordSample.employees[0])
        #expect(draft.site?.id == "site-1")
        draft.selectSite(RecordSample.sites[1])
        #expect(draft.employee == nil)

        let clock = model.clock
        #expect(clock.dayText(draft.dates.latestDate) == clock.today)
        let years = clock.calendar.dateComponents([.year], from: draft.dates.earliestDate, to: clock.now()).year
        #expect(years == 5)
    }

    @Test("a deletion removes the row and says so; a refusal is shown")
    func delete() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [VisitorSample.visitor("v-1"), VisitorSample.visitor("v-2")]))])
        let model = harness.list()
        await model.start()

        await model.delete(VisitorSample.visitor("v-1"))

        #expect(harness.visitors.deleted.get() == ["v-1"])
        #expect(model.list.items.map(\.id) == ["v-2"])
        #expect(harness.menu.successText == .key(.visitorDeletedSuccessfully))

        harness.visitors.deleteOutcome.set(.failure(MenuSample.refusal(404, "Visitor not found.")))
        await model.delete(VisitorSample.visitor("v-2"))

        #expect(model.list.items.map(\.id) == ["v-2"])
        #expect(harness.menu.errorText == .verbatim("Visitor not found."))
    }

    @Test("Check-out on a visitor still inside reads the stored visitor, saves the time now with its civil ID and marks the card")
    func checkOut() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [
            VisitorSample.visitor("v-1", civilImages: []),
            VisitorSample.visitor("v-2", checkOut: "2023-11-14T09:00:00Z"),
        ]))])
        // The details carry the pictures the list's row lacks.
        let civil = VisitorFile(fileURL: "document/civil.jpg", fileType: "image/png", fileSize: 10)
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: VisitorSample.visitor("v-1", civilImages: [civil]))))
        let model = harness.list()
        await model.start()
        #expect(model.card(for: model.list.items[0]).showsCheckOut)
        #expect(!model.card(for: model.list.items[1]).showsCheckOut)

        await model.checkOut(model.list.items[0])
        await model.checkOut(model.list.items[1])

        #expect(harness.visitors.historyRequests.get() == ["v-1"])
        // The company's time (Kuwait), with the seconds, as the form sends a time. Only the
        // civil ID and its stored picture go with it, the picture as the form sends one.
        #expect(harness.visitors.checkOuts.get() == [VisitorCheckOutRequest(
            visitorID: "v-1",
            checkOut: "2023-11-15T01:13:20.000",
            identity: .civilID("123456789012", images: [civil])
        )])
        #expect(harness.visitors.checkOuts.get().map(\.body) == [[
            "visitorId": "v-1",
            "checkOut": "2023-11-15T01:13:20.000",
            "civilId": "123456789012",
            "civilIdImages": [["fileUrl": "document/civil.jpg", "fileType": "image/png", "fileSize": 10]],
        ]])
        #expect(harness.visitors.updated.get().isEmpty)
        #expect(harness.pushed.isEmpty)
        #expect(model.list.items[0].checkOut == harness.time.now)
        #expect(!model.card(for: model.list.items[0]).showsCheckOut)
        #expect(model.checkingOutVisitorID == nil)
        #expect(harness.menu.successText == .key(.visitorUpdatedSuccessfully))
        #expect(harness.changes.revision == 1)

        // The list already shows it, so coming back does not load it again.
        await model.reappeared()
        #expect(harness.visitors.listRequests.get().count == 1)
    }

    @Test("a refused check-out is shown and the visitor stays inside; readers have no check-out")
    func checkOutRefused() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [VisitorSample.visitor("v-1")]))])
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: VisitorSample.visitor("v-1"))))
        harness.visitors.saveOutcome.set(.failure(MenuSample.refusal(400, "You must be checked in.")))
        let model = harness.list()
        await model.start()

        await model.checkOut(model.list.items[0])

        #expect(model.list.items[0].isCheckedIn)
        #expect(harness.menu.errorText == .verbatim("You must be checked in."))
        #expect(harness.changes.revision == 0)

        let owner = await VisitorHarness(.company)
        let ownerList = owner.list()
        #expect(!ownerList.card(for: VisitorSample.visitor()).showsCheckOut)
        await ownerList.checkOut(VisitorSample.visitor())
        #expect(owner.visitors.checkOuts.get().isEmpty)
    }

    @Test("a visitor with a passport only checks out with the passport and its stored pictures, nothing else")
    func checkOutWithPassport() async {
        let harness = await VisitorHarness(.guard)
        let front = VisitorFile(fileURL: "document/p1.jpg", fileType: "image/jpeg", fileSize: 2048, name: "p1.jpg")
        let back = VisitorFile(fileURL: "document/p2.jpg")
        let visitor = VisitorSample.visitor(
            "v-1",
            civilID: nil,
            passportNumber: " A1234567 ",
            civilImages: [],
            passportImages: [front, back],
            vehicles: [VisitorVehicle(vehicleNo: "AB1", imagePath: "document/car.jpg", imageID: "d-9")]
        )
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [visitor]))])
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: visitor)))
        let model = harness.list()
        await model.start()

        await model.checkOut(model.list.items[0])

        #expect(harness.visitors.checkOuts.get().map(\.body) == [[
            "visitorId": "v-1",
            "checkOut": "2023-11-15T01:13:20.000",
            "passportNumber": "A1234567",
            "passportImages": [
                ["fileUrl": "document/p1.jpg", "fileType": "image/jpeg", "fileSize": 2048, "name": "p1.jpg"],
                ["fileUrl": "document/p2.jpg", "fileType": "image/jpeg", "fileSize": 0],
            ],
        ]])
        #expect(model.list.items[0].checkOut == harness.time.now)
        #expect(harness.menu.successText == .key(.visitorUpdatedSuccessfully))
        #expect(harness.pushed.isEmpty)
    }

    @Test("a visitor whose civil ID and passport cannot go as stored is not sent: the form opens with the check-out now")
    func checkOutOpensForm() async {
        let harness = await VisitorHarness(.guard)
        // A civil ID one digit short, and a passport number without pictures.
        let listed = VisitorSample.visitor("v-1", civilID: "12345678901", passportNumber: "A1234567")
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [listed]))])
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: listed)))
        let model = harness.list()
        await model.start()

        await model.checkOut(model.list.items[0])

        #expect(harness.visitors.checkOuts.get().isEmpty)
        #expect(harness.visitors.updated.get().isEmpty)
        #expect(harness.pushed == [.visitorForm(.edit(listed, fromDetails: false, checkOut: harness.time.now))])
        #expect(harness.menu.messages.current?.kind == .info)
        #expect(harness.menu.messages.current?.text == .key(.visitorCheckOutNeedsIdentity))
        #expect(model.list.items[0].isCheckedIn)
        #expect(model.checkingOutVisitorID == nil)
        #expect(harness.changes.revision == 0)
    }

    @Test("a visitor that is gone sends nothing and says so")
    func checkOutGone() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [VisitorSample.visitor("v-1")]))])
        harness.visitors.historyOutcome.set(.failure(MenuSample.refusal(404, "Visitor not found.")))
        let model = harness.list()
        await model.start()

        await model.checkOut(model.list.items[0])

        #expect(harness.visitors.historyRequests.get() == ["v-1"])
        #expect(harness.visitors.checkOuts.get().isEmpty)
        #expect(harness.menu.errorText == .verbatim("Visitor not found."))
        #expect(harness.pushed.isEmpty)
        #expect(model.list.items[0].isCheckedIn)

        // An answer without the visitor is no data either.
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory()))
        await model.checkOut(model.list.items[0])

        #expect(harness.visitors.checkOuts.get().isEmpty)
        #expect(harness.menu.errorText == .key(.noDataFound))
        #expect(harness.pushed.isEmpty)
        #expect(harness.changes.revision == 0)
    }

    @Test("a site supervisor cannot delete")
    func supervisorCannotDelete() async {
        let harness = await VisitorHarness(.siteSupervisor)
        let model = harness.list()

        await model.delete(VisitorSample.visitor())

        #expect(harness.visitors.deleted.get().isEmpty)
    }

    @Test("adding needs a check-in and a running schedule with a site, then opens the form for that site")
    func add() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.list()

        harness.checkedIn.set(false)
        harness.scheduling.running.set(.success(RunningSchedule(id: "sch-1", site: ScheduleSite(id: "s-1"))))
        await model.add()
        #expect(harness.menu.errorText == .key(.youMustCheckInFirstBeforeYouCanAddA))
        #expect(harness.pushed.isEmpty)

        harness.checkedIn.set(true)
        harness.scheduling.running.set(.success(nil))
        await model.add()
        #expect(harness.menu.errorText == .key(.pleaseScheduleYourAssignmentBeforeAddingAVisitor))
        #expect(harness.pushed.isEmpty)

        harness.scheduling.running.set(.success(RunningSchedule(id: "sch-1", site: ScheduleSite(id: "s-1"))))
        await model.add()
        #expect(harness.pushed == [.visitorForm(.add(siteID: "s-1"))])
        #expect(harness.scheduling.runningCalls.get() == 3)
    }

    @Test("a row opens the visitor; a guard's edit opens the form; the scanner is a guard's")
    func navigation() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.list()
        let visitor = VisitorSample.visitor()

        model.open(visitor)
        model.edit(visitor)
        model.scan()

        #expect(harness.pushed == [.visitorDetails(visitor), .visitorForm(.edit(visitor, fromDetails: false)), .visitorScan])

        let owner = await VisitorHarness(.company)
        let ownerModel = owner.list()
        ownerModel.edit(visitor)
        ownerModel.scan()
        #expect(owner.pushed.isEmpty)
    }

    @Test("the list loads again only after a visitor changed above it")
    func reappeared() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.list()
        await model.start()

        await model.reappeared()
        #expect(harness.visitors.listRequests.get().count == 1)

        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.visitors.listRequests.get().count == 2)
    }

    @Test("the export downloads the filtered list as a visitor report")
    func export() async {
        let harness = await VisitorHarness(.company)
        harness.visitors.pages.set([1: .success(VisitorPage(visitors: [VisitorSample.visitor()]))])
        let model = harness.list(initialSite: SiteOption(id: "site-1"))
        await model.start()

        await model.export(.excel)

        #expect(harness.visitors.exports.get() == ["site-1|-|1"])
        #expect(harness.files.saved.get().first?.name.hasPrefix("visitor-report-") == true)
        #expect(harness.files.saved.get().first?.name.hasSuffix(".xlsx") == true)
        #expect(model.exportedFile != nil)
        #expect(harness.menu.successText == .key(.fileDownloadedSuccessfully))
    }

    @Test("a card shows the mobile or else the email, the times in the company's zone and the purpose")
    func card() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.list()

        let inside = model.card(for: VisitorSample.visitor(email: "sara@x.com"))
        #expect(inside.contact == VisitorCard.Contact(label: .mobile, value: "+965 55512345", isMobile: true))
        #expect(inside.checkIn == "2023-11-14 09:30 AM")
        #expect(inside.checkOut == nil)
        #expect(inside.statusTitle == .checkin)
        #expect(inside.purpose == .visitPurposeMeeting)

        let left = model.card(for: VisitorSample.visitor(mobile: "", email: "sara@x.com", checkOut: "2023-11-14T09:00:00Z", purpose: .other, reason: "Courier"))
        #expect(left.contact == VisitorCard.Contact(label: .emailLabel, value: "sara@x.com", isMobile: false))
        #expect(left.checkOut == "2023-11-14 12:00 PM")
        #expect(left.statusTitle == .checkout)
        #expect(left.purpose == .other)
        #expect(left.reason == "Courier")
        #expect(left.showsEdit && left.showsDelete)
    }
}
