import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubSiteSupervisorRepository: SiteSupervisorRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case delete(String)
        case toggle(String)
    }

    let queries = Locked<[SiteSupervisorQuery]>([])
    let pages = Locked<[Int: Result<SiteSupervisorPage, APIError>]>([:])
    let record = Locked<Result<SiteSupervisorRecord, APIError>>(.success(SupervisorSample.record()))
    let recordReads = Locked(0)
    let created = Locked<[SiteSupervisorDraft]>([])
    let updated = Locked<[(id: String, draft: SiteSupervisorDraft)]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let policies = Locked<[LeavePolicyOption]>([LeavePolicyOption(id: "lp-1", policyName: "Supervisors")])

    func supervisors(_ query: SiteSupervisorQuery, page: Int, limit: Int) async throws -> SiteSupervisorPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? SiteSupervisorPage()
    }

    func supervisor(id: String) async throws -> SiteSupervisorRecord {
        recordReads.update { $0 += 1 }
        return try record.get().get()
    }

    func createSupervisor(_ draft: SiteSupervisorDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateSupervisor(id: String, _ draft: SiteSupervisorDraft) async throws {
        updated.update { $0.append((id, draft)) }
        try saveOutcome.get().get()
    }

    func deleteSupervisor(id: String) async throws {
        calls.update { $0.append(.delete(id)) }
        try callOutcome.get().get()
    }

    func toggleSupervisorStatus(id: String) async throws {
        calls.update { $0.append(.toggle(id)) }
        try callOutcome.get().get()
    }

    func siteLeavePolicies() async throws -> [LeavePolicyOption] {
        policies.get()
    }
}

enum SupervisorSample {
    static func row(_ id: String = "u-1", isActive: Int = 1) -> SiteSupervisor {
        SiteSupervisor(
            id: id,
            name: "Huda Saleh",
            email: "huda@example.com",
            mobile: "+965 55512345",
            profileImage: "profile/huda.jpg",
            isActive: isActive,
            supervisorNumber: "SUP-1",
            sites: [SiteSupervisorSite(id: "s-1", name: "Tower A"), SiteSupervisorSite(id: "s-2", name: "Tower B")]
        )
    }

    static func record(policyID: String = "lp-9") -> SiteSupervisorRecord {
        SiteSupervisorRecord(
            id: "u-1",
            name: "Huda Saleh",
            email: "huda@example.com",
            mobile: "+965 55512345",
            profileImage: "profile/huda.jpg",
            isActive: 1,
            address: Address(fullAddress: "Block 4", country: "Kuwait", state: "Hawalli", city: "Salmiya"),
            countryID: "c-kw",
            stateID: "st-1",
            cityID: "ci-1",
            nationalityDisplay: "Kuwaiti",
            profile: SiteSupervisorProfile(
                supervisorNumber: "SUP-1",
                gender: .female,
                dateOfBirth: HomeSample.date("1990-03-31T21:00:00Z"),
                joinDate: HomeSample.date("2023-12-31T21:00:00Z"),
                notes: "Day shifts",
                nationalityID: "c-kw",
                civilID: "123456789012",
                civilIDExpiryDate: HomeSample.date("2030-01-01T00:00:00Z"),
                presentAddress: Address(fullAddress: "Block 4", country: "Kuwait", state: "Hawalli", city: "Salmiya"),
                presentAddressCountryID: "c-kw",
                presentAddressStateID: "st-1",
                presentAddressCityID: "ci-1",
                isPresentSameAsPermanent: true,
                qualification: "Diploma",
                experience: 4,
                leavePolicyID: policyID,
                weekOffDays: [5, 7],
                siteIDs: ["s-1", "s-2"]
            ),
            sites: [SiteSupervisorSite(id: "s-1", name: "Tower A", isActive: 1), SiteSupervisorSite(id: "s-2", name: "Tower B", isActive: 2)],
            leavePolicy: LeavePolicyOption(id: policyID, policyName: "Old policy"),
            documents: [TaskDocument(id: "d-1", name: "civil.pdf", fileURL: "document/civil.pdf", fileType: "document", fileSize: 120)]
        )
    }
}

