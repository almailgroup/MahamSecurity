import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

final class StubPeerVerificationRepository: PeerVerificationRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case assign(site: String, employee: String, colleagues: [String], minutes: Int)
        case reassign(id: String, colleagues: [String], minutes: Int)
        case close(id: String, note: String?)
        case submit(id: String, photo: String?, note: String?, latitude: Double, longitude: Double)
    }

    let queries = Locked<[PeerVerificationQuery]>([])
    let pages = Locked<[Int: Result<PeerVerificationPage, APIError>]>([:])
    let siteOptions = Locked<[SiteOption]>(RecordSample.sites)
    let sites = Locked<[PeerPerson]>([PeerPerson(id: "s-1", name: "Tower A"), PeerPerson(id: "s-2", name: "Tower B")])
    let employees = Locked<[PeerPerson]>([PeerPerson(id: "g-1", name: "Ali")])
    let colleagueLookups = Locked<[String]>([])
    let colleagueOutcome = Locked<Result<PeerColleagueLookup, APIError>>(
        .success(PeerColleagueLookup(siteID: "s-1", colleagues: [PeerPerson(id: "g-2", name: "Bilal"), PeerPerson(id: "g-3", name: "Chandra")]))
    )
    let assignedOutcome = Locked<Result<[PeerVerification], APIError>>(.success([]))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))

    func peerVerifications(_ query: PeerVerificationQuery, page: Int, limit: Int) async throws -> PeerVerificationPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? PeerVerificationPage()
    }

    func filterSites() async throws -> [SiteOption] { siteOptions.get() }

    func assignableSites() async throws -> [PeerPerson] { sites.get() }

    func checkedInEmployees(siteID: String) async throws -> [PeerPerson] { employees.get() }

    func colleagues(employeeID: String, peerVerificationID: String?, siteID: String?) async throws -> PeerColleagueLookup {
        colleagueLookups.update { $0.append("\(employeeID)|\(peerVerificationID ?? "-")|\(siteID ?? "-")") }
        return try colleagueOutcome.get().get()
    }

    func assign(siteID: String, employeeID: String, colleagueIDs: [String], deadlineMinutes: Int) async throws {
        calls.update { $0.append(.assign(site: siteID, employee: employeeID, colleagues: colleagueIDs, minutes: deadlineMinutes)) }
        try callOutcome.get().get()
    }

    func reassign(id: String, colleagueIDs: [String], deadlineMinutes: Int) async throws {
        calls.update { $0.append(.reassign(id: id, colleagues: colleagueIDs, minutes: deadlineMinutes)) }
        try callOutcome.get().get()
    }

    func close(id: String, reviewNote: String?) async throws {
        calls.update { $0.append(.close(id: id, note: reviewNote)) }
        try callOutcome.get().get()
    }

    func assigned() async throws -> [PeerVerification] {
        try assignedOutcome.get().get()
    }

    func submit(id: String, photoKey: String?, note: String?, latitude: Double, longitude: Double) async throws {
        calls.update { $0.append(.submit(id: id, photo: photoKey, note: note, latitude: latitude, longitude: longitude)) }
        try callOutcome.get().get()
    }
}

enum PeerSample {
    static func record(
        _ id: String = "pv-1",
        status: PeerVerificationStatus = .failed,
        failure: PeerVerificationFailure? = .outsideSite,
        assignedBy: AccountType? = .company,
        photo: String? = "peer-verification/pv-1/a.jpg"
    ) -> PeerVerification {
        PeerVerification(
            id: id,
            status: status,
            failure: failure,
            photoPath: photo,
            submitNote: "At the gate",
            capturedAt: HomeSample.date("2023-11-14T19:45:00Z"),
            deadlineAt: HomeSample.date("2023-11-14T20:00:00Z"),
            employee: PeerPerson(id: "g-1", name: "Ali Hassan"),
            assignedColleagues: [PeerPerson(id: "g-2", name: "Bilal")],
            site: PeerPerson(id: "s-1", name: "Tower A"),
            assignedBy: assignedBy.map { PeerPerson(id: "u-1", name: "Sami", accountType: $0) }
        )
    }
}

