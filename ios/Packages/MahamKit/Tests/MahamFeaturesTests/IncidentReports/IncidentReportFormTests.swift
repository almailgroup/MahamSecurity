import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Incident reports: details")
struct IncidentReportDetailsTests {
    @Test("the details show the statuses, the people for the company side and both sides' answers")
    func company() async {
        let harness = await IncidentHarness(.company)
        var fetched = IncidentSample.report(
            siteStatus: "underInvestigation",
            companyResponses: [
                IncidentResponseEntry(
                    action: "close",
                    response: "  ",
                    documents: [ComplaintSample.document("d-1")],
                    createdAt: HomeSample.date("2023-11-14T09:00:00Z"),
                    updatedAt: HomeSample.date("2023-11-14T09:00:00Z")
                ),
            ]
        )
        fetched.siteSupervisors = [IncidentParty(name: "Omar"), IncidentParty(name: " ")]
        fetched.updatedAt = HomeSample.date("2023-11-14T10:00:00Z")
        harness.reports.detailOutcome.set(.success(fetched))
        let model = harness.details(initial: IncidentSample.report())

        await model.loadIfNeeded()

        #expect(harness.reports.detailRequests.get() == ["ir-1"])
        #expect(model.statusTiles.map(\.title) == [.status, .siteStatus])
        #expect(model.statusTiles.map(\.status) == ["close", "underInvestigation"])
        #expect(model.showsReporter && !model.showsSiteForSupervisor)
        #expect(model.employeeName == "Sara" && model.siteName == "Tower A" && model.supervisorNames == "Omar")
        #expect(model.assignedTo == .verbatim("-"))
        #expect(model.typeName(languageCode: "en") == "Fire")
        #expect(model.incidentDateText == "14 Nov 2023, 04:00 AM")
        #expect(model.updatedText == "14 Nov 2023, 01:00 PM")
        #expect(model.address == "Gulf Road")
        let answer = model.companyResponses.first
        #expect(answer?.response == "-")
        #expect(answer?.dateText == "14 Nov 2023, 12:00 PM")
        #expect(answer?.files.count == 1)
        #expect(model.siteResponses.isEmpty)
    }

    @Test("a report written before the server kept the incident's moment shows when it was written")
    func olderReportMoment() async {
        let harness = await IncidentHarness(.guard)
        var older = IncidentSample.report()
        older.incidentDate = nil
        harness.reports.detailOutcome.set(.success(older))
        let model = harness.details()
        await model.load()

        #expect(model.incidentDateText == "14 Nov 2023, 09:30 AM")
        #expect(model.createdText == "14 Nov 2023, 09:30 AM")
    }

    @Test("a site supervisor sees the site; a report without site answers shows no site status")
    func supervisor() async {
        let harness = await IncidentHarness(.siteSupervisor)
        harness.reports.detailOutcome.set(.success(IncidentSample.report(siteStatus: nil)))
        let model = harness.details()
        await model.load()

        #expect(model.showsSiteForSupervisor && !model.showsReporter)
        #expect(model.statusTiles.map(\.title) == [.status])
    }

    @Test("staff need the list permission; a report that cannot be fetched fails the screen")
    func failures() async {
        let staff = await IncidentHarness(.companyRole)
        let hidden = staff.details()
        await hidden.load()
        #expect(!hidden.canView && staff.reports.detailRequests.get().isEmpty)

        let harness = await IncidentHarness(.guard)
        harness.reports.detailOutcome.set(.failure(.noConnection))
        let model = harness.details()
        await model.load()
        #expect(model.phase.failure != nil)
    }
}