/// A signed-in session with the supervisor models and what they talk to.
@MainActor
struct SupervisorHarness {
    let menu: MenuHarness
    let supervisors = StubSiteSupervisorRepository()
    let employees = StubEmployeeRepository()
    let profiles = StubProfileRepository()
    let uploads = StubUploadRepository()
    let changes = EmployeeChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
        profiles.countries.set([
            NationalityOption(id: "c-kw", name: "Kuwait", nationality: "Kuwaiti"),
            NationalityOption(id: "c-in", name: "India", nationality: "Indian"),
        ])
    }

    var pushed: [Route] { menu.pushed }

    func list() -> SiteSupervisorListModel {
        SiteSupervisorListModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            supervisors: supervisors,
            users: menu.users,
            changes: changes,
            timekeeper: time.running
        )
    }

    func details() -> SiteSupervisorDetailsModel {
        SiteSupervisorDetailsModel(
            supervisorID: "u-1",
            session: menu.session,
            messages: menu.messages,
            supervisors: supervisors,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ arguments: SiteSupervisorFormArguments = .add) -> SiteSupervisorFormModel {
        SiteSupervisorFormModel(
            arguments: arguments,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            supervisors: supervisors,
            employees: employees,
            profiles: profiles,
            uploads: uploads,
            changes: changes,
            timekeeper: time.running
        )
    }
}

@MainActor
@Suite("Site supervisors: the list")
struct SiteSupervisorListTests {
    @Test("the owner gets every action, and the card names the supervisor's sites")
    func owner() async {
        let harness = await SupervisorHarness(.company)
        harness.supervisors.pages.set([1: .success(SiteSupervisorPage(supervisors: [SupervisorSample.row()], total: 1))])
        let model = harness.list()
        #expect(model.canView && model.canAdd && model.canViewDetails)
        let reads = harness.menu.users.calls.get().permissions

        await model.start()

        #expect(harness.supervisors.queries.get() == [SiteSupervisorQuery()])
        // The owner has no role to read.
        #expect(harness.menu.users.calls.get().permissions == reads)
        let card = model.card(for: SupervisorSample.row())
        #expect(card.actions == [.toggleStatus, .edit, .changePassword, .delete])
        #expect(card.sites == "Tower A, Tower B")
        #expect(card.supervisorNumber == "SUP-1" && card.imagePath == "profile/huda.jpg")
    }

    @Test("staff read their permissions again first, and get the actions of their keys")
    func staff() async {
        let viewer = await SupervisorHarness(.companyRole, permissions: [.siteSupervisorList])
        let viewerModel = viewer.list()
        let reads = viewer.menu.users.calls.get().permissions
        await viewerModel.start()
        #expect(viewer.menu.users.calls.get().permissions == reads + 1)
        #expect(viewerModel.canView && !viewerModel.canAdd && !viewerModel.canViewDetails)
        #expect(viewerModel.card(for: SupervisorSample.row()).actions.isEmpty)

        // The server opens the record with the update key as well as with the view key.
        let editor = await SupervisorHarness(.companyRole, permissions: [.siteSupervisorList, .siteSupervisorUpdate])
        let editorModel = editor.list()
        #expect(editorModel.canViewDetails)
        #expect(editorModel.card(for: SupervisorSample.row()).actions == [.toggleStatus, .edit])

        // Without the list key nothing is offered, whatever else the role holds.
        let lister = await SupervisorHarness(.companyRole, permissions: [.siteSupervisorDelete, .siteSupervisorChangesPassword])
        let listerModel = lister.list()
        #expect(!listerModel.canView)
        #expect(listerModel.card(for: SupervisorSample.row()).actions == [.changePassword])
    }

    @Test("the search is trimmed and lower-cased; the status filter applies and clears")
    func filters() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.list()