@MainActor
struct PeerHarness {
    let menu: MenuHarness
    let peers = StubPeerVerificationRepository()
    let uploads = StubUploadRepository()
    let location = FakeLocation()
    let camera = FakeCameraAccess()
    let settings = FakeSettings()
    let changes = PeerVerificationChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list() -> PeerVerificationListModel {
        PeerVerificationListModel(session: session, navigation: navigation, peers: peers, changes: changes, timekeeper: time.running)
    }

    func assigned() -> AssignedPeerVerificationsModel {
        AssignedPeerVerificationsModel(session: session, navigation: navigation, peers: peers, changes: changes, timekeeper: time.running)
    }

    func details(_ record: PeerVerification = PeerSample.record()) -> PeerVerificationDetailsModel {
        PeerVerificationDetailsModel(
            record: record,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            peers: peers,
            changes: changes,
            timekeeper: time.running
        )
    }

    func form(_ arguments: PeerVerificationAssignArguments) -> PeerVerificationAssignModel {
        PeerVerificationAssignModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            peers: peers,
            changes: changes
        )
    }

    func capture(_ record: PeerVerification = PeerSample.record(status: .pending, failure: nil)) -> PeerVerificationCaptureModel {
        PeerVerificationCaptureModel(
            record: record,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            peers: peers,
            uploads: uploads,
            location: location,
            camera: camera,
            settings: settings,
            changes: changes,
            timekeeper: time.running
        )
    }
}

@Suite("Peer verification: who may do what")
@MainActor
struct PeerVerificationRuleTests {
    @Test("the owner and site supervisors may everything; staff need each permission; guards answer only")
    func access() async throws {
        let owner = await PeerHarness(.company)
        #expect(owner.list().canView && owner.list().canAssign)
        let supervisor = await PeerHarness(.siteSupervisor)
        #expect(supervisor.list().canView && supervisor.list().canAssign)
        let guardHarness = await PeerHarness(.guard)
        #expect(!guardHarness.list().canView)
        let staff = await PeerHarness(.companyRole, permissions: [.peerVerificationList])
        #expect(staff.list().canView && !staff.list().canAssign)
        let details = staff.details()
        #expect(!details.canViewPhoto && !details.canClose && !details.canReassign)
        #expect(details.details(languageCode: "en").photoPath == nil)
    }

    @Test("a check is closed by its own side only, while pending or failed")
    func sameSide() {
        #expect(PeerVerificationRules.isSameSide(actor: .companyRole, creator: .company))
        #expect(PeerVerificationRules.isSameSide(actor: .company, creator: .companyRole))
        #expect(!PeerVerificationRules.isSameSide(actor: .siteSupervisor, creator: .company))
        #expect(PeerVerificationRules.isSameSide(actor: .siteSupervisor, creator: .siteSupervisor))
        #expect(!PeerVerificationRules.isSameSide(actor: .company, creator: .siteSupervisor))
        #expect(!PeerVerificationRules.isSameSide(actor: .company, creator: nil))
    }

    @Test("close and assign again follow the status")
    func rowRules() async throws {
        let owner = await PeerHarness(.company)
        #expect(owner.details(PeerSample.record(status: .failed)).canClose)
        #expect(owner.details(PeerSample.record(status: .pending, failure: nil)).canClose)
        #expect(!owner.details(PeerSample.record(status: .verified, failure: nil)).canClose)
        #expect(!owner.details(PeerSample.record(status: .closed, failure: nil)).canClose)
        #expect(!owner.details(PeerSample.record(status: .failed, assignedBy: .siteSupervisor)).canClose)
        #expect(owner.details(PeerSample.record(status: .failed)).canReassign)
        #expect(!owner.details(PeerSample.record(status: .pending, failure: nil)).canReassign)
    }
}

@Suite("Peer verification: the lists")
@MainActor
struct PeerVerificationListTests {
    @Test("the reviewers' list loads the filter's sites for the company side, searches and filters")
    func filters() async throws {
        let harness = await PeerHarness(.company)
        let model = harness.list()
        await model.start()
        #expect(model.sites.map(\.id) == ["site-1", "site-2"])

        await model.search("  ali ")
        #expect(harness.peers.queries.get().last?.search == "ali")

        var draft = model.makeFilterDraft()
        #expect(draft.showsSiteFilter)
        #expect(draft.dates.clock.dayText(draft.dates.earliestDate) == "2021-01-01")
        draft.status = .failed
        draft.siteID = "site-2"
        draft.dates.setFromDate(LeaveSample.day("2023-11-01"))
        await model.apply(draft)

        let query = try #require(harness.peers.queries.get().last)
        #expect(query == PeerVerificationQuery(search: "ali", status: .failed, siteID: "site-2", fromDate: "2023-11-01"))
        #expect(model.isFilterApplied)

        await model.clearFilters()
        #expect(harness.peers.queries.get().last == PeerVerificationQuery(search: "ali"))
    }