@MainActor
@Suite("Incident reports: the form")
struct IncidentReportFormTests {
    @Test("a new report finds the place, needs a type, a subject and a description of ten characters")
    func add() async {
        let harness = await IncidentHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/IMG_1.jpg")))
        let model = harness.form()
        await model.start()

        #expect(model.title == .addIncidentReport && model.saveTitle == .create)
        #expect(model.location == .found(address: AttendanceSample.address.fullAddress))
        #expect(model.types == IncidentSample.types)
        #expect(!model.requiresSite && !model.canSave)
        model.selectType(id: "t-1")
        model.setSubject("Fire alarm")
        model.setDescription("Too short")
        #expect(model.descriptionError == .key(.minimumMinlengthCharactersRequired, ["10"]))
        #expect(!model.canSave)
        model.setDescription("Alarm went off at night")
        #expect(model.canSave)
        model.addFiles([ComplaintSample.photo()])

        await model.save()

        let draft = harness.reports.added.get().first
        #expect(draft?.incidentTypeID == "t-1")
        #expect(draft?.subject == "Fire alarm" && draft?.description == "Alarm went off at night")
        #expect(draft?.incidentDate == harness.time.now)
        #expect(draft?.documents == [IncidentFile(path: "document/IMG_1.jpg", name: "IMG_1.jpg", size: 4, type: "document")])
        #expect(draft?.address?.fullAddress == AttendanceSample.address.fullAddress)
        #expect(draft?.address?.displayAddress == AttendanceSample.address.fullAddress)
        #expect(draft?.latitude == "29.3763" && draft?.longitude == "47.9776")
        #expect(draft?.siteID == nil && draft?.reportID == nil)
        #expect(harness.menu.successText == .key(.incidentReportAdded))
        #expect(harness.changes.revision == 1)
    }

    @Test("an early tap shows every missing field, goes to the first and sends nothing")
    func addShowsWhatIsMissing() async {
        let harness = await IncidentHarness(.siteSupervisor)
        let model = harness.form()
        await model.start()
        #expect(model.isSaveAvailable && !model.canSave)
        #expect(model.typeError == nil && model.siteError == nil)

        await model.save()

        #expect(harness.reports.added.get().isEmpty)
        #expect(model.check.firstInvalidField == .site)
        #expect(model.siteError == .key(.errorExtraInputRequired))
        #expect(model.typeError == .key(.errorExtraInputRequired))
        #expect(model.subjectError == .key(.errorExtraInputRequired))
        #expect(model.descriptionError == .key(.errorExtraInputRequired))
        model.selectSite(id: "site-2")
        model.selectType(id: "t-1")
        #expect(model.siteError == nil && model.typeError == nil)
    }

    @Test("without the position the form warns and the report goes without it")
    func locationDenied() async {
        let harness = await IncidentHarness(.guard)
        harness.location.status = .refused
        let model = harness.form()
        await model.start()

        #expect(model.location == .denied)
        model.selectType(id: "t-2")
        model.setSubject("Theft")
        model.setDescription("A bag was stolen at the gate")
        await model.save()
        let draft = harness.reports.added.get().first
        #expect(draft?.address == nil && draft?.latitude == nil)
    }

    @Test("a moment after now is taken as now")
    func incidentDate() async {
        let harness = await IncidentHarness(.guard)
        let model = harness.form()
        model.setIncidentDate(harness.time.now.addingTimeInterval(3600))
        #expect(model.incidentDate == harness.time.now)
        model.setIncidentDate(HomeSample.date("2023-11-01T10:00:00Z"))
        #expect(model.incidentDateText == "01 Nov 2023, 01:00 PM")
        #expect(model.clock.dayText(model.dateRange.lowerBound) == "2018-01-01")
    }

    @Test("a day and a time picked in the company's zone are sent as that moment in UTC")
    func wallClockMoment() async throws {
        let harness = await IncidentHarness(.guard)
        let model = harness.form()
        await model.start()
        #expect(model.clock.timeZone.secondsFromGMT(for: harness.time.now) == 3 * 3600)

        // The picker works in the clock's calendar: 14 November 2023, 04:00 in Kuwait.
        let parts = DateComponents(year: 2023, month: 11, day: 14, hour: 4, minute: 0)
        let picked = try #require(model.clock.calendar.date(from: parts))
        model.setIncidentDate(picked)
        #expect(model.incidentDateText == "14 Nov 2023, 04:00 AM")
        model.selectType(id: "t-1")
        model.setSubject("Fire alarm")
        model.setDescription("Alarm went off at night")

        await model.save()

        let draft = try #require(harness.reports.added.get().first)
        #expect(draft.incidentDate == HomeSample.date("2023-11-14T01:00:00Z"))
    }