        await model.start()
        await model.search(" Huda ")
        await model.apply(.active)
        await model.clearFilters()

        #expect(harness.supervisors.queries.get() == [
            SiteSupervisorQuery(),
            SiteSupervisorQuery(search: "huda"),
            SiteSupervisorQuery(search: "huda", activeStatus: 1),
            SiteSupervisorQuery(search: "huda"),
        ])
    }

    @Test("switching flips the row; deleting removes it and says so; a row opens its record and form")
    func actions() async {
        let harness = await SupervisorHarness(.company)
        harness.supervisors.pages.set([1: .success(SiteSupervisorPage(supervisors: [SupervisorSample.row(), SupervisorSample.row("u-2")], total: 2))])
        let model = harness.list()
        await model.start()
        #expect(model.question(for: .toggleStatus, on: SupervisorSample.row())?.title == .key(.inactiveSupervisor))
        #expect(model.question(for: .toggleStatus, on: SupervisorSample.row(isActive: 2))?.message
            == .format(.activeInactiveEmployeeDesc, [.key(.activeThisSupervisor)]))

        await model.perform(.toggleStatus, on: SupervisorSample.row())
        await model.perform(.delete, on: SupervisorSample.row("u-2"))

        #expect(model.list.items.map(\.id) == ["u-1"])
        #expect(model.list.items.first?.isActive == 2)
        #expect(harness.supervisors.calls.get() == [.toggle("u-1"), .delete("u-2")])
        #expect(harness.menu.successText == .key(.siteSupervisorDeletedSuccessfully))

        model.openDetails(SupervisorSample.row())
        model.add()
        model.open(.edit, for: SupervisorSample.row())
        #expect(harness.pushed == [
            .siteSupervisorDetails(id: "u-1"), .siteSupervisorForm(.add), .siteSupervisorForm(.edit(supervisorID: "u-1")),
        ])
    }
}

@MainActor
@Suite("Site supervisors: the details")
struct SiteSupervisorDetailsTests {
    @Test("the record is laid out as an employee's, with the supervisor's number and sites")
    func layout() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.details()

        await model.start()

        let header = model.header
        #expect(header?.numberLabel == .siteSupervisorId && header?.typeLabel == .siteSupervisor)
        #expect(header?.employeeNumber == "SUP-1")
        #expect(header?.location == "Salmiya, Kuwait")
        #expect(model.stats.map(\.field) == [.experience, .site, .weekOff, .leavePolicy])
        #expect(model.stats.first?.value == .verbatim("4"))
        #expect(model.siteNames == "Tower A, Tower B")
        let personal = model.sections.first { $0.kind == .personal }
        #expect(personal?.rows.map(\.field).contains(.supervisorNumber) == true)
        #expect(personal?.rows.first?.value == .verbatim("01 Apr 1990"))
        let professional = model.sections.first { $0.kind == .professional }
        #expect(professional?.rows.first?.value == .key(.siteSupervisor))
        #expect(model.sections.map(\.kind) == [.personal, .professional, .identification, .permanentAddress, .presentAddress, .notes])
        #expect(model.assignedSites.map(\.isActive) == [true, false])
        #expect(model.documentTiles.map(\.status) == [.verified, .notUploaded, .pending])
    }

    @Test("staff need the list key and the view or update key")
    func access() async {
        #expect(!(await SupervisorHarness(.companyRole, permissions: [.siteSupervisorView])).details().canView)
        #expect((await SupervisorHarness(.companyRole, permissions: [.siteSupervisorList, .siteSupervisorView])).details().canView)
        #expect((await SupervisorHarness(.companyRole, permissions: [.siteSupervisorList, .siteSupervisorUpdate])).details().canView)
    }

    @Test("a first load that fails replaces the screen")
    func failure() async {
        let harness = await SupervisorHarness(.company)
        harness.supervisors.record.set(.failure(.noConnection))
        let model = harness.details()

        await model.start()

        #expect(!model.showsContent)
        if case .failed = model.phase {} else { Issue.record("The screen should show the failure.") }
    }
}