    @Test("a site supervisor has no site filter")
    func supervisorSites() async throws {
        let harness = await PeerHarness(.siteSupervisor)
        let model = harness.list()
        await model.start()

        #expect(model.sites.isEmpty)
        var draft = model.makeFilterDraft()
        draft.siteID = "site-1"
        #expect(draft.selection.siteID == nil)
    }

    @Test("cards show the status and failure; a guard's card leaves out the reviewers' lines")
    func cards() async throws {
        let harness = await PeerHarness(.company)
        let card = harness.list().card(for: PeerSample.record(), languageCode: "en")
        #expect(card.employeeName == "Ali Hassan")
        #expect(card.status.title == .peerVerificationFailed)
        #expect(card.failure?.title == .peerVerificationReasonOutside)
        #expect(card.colleagues == "Bilal")
        #expect(card.assignedBy == "Sami")
        #expect(card.deadline == "14 Nov 2023, 23:00")

        let guardHarness = await PeerHarness(.guard)
        let own = guardHarness.assigned().card(for: PeerSample.record(), languageCode: "en")
        #expect(own.colleagues == nil)
        #expect(own.assignedBy == nil)
        #expect(own.siteName == "Tower A")
    }

    @Test("rows open the details; the add button opens the form; changes reload the list")
    func navigation() async throws {
        let harness = await PeerHarness(.company)
        let model = harness.list()
        await model.start()
        let record = PeerSample.record()

        model.open(record)
        model.add()
        #expect(harness.pushed == [.peerVerificationDetails(record), .peerVerificationAssign(.new)])

        let before = harness.peers.queries.get().count
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.peers.queries.get().count == before + 1)
    }

    @Test("a guard's checks load, fail with a retry, and open the answer screen")
    func assignedList() async throws {
        let harness = await PeerHarness(.guard)
        harness.peers.assignedOutcome.set(.failure(.noConnection))
        let model = harness.assigned()

        await model.loadIfNeeded()
        #expect(model.phase.failure != nil)

        let record = PeerSample.record(status: .pending, failure: nil)
        harness.peers.assignedOutcome.set(.success([record]))
        await model.load()
        #expect(model.phase == .loaded)
        #expect(model.records == [record])

        model.open(record)
        #expect(harness.pushed == [.peerVerificationCapture(record)])
    }
}

@Suite("Peer verification: one check")
@MainActor
struct PeerVerificationDetailsTests {
    @Test("the details read dashes for what is missing and show the photo to those who may see it")
    func details() async throws {
        let harness = await PeerHarness(.company)
        var record = PeerSample.record()
        record.assignedBy = nil
        let details = harness.details(record).details(languageCode: "en")

        #expect(details.photoPath == "peer-verification/pv-1/a.jpg")
        #expect(details.assignedBy == "\u{2014}")
        #expect(details.photoTime == "14 Nov 2023, 22:45")
        #expect(details.submitNote == "At the gate")
        #expect(details.reviewNote == nil)
    }

    @Test("closing sends the trimmed note, or none, and goes back")
    func close() async throws {
        let harness = await PeerHarness(.company)
        harness.navigation.push(.peerVerifications)
        harness.navigation.push(.peerVerificationDetails(PeerSample.record()))
        let model = harness.details()

        await model.close(note: "  ")

        #expect(harness.peers.calls.get() == [.close(id: "pv-1", note: nil)])
        #expect(harness.pushed == [.peerVerifications])
        #expect(harness.changes.revision == 1)
        #expect(harness.menu.successText == .key(.closed))
    }

    @Test("after assigning again, the details go back to the list")
    func reassignReturns() async throws {
        let harness = await PeerHarness(.company)
        let record = PeerSample.record()
        harness.navigation.push(.peerVerificationDetails(record))
        let model = harness.details(record)

        model.reassign()
        #expect(harness.pushed.last == .peerVerificationAssign(.again(record)))
        harness.navigation.pop()
        model.reappeared()
        #expect(harness.pushed == [.peerVerificationDetails(record)])

        model.reassign()
        harness.changes.recordChange()
        harness.navigation.pop()
        model.reappeared()
        #expect(harness.pushed.isEmpty)
    }
}