    @Test("a new report starts now; a change starts at the stored moment, or when an older report was written")
    func startingMoment() async {
        let harness = await IncidentHarness(.guard)
        #expect(harness.form().incidentDate == harness.time.now)

        let stored = harness.form(IncidentSample.report())
        #expect(stored.incidentDate == HomeSample.date("2023-11-14T01:00:00Z"))
        #expect(stored.incidentDateText == "14 Nov 2023, 04:00 AM")

        var older = IncidentSample.report()
        older.incidentDate = nil
        let fallback = harness.form(older)
        #expect(fallback.incidentDate == HomeSample.date("2023-11-14T06:30:00Z"))
        #expect(fallback.incidentDateText == "14 Nov 2023, 09:30 AM")
    }

    @Test("a stored moment after now is refused under the field, which is the first to fix, and nothing is sent")
    func futureMomentRefused() async {
        let harness = await IncidentHarness(.guard)
        var report = IncidentSample.report()
        report.incidentDate = harness.time.now.addingTimeInterval(600)
        let model = harness.form(report)
        await model.start()
        #expect(model.incidentDateError == nil)
        #expect(!model.canSave)

        await model.save()

        #expect(harness.reports.updated.get().isEmpty)
        #expect(model.check.firstInvalidField == .incidentDate)
        #expect(model.incidentDateError == .key(LKey("incidentDateTimeFuture", table: "Native")))

        let earlier = harness.time.now.addingTimeInterval(-60)
        model.setIncidentDate(earlier)
        #expect(model.incidentDateError == nil)
        await model.save()
        #expect(harness.reports.updated.get().first?.incidentDate == earlier)
    }

    @Test("a site supervisor names the site; one site is chosen for them, several are asked for")
    func site() async {
        let harness = await IncidentHarness(.siteSupervisor)
        let model = harness.form()
        await model.start()

        #expect(model.requiresSite && model.selectedSite == nil)
        model.selectType(id: "t-1")
        model.setSubject("Fire")
        model.setDescription("Alarm went off at night")
        #expect(!model.canSave)
        await model.save()
        #expect(model.siteError == .key(.errorExtraInputRequired))
        model.selectSite(id: "site-2")
        await model.save()
        #expect(harness.reports.added.get().first?.siteID == "site-2")

        harness.directory.siteOutcome.set(.success([RecordSample.sites[0]]))
        let single = harness.form()
        await single.start()
        #expect(single.selectedSite?.id == "site-1")
    }

    @Test("a change keeps the stored place, the kept files and the type that was switched off")
    func edit() async {
        let harness = await IncidentHarness(.guard)
        harness.reports.typesOutcome.set(.success([IncidentSample.types[1]]))
        let report = IncidentSample.report(documents: [
            ComplaintSample.document("d-1", path: "document/one.jpg"),
            ComplaintSample.document("d-2", path: "document/two.jpg"),
        ])
        let model = harness.form(report)
        await model.start()

        #expect(model.location == .notNeeded)
        #expect(harness.location.asks.isEmpty)
        #expect(model.types.map(\.id) == ["t-2", "t-1"])
        #expect(model.selectedType?.id == "t-1")
        #expect(model.canSave)
        model.removeStoredDocument(at: 0)

        await model.save()

        let draft = harness.reports.updated.get().first
        #expect(draft?.reportID == "ir-1")
        #expect(draft?.documents == [IncidentFile(path: "document/two.jpg", name: "a.jpg", size: 10, type: "image/jpeg")])
        #expect(draft?.removedDocumentIDs == ["d-1"])
        #expect(draft?.address == Address(fullAddress: "Gulf Road"))
        #expect(draft?.latitude == "29.3763" && draft?.longitude == "47.9776")
        #expect(draft?.incidentDate == HomeSample.date("2023-11-14T01:00:00Z"))
        #expect(harness.menu.successText == .key(.incidentReportUpdatedSuccessfully))
    }

    @Test("a stored description shorter than ten characters is caught when saving")
    func strictOnSave() async {
        let harness = await IncidentHarness(.guard)
        var report = IncidentSample.report()
        report.description = "Short"
        let model = harness.form(report)
        await model.start()
        #expect(model.canSave)

        await model.save()

        #expect(harness.reports.updated.get().isEmpty)
        #expect(model.descriptionError == .key(.minimumMinlengthCharactersRequired, ["10"]))
        #expect(!model.canSave)
    }