@MainActor
@Suite("Site supervisors: the form")
struct SiteSupervisorFormTests {
    @Test("a new supervisor needs a contact, an identity, a site and the personal details")
    func create() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.form()
        await model.start()
        #expect(model.missingPrerequisites.isEmpty)
        // A new supervisor is offered the active sites only.
        #expect(model.offeredSites.map(\.id) == ["s-1"])

        model.name = "Huda Saleh"
        model.email = "huda@example.com"
        model.password = "Secret#12"
        model.selectGender(.female)
        model.setDateOfBirth(HomeSample.date("1990-03-31T21:00:00Z"))
        model.setJoinDate(HomeSample.date("2023-12-31T21:00:00Z"))
        model.addressLine = "Block 4"
        await model.selectCountry(id: "c-kw", for: .permanent)
        await model.selectState(id: "st-1", for: .permanent)
        model.selectCity(id: "ci-1", for: .permanent)
        model.setSameAsPermanent(true)
        model.selectNationality(id: "c-kw")
        await model.selectLeavePolicy(id: "lp-1")
        model.toggleSite(id: "s-2")
        #expect(model.siteIDs.isEmpty)
        model.toggleSite(id: "s-1")
        #expect(!model.canSave && model.showsCivilIDOrPassportMessage)
        model.passportNumber = "ab12345"
        model.setPassportExpiry(HomeSample.date("2030-01-01T00:00:00Z"))
        model.toggleWeekOff(5)
        #expect(model.canSave)

        await model.save()

        let draft = harness.supervisors.created.get().first
        #expect(draft?.password == "Secret#12")
        #expect(draft?.mobile == "")
        #expect(draft?.passportNumber == "AB12345")
        #expect(draft?.dateOfBirth == "1990-04-01" && draft?.joinDate == "2024-01-01")
        #expect(draft?.siteIDs == ["s-1"])
        #expect(draft?.leavePolicyID == "lp-1")
        #expect(draft?.weekOffDays == [5])
        #expect(draft?.isPresentSameAsPermanent == true)
        #expect(draft?.presentAddress.stateID == "st-1")
        #expect(draft?.supervisorNumber == nil)
        #expect(harness.menu.successText == .key(.siteSupervisorCreatedSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("an early tap on Create shows every missing field, goes to the first and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.form()
        await model.start()
        #expect(model.isSaveAvailable && !model.canSave)
        #expect(model.error(for: .sites) == nil)

        await model.save()