@Suite("Peer verification: assigning")
@MainActor
struct PeerVerificationAssignTests {
    @Test("a new check: site, checked-in employee, colleagues and the deadline")
    func assign() async throws {
        let harness = await PeerHarness(.company)
        harness.navigation.push(.peerVerificationAssign(.new))
        let model = harness.form(.new)
        await model.load()
        #expect(model.sites.count == 2)
        #expect(model.siteID == nil)

        await model.submit()
        #expect(harness.menu.errorText == .key(.peerVerificationSelectEmployee))

        await model.selectSite("s-1")
        #expect(model.employees.map(\.id) == ["g-1"])
        await model.selectEmployee("g-1")
        #expect(harness.peers.colleagueLookups.get() == ["g-1|-|s-1"])
        #expect(model.colleagues.count == 2)

        await model.submit()
        #expect(harness.menu.errorText == .key(.peerVerificationColleaguesRequired))

        model.toggle(model.colleagues[1])
        model.toggle(model.colleagues[0])
        model.deadline = "4a5"
        #expect(model.deadline == "45")
        await model.submit()

        #expect(harness.peers.calls.get() == [.assign(site: "s-1", employee: "g-1", colleagues: ["g-3", "g-2"], minutes: 45)])
        #expect(harness.menu.successText == .key(.peerVerificationAssignedSuccessfully))
        #expect(harness.pushed.isEmpty)
        #expect(harness.changes.revision == 1)
    }

    @Test("the only site is chosen by itself")
    func onlySite() async throws {
        let harness = await PeerHarness(.siteSupervisor)
        harness.peers.sites.set([PeerPerson(id: "s-9", name: "Only")])
        let model = harness.form(.new)

        await model.load()

        #expect(model.siteID == "s-9")
        #expect(model.employees.map(\.id) == ["g-1"])
    }

    @Test("the deadline must be between 5 and 240 minutes")
    func deadlineRange() async throws {
        let harness = await PeerHarness(.company)
        let model = harness.form(.new)
        #expect(model.deadline == "30")

        for text in ["4", "241", ""] {
            model.deadline = text
            await model.submit()
            #expect(harness.menu.errorText == .key(.peerVerificationDeadlineRange))
        }
    }

    @Test("assigning again keeps the employee and the check's site and sends the new colleagues")
    func reassign() async throws {
        let harness = await PeerHarness(.company)
        let record = PeerSample.record()
        let model = harness.form(.again(record))
        await model.load()

        #expect(model.isEmployeeFixed)
        #expect(model.fixedEmployeeName == "Ali Hassan")
        #expect(harness.peers.colleagueLookups.get() == ["g-1|pv-1|-"])
        model.toggle(model.colleagues[0])
        await model.submit()

        #expect(harness.peers.calls.get() == [.reassign(id: "pv-1", colleagues: ["g-2"], minutes: 30)])
        #expect(harness.menu.successText == .key(.peerVerificationReassignedSuccessfully))
    }

    @Test("an employee chosen beforehand takes the site the server names")
    func forEmployee() async throws {
        let harness = await PeerHarness(.company)
        let model = harness.form(.forEmployee(id: "g-1", name: "Ali"))
        await model.load()

        #expect(harness.peers.colleagueLookups.get() == ["g-1|-|-"])
        #expect(model.siteID == "s-1")
        model.toggle(model.colleagues[0])
        await model.submit()
        #expect(harness.peers.calls.get() == [.assign(site: "s-1", employee: "g-1", colleagues: ["g-2"], minutes: 30)])
    }

    @Test("a refused colleague lookup shows the server's words; none found shows the hint")
    func noColleagues() async throws {
        let harness = await PeerHarness(.company)
        harness.peers.colleagueOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Guard is not checked in"))))
        let model = harness.form(.forEmployee(id: "g-1", name: "Ali"))
        await model.load()
        #expect(model.noColleaguesText == .verbatim("Guard is not checked in"))

        harness.peers.colleagueOutcome.set(.success(PeerColleagueLookup(siteID: "s-1", colleagues: [])))
        let empty = harness.form(.forEmployee(id: "g-1", name: "Ali"))
        await empty.load()
        #expect(empty.noColleaguesText == .key(.peerVerificationNoColleagues))
    }