    @Test("five files at most")
    func files() async {
        let harness = await IncidentHarness(.guard)
        let model = harness.form()
        model.addFiles((1...6).map { ComplaintSample.photo("IMG_\($0).jpg") })
        #expect(model.newFiles.count == 5)
        #expect(model.addFilesRefusal() == .key(.fileCountLimit, ["5"]))
    }

    @Test("only guards and site supervisors write reports")
    func access() async {
        #expect(await !IncidentHarness(.company).form().canUse)
        #expect(await IncidentHarness(.siteSupervisor).form().canUse)
    }
}

@MainActor
@Suite("Incident reports: answers, assignment and history")
struct IncidentReportSheetTests {
    @Test("the company's first answer offers every action and sends the company call")
    func companyAnswer() async {
        let harness = await IncidentHarness(.company)
        let model = harness.response(IncidentSample.report())

        #expect(!model.isSiteSide && !model.isUpdate)
        #expect(model.actions == [.pending, .underInvestigation, .close])
        #expect(model.action == .pending)
        #expect(!model.canSubmit && model.responseError == nil)
        await model.submit()
        #expect(model.check.firstInvalidField == .response && model.responseError == .key(.errorExtraInputRequired))
        #expect(harness.reports.companyResponses.get().isEmpty)
        model.selectAction(.underInvestigation)
        model.setResponse("Looking into it")

        await model.submit()

        #expect(harness.reports.companyResponses.get() == [
            IncidentResponseDraft(reportID: "ir-1", action: .underInvestigation, response: "Looking into it"),
        ])
        #expect(model.isFinished)
        #expect(harness.menu.successText == .key(.incidentReportResponseAddedSuccessfully))
    }

    @Test("a later answer starts from the side's latest one, keeps its files and drops pending")
    func updateAnswer() async {
        let harness = await IncidentHarness(.company)
        let report = IncidentSample.report(companyResponses: [
            IncidentResponseEntry(
                action: "underInvestigation",
                response: "Checking",
                documents: [TaskDocument(name: "n.pdf", fileURL: "document/n.pdf", fileType: "document", fileSize: 20)],
                createdAt: HomeSample.date("2023-11-14T08:00:00Z")
            ),
        ])
        let model = harness.response(report)

        #expect(model.isUpdate && model.actions == [.underInvestigation, .close])
        #expect(model.action == .underInvestigation && model.response == "Checking")
        #expect(model.canSubmit)
        model.selectAction(.pending)
        #expect(model.action == .underInvestigation)
        model.selectAction(.close)

        await model.submit()

        #expect(harness.reports.companyResponses.get() == [IncidentResponseDraft(
            reportID: "ir-1",
            action: .close,
            response: "Checking",
            documents: [IncidentFile(path: "document/n.pdf", name: "n.pdf", size: 20, type: "document")]
        )])
        #expect(harness.menu.successText == .key(.incidentReportResponseUpdatedSuccessfully))
    }

    @Test("a site supervisor answers for the site side from the site's latest answer")
    func siteAnswer() async {
        let harness = await IncidentHarness(.siteSupervisor)
        let report = IncidentSample.report(
            status: "pending",
            siteStatus: "close",
            companyResponses: [IncidentSample.answer("underInvestigation", response: "Company text")]
        )
        let model = harness.response(report)

        #expect(model.isSiteSide && !model.isUpdate)
        #expect(model.response == "")
        #expect(model.action == .close)
        model.setResponse("Handled")
        await model.submit()

        #expect(harness.reports.siteResponses.get().map(\.action) == [.close])
        #expect(harness.reports.companyResponses.get().isEmpty)
    }

    @Test("a refused answer stays open with the reason")
    func refusedAnswer() async {
        let harness = await IncidentHarness(.company)
        harness.reports.saveOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Closed by company"))))
        let model = harness.response(IncidentSample.report())
        model.setResponse("Text")

        await model.submit()

        #expect(!model.isFinished && model.failure == .verbatim("Closed by company"))
        let full = harness.response(IncidentSample.report())
        full.addFiles((1...5).map { ComplaintSample.photo("IMG_\($0).jpg") })
        #expect(!full.mayAddFiles() && full.failure == .key(.fileCountLimit, ["5"]))
    }

    @Test("an assignment to a role needs members and sends the role's code")
    func assignToRole() async {
        let harness = await IncidentHarness(.company)
        let model = harness.assign(IncidentSample.report())
        await model.start()

        #expect(model.target == .role && model.hint == .incidentAssignTypeHint)
        #expect(model.roleLabel(IncidentSample.roles[1]) == .key(.incidentRoleWithoutPermission, ["Clerks"]))
        #expect(model.roleLabel(IncidentSample.roles[0]) == .verbatim("Supervisors"))
        #expect(!model.canSubmit && model.isSubmitAvailable)
        await model.submit()
        #expect(model.check.firstInvalidField == .role && model.error(for: .role) == .key(.roleIsRequired))
        await model.selectRole(id: "r-1")
        #expect(harness.reports.memberRequests.get() == ["r-1"])
        #expect(!model.canSubmit)
        #expect(model.error(for: .members) == .key(.incidentSelectAtLeastOneUser))
        await model.submit()
        #expect(model.check.firstInvalidField == .members && harness.reports.assignments.get().isEmpty)
        model.toggleMember(id: "u-1")
        model.notes = "  Please check "

        await model.submit()

        #expect(harness.reports.assignments.get() == [IncidentAssignmentDraft(
            reportID: "ir-1",
            target: .role(roleID: "r-1", roleCode: "SUP", memberIDs: ["u-1"]),
            notes: "Please check"
        )])
        #expect(model.isFinished)
        #expect(harness.menu.successText == .key(.assignIncidentReportSuccess))
    }

    @Test("an assignment to Site Management goes to the report's site, or to a chosen active site")
    func assignToSite() async {
        let harness = await IncidentHarness(.company)
        let known = harness.assign(IncidentSample.report())
        await known.start()
        await known.selectTarget(.siteManagement)
        #expect(known.hasKnownSite && known.knownSiteName == "Tower A" && known.canSubmit)
        #expect(harness.reports.siteCalls.get() == 0)
        await known.submit()
        #expect(harness.reports.assignments.get().last == IncidentAssignmentDraft(reportID: "ir-1", target: .siteManagement(siteID: "s-1")))

        var unknownSite = IncidentSample.report()
        unknownSite.site = nil
        let model = harness.assign(unknownSite)
        await model.start()
        await model.selectTarget(.siteManagement)
        #expect(harness.reports.siteCalls.get() == 1)
        #expect(!model.canSubmit)
        await model.submit()
        #expect(model.error(for: .site) == .key(.pleaseSelectSiteManagement))
        model.selectSite(id: "site-2")
        await model.submit()
        #expect(harness.reports.assignments.get().last == IncidentAssignmentDraft(reportID: "ir-1", target: .siteManagement(siteID: "site-2")))
    }

    @Test("the history names the role, the people, the translated step and the time")
    func history() async {
        let harness = await IncidentHarness(.company)
        harness.reports.historyOutcome.set(.success([
            IncidentAssignmentRecord(
                id: "h-1",
                roleName: "Supervisors",
                action: "ASSIGNED",
                assigneeNames: ["Ali", "Omar"],
                assignedByName: "Owner",
                notes: "First",
                createdAt: HomeSample.date("2023-11-14T08:00:00Z")
            ),
            IncidentAssignmentRecord(id: "h-2", action: "moved"),
        ]))
        let model = harness.history(IncidentSample.report())

        await model.start()

        #expect(model.items == [
            IncidentAssignmentItem(
                id: "h-1",
                roleName: "Supervisors",
                assignedBy: "Owner",
                assignees: "Ali, Omar",
                action: .key(.assigned),
                notes: "First",
                dateText: "14 Nov 2023, 11:00 AM"
            ),
            IncidentAssignmentItem(id: "h-2", roleName: nil, assignedBy: nil, assignees: nil, action: .verbatim("MOVED"), notes: nil, dateText: nil),
        ])
        #expect(!model.isEmpty)
        #expect(IncidentHistoryModel.actionText("reassigned") == .key(.reassigned))
    }
}