        #expect(harness.supervisors.created.get().isEmpty)
        #expect(model.check.showsAllErrors && model.check.firstInvalidField == .name)
        #expect(model.error(for: .name) != nil && model.error(for: .password) != nil)
        #expect(model.error(for: .gender) == .key(.selectGender))
        #expect(model.error(for: .dateOfBirth) == .key(.pleaseSelectDate))
        #expect(model.error(for: .places) == .key(.pleaseSelectState))
        #expect(model.error(for: .nationality) == .key(.selectNationality))
        #expect(model.error(for: .sites) == .key(.selectAtLeastOneSite))
        #expect(model.error(for: .leavePolicy) == .key(.errorExtraInputRequired))
        #expect(model.error(for: .joinDate) == nil)
    }

    @Test("a new supervisor joins today and lives in Kuwait; a change keeps the record's values")
    func presets() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.form()
        #expect(model.dayText(model.joinDate) == "2023-11-15")
        await model.start()
        #expect(model.permanent.countryID == "c-kw" && model.permanent.countryName == "Kuwait")
        #expect(model.permanent.states?.map(\.id) == ["st-1", "st-2"])

        let change = harness.form(.edit(supervisorID: "u-1"))
        #expect(change.joinDate == nil)
    }

    @Test("a change opens on the record, keeps its policy choosable and keeps an inactive site")
    func edit() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.form(.edit(supervisorID: "u-1"))

        await model.start()

        #expect(model.name == "Huda Saleh" && model.supervisorNumber == "SUP-1" && model.experience == "4")
        #expect(model.weekOffDays == [5, 0])
        #expect(model.leavePolicies.map(\.id) == ["lp-9", "lp-1"])
        #expect(model.leavePolicyTitle == "Old policy")
        #expect(model.permanent.stateID == "st-1" && model.permanent.cityID == "ci-1")
        #expect(model.sameAsPermanent)
        #expect(model.offeredSites.map(\.id) == ["s-1", "s-2"])
        #expect(model.chosenSites.map(\.id) == ["s-1", "s-2"])
        #expect(model.sitesTitle == "Tower A, Tower B")
        #expect(model.canSave)

        await model.save()

        let sent = harness.supervisors.updated.get()
        #expect(sent.map(\.id) == ["u-1"])
        #expect(sent.first?.draft.password == nil)
        #expect(sent.first?.draft.siteIDs == ["s-1", "s-2"])
        #expect(sent.first?.draft.profileImage == "profile/huda.jpg")
        #expect(sent.first?.draft.civilIDExpiry == "2030-01-01")
        #expect(harness.menu.successText == .key(.siteSupervisorUpdatedSuccessfully))
    }

    @Test("an inactive site the supervisor has can be let go but not ticked again")
    func inactiveSiteLetGo() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.form(.edit(supervisorID: "u-1"))
        await model.start()
        #expect(model.canToggleSite(id: "s-2"))

        model.toggleSite(id: "s-2")

        #expect(model.siteIDs == ["s-1"])
        // Still listed, greyed out, but it cannot come back while it is off.
        #expect(model.offeredSites.map(\.id) == ["s-1", "s-2"])
        #expect(!model.canToggleSite(id: "s-2"))
        model.toggleSite(id: "s-2")
        #expect(model.siteIDs == ["s-1"])
        // An active site still goes both ways.
        model.toggleSite(id: "s-1")
        #expect(model.siteIDs.isEmpty && !model.canSave)
        model.toggleSite(id: "s-1")

        await model.save()

        #expect(harness.supervisors.updated.get().first?.draft.siteIDs == ["s-1"])
    }

    @Test("a site of the supervisor's that the site list leaves out was deleted: neither offered nor sent")
    func assignedSiteMissingFromList() async {
        let harness = await SupervisorHarness(.company)
        harness.employees.siteList.set(.success([EmployeeSiteOption(id: "s-1", name: "Tower A", isActive: 1)]))
        let model = harness.form(.edit(supervisorID: "u-1"))
        await model.start()

        #expect(model.offeredSites.map(\.id) == ["s-1"])
        #expect(model.chosenSites.map(\.id) == ["s-1"])
        #expect(model.sitesTitle == "Tower A")
        #expect(!model.canToggleSite(id: "s-2"))
        #expect(model.canSave)
        await model.save()

        #expect(harness.supervisors.updated.get().first?.draft.siteIDs == ["s-1"])
    }

    @Test("a supervisor whose only site was deleted must be given a site before saving")
    func onlySiteDeleted() async {
        let harness = await SupervisorHarness(.company)
        harness.employees.siteList.set(.success([EmployeeSiteOption(id: "s-3", name: "Tower C", isActive: 1)]))
        let model = harness.form(.edit(supervisorID: "u-1"))
        await model.start()

        #expect(model.offeredSites.map(\.id) == ["s-3"])
        #expect(model.chosenSites.isEmpty && model.sitesTitle == nil && !model.canSave)
        await model.save()
        #expect(harness.supervisors.updated.get().isEmpty)
        #expect(model.check.firstInvalidField == .sites && model.error(for: .sites) == .key(.selectAtLeastOneSite))
        model.toggleSite(id: "s-3")
        #expect(model.canSave && model.error(for: .sites) == nil)
        await model.save()

        #expect(harness.supervisors.updated.get().first?.draft.siteIDs == ["s-3"])
    }

    @Test("a change of policy goes through the employee's policy change")
    func policyChange() async {
        let harness = await SupervisorHarness(.company)
        let model = harness.form(.edit(supervisorID: "u-1"))
        await model.start()

        await model.selectLeavePolicy(id: "lp-1")

        #expect(harness.employees.calls.get() == [.check("u-1"), .preview(employee: "u-1", policy: "lp-1")])
        #expect(model.policyChange?.policy.id == "lp-1")
        #expect(model.leavePolicyID == "lp-9")
    }

    @Test("without a leave policy for supervisors the form says what to add and cannot be saved")
    func prerequisites() async {
        let harness = await SupervisorHarness(.company)
        harness.supervisors.policies.set([])
        let model = harness.form()

        await model.start()

        #expect(model.missingPrerequisites == [.guardPrerequisiteAddLeavePolicy])
        #expect(model.prerequisiteIntro == .siteSupervisorPrerequisiteBannerIntro)
        #expect(model.prerequisiteFooter == .siteSupervisorPrerequisiteBannerFooter)
        // The banner says why the button waits.
        #expect(!model.canSave && !model.isSaveAvailable)
    }

    @Test("staff need the list key with the add or update key")
    func access() async {
        let adder = await SupervisorHarness(.companyRole, permissions: [.siteSupervisorAdd])
        #expect(!adder.form().canUse)
        let lister = await SupervisorHarness(.companyRole, permissions: [.siteSupervisorList, .siteSupervisorAdd])
        #expect(lister.form().canUse && !lister.form(.edit(supervisorID: "u-1")).canUse)
    }
}