    @Test("at most twenty colleagues are ticked")
    func colleagueLimit() async throws {
        let harness = await PeerHarness(.company)
        let many = (1...21).map { PeerPerson(id: "c-\($0)", name: "C\($0)") }
        harness.peers.colleagueOutcome.set(.success(PeerColleagueLookup(siteID: "s-1", colleagues: many)))
        let model = harness.form(.forEmployee(id: "g-1", name: "Ali"))
        await model.load()

        for colleague in many {
            model.toggle(colleague)
        }

        #expect(model.selectedColleagues.count == 20)
        model.toggle(many[0])
        #expect(model.selectedColleagues.count == 19)
    }

    @Test("staff need the add or update permission to send")
    func staffPermissions() async throws {
        let add = await PeerHarness(.companyRole, permissions: [.peerVerificationList, .peerVerificationAdd])
        #expect(add.form(.new).canSubmit)
        #expect(!add.form(.again(PeerSample.record())).canSubmit)
        let update = await PeerHarness(.companyRole, permissions: [.peerVerificationList, .peerVerificationUpdate])
        #expect(update.form(.again(PeerSample.record())).canSubmit)
    }
}

@Suite("Peer verification: a guard's answer")
@MainActor
struct PeerVerificationCaptureTests {
    @Test("a photo or a note is needed")
    func needsInput() async throws {
        let harness = await PeerHarness(.guard)
        let model = harness.capture()

        await model.submit()

        #expect(harness.menu.errorText == .key(.peerVerificationPhotoOrNoteRequired))
        #expect(harness.peers.calls.get().isEmpty)
        #expect(model.submitTitle == .peerVerificationSubmitNote)
    }

    @Test("the photo is stored in the check's folder and sent with the note and the position")
    func submitPhoto() async throws {
        let harness = await PeerHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "peer-verification/pv-1/123.jpg")))
        harness.navigation.push(.peerVerificationCapture(PeerSample.record(status: .pending, failure: nil)))
        let model = harness.capture()
        await model.takePhoto(isCameraAvailable: true)
        #expect(model.showsCamera)
        model.tookPhoto(AttendanceSample.photo)
        model.note = "  At gate  "
        #expect(model.submitTitle == .peerVerificationSubmitPhoto)

        await model.submit()

        let upload = try #require(harness.uploads.requests.get().first)
        #expect(upload.folder == "peer-verification/pv-1")
        #expect(upload.contentType == "image/jpeg")
        #expect(harness.peers.calls.get() == [.submit(
            id: "pv-1",
            photo: "peer-verification/pv-1/123.jpg",
            note: "At gate",
            latitude: AttendanceSample.atSite.latitude,
            longitude: AttendanceSample.atSite.longitude
        )])
        #expect(harness.menu.successText == .key(.peerVerificationVerified))
        #expect(harness.pushed.isEmpty)
        #expect(harness.changes.revision == 1)
    }

    @Test("without a position nothing is sent")
    func needsLocation() async throws {
        let harness = await PeerHarness(.guard)
        harness.location.status = .refused
        let model = harness.capture()
        model.note = "Here"

        await model.submit()

        #expect(harness.menu.errorText == .key(.peerVerificationLocationRequired))
        #expect(harness.peers.calls.get().isEmpty)
    }

    @Test("a refused camera shows the way to Settings; a missing camera says so")
    func camera() async throws {
        let harness = await PeerHarness(.guard)
        harness.camera.current = .refused
        let model = harness.capture()

        await model.takePhoto(isCameraAvailable: true)
        #expect(model.permissionAlert == PermissionAlert(subject: .camera, isPermanent: true))
        #expect(!model.showsCamera)
        model.openSettings()
        #expect(harness.settings.opened == 1)

        await model.takePhoto(isCameraAvailable: false)
        #expect(harness.menu.errorText == .key(.cameraUnavailable))
    }

    @Test("the note stops at 500 characters")
    func noteLimit() async throws {
        let harness = await PeerHarness(.guard)
        let model = harness.capture()
        model.note = String(repeating: "a", count: 600)
        #expect(model.note.count == 500)
    }
}