@Suite("Site supervisors: which sites the form offers and sends")
struct SiteSupervisorSiteRuleTests {
    let sites = [
        EmployeeSiteOption(id: "s-1", name: "Tower A", isActive: 1),
        EmployeeSiteOption(id: "s-2", name: "Tower B", isActive: 2),
        EmployeeSiteOption(id: "s-3", name: "Tower C", isActive: 2),
    ]

    @Test("active sites always, inactive ones only when the supervisor has them")
    func offered() {
        #expect(SiteSupervisorRules.offeredSites(sites, assigned: []).map(\.id) == ["s-1"])
        #expect(SiteSupervisorRules.offeredSites(sites, assigned: ["s-2"]).map(\.id) == ["s-1", "s-2"])
    }

    @Test("a site of the supervisor's missing from the company's list is neither offered nor sent")
    func deletedSite() {
        let offered = SiteSupervisorRules.offeredSites(sites, assigned: ["s-1", "s-gone"])
        #expect(offered.map(\.id) == ["s-1"])
        #expect(SiteSupervisorRules.sentSiteIDs(offered, chosen: ["s-1", "s-gone"]) == ["s-1"])
    }

    @Test("an inactive site can only be unticked, and only when the supervisor has it")
    func toggle() {
        #expect(SiteSupervisorRules.canToggleSite(sites[0], isChosen: false, assigned: []))
        #expect(SiteSupervisorRules.canToggleSite(sites[0], isChosen: true, assigned: []))
        #expect(SiteSupervisorRules.canToggleSite(sites[1], isChosen: true, assigned: ["s-2"]))
        #expect(!SiteSupervisorRules.canToggleSite(sites[1], isChosen: false, assigned: ["s-2"]))
        #expect(!SiteSupervisorRules.canToggleSite(sites[2], isChosen: true, assigned: ["s-2"]))
    }

    @Test("the chosen offered sites are sent in the list's order, inactive ones included")
    func sent() {
        let offered = SiteSupervisorRules.offeredSites(sites, assigned: ["s-2"])
        #expect(SiteSupervisorRules.sentSiteIDs(offered, chosen: ["s-2", "s-1", "s-3"]) == ["s-1", "s-2"])
        #expect(SiteSupervisorRules.sentSiteIDs(offered, chosen: []).isEmpty)
    }
}
