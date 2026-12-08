import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Attendance grace forms")
struct AttendanceGraceFormTests {
    // MARK: Minutes

    @Test("a new site override asks for the site under its field, checks the minutes, then creates the rule")
    func newSiteOverride() async throws {
        let harness = await GraceHarness()
        harness.showSites([GraceSample.site("s-1", "Tower A", email: "a@site.com"), GraceSample.site("s-2", "Tower B")])
        let model = await harness.started()
        let request = try #require(model.request(for: .addSiteOverride))
        let form = model.minutesForm(for: request)

        #expect(form.asksTarget)
        #expect(form.title == .key(.graceAddSiteGraceTitle))
        #expect(form.targetFieldTitle == .format(.graceSelectTarget, [.key(.siteName)]))
        #expect(form.late == "15" && form.early == "15")
        await form.start()
        #expect(form.targetOptions.map(\.label) == ["Tower A\na@site.com", "Tower B"])

        #expect(form.targetError == nil)
        #expect(await form.save() == false)
        // The missing site is said under its field, which the sheet scrolls to.
        #expect(form.targetError == .key(.graceTargetRequired))
        #expect(form.check.firstInvalidField == .target)
        #expect(form.lateError == nil)
        #expect(harness.grace.calls.get().isEmpty)

        form.chooseTarget(id: "s-2")
        #expect(form.title == .key(.graceSiteOverrideNamed, ["Tower B"]))
        form.late = "2a5"
        form.early = "300"
        #expect(form.late == "25")
        #expect(form.targetError == nil)
        #expect(form.lateError == nil && form.earlyError == .key(.graceMinutesRange))
        #expect(await form.save() == false)
        #expect(form.check.firstInvalidField == .early)
        #expect(harness.grace.calls.get().isEmpty)

        form.early = "0"
        #expect(await form.save())

        #expect(harness.grace.calls.get() == [
            .create(GraceConfigDraft(scope: .site, lateCheckInTime: 25, earlyCheckOutTime: 0, workforce: .employees, targetID: "s-2")),
        ])
        #expect(harness.menu.successText == .key(.graceGraceCreated))
        #expect(harness.grace.baselineReads.get().count == 2)
    }

    @Test("an empty minutes field is an error once touched or once saving is tried")
    func emptyMinutes() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        let form = model.minutesForm(for: model.request(for: GraceSample.nightTeam))

        #expect(!form.asksTarget)
        #expect(form.title == .key(.graceGroupOverrideNamed, ["Night Team"]))
        form.late = ""
        #expect(form.lateError == .key(.graceMinutesRange))
        #expect(form.earlyError == nil)
        #expect(await form.save() == false)
        #expect(harness.grace.calls.get().isEmpty)

        form.late = "240"
        #expect(await form.save())
        #expect(harness.grace.calls.get() == [.update(id: "g-9", late: 240, early: 8)])
        #expect(harness.menu.successText == .key(.graceGraceUpdated))
    }

    @Test("the company default is created without a target, for the shown workforce")
    func companyDefault() async throws {
        let harness = await GraceHarness()
        let model = await harness.started()
        await model.selectWorkforce(.siteSupervisors)
        let form = model.minutesForm(for: try #require(model.request(for: .setDefault)))

        #expect(form.title == .key(.graceCompanyPolicyTitle))
        #expect(!form.asksTarget)
        form.late = "5"
        #expect(await form.save())

        #expect(harness.grace.calls.get() == [
            .create(GraceConfigDraft(scope: .company, lateCheckInTime: 5, earlyCheckOutTime: 15, workforce: .siteSupervisors)),
        ])
    }

    @Test("a new person override offers the workforce's people; a refusal keeps the form open")
    func personOverrideRefused() async throws {
        let harness = await GraceHarness()
        harness.showEmployees([GraceSample.employee("u-1", "Huda", number: "7", email: "huda@example.com")])
        let model = await harness.started()
        let form = model.minutesForm(for: try #require(model.request(for: .addPersonOverride)))

        #expect(form.title == .key(.graceAddGuardGraceTitle))
        #expect(form.targetFieldTitle == .format(.graceSelectTarget, [.key(.employee)]))
        await form.start()
        #expect(form.targetOptions == [GraceOption(id: "u-1", name: "Huda", subtitle: "#7 · huda@example.com")])
        form.chooseTarget(id: "u-1")
        harness.grace.callOutcome.set(.failure(MenuSample.refusal(409, "A rule already exists.")))

        #expect(await form.save() == false)
        #expect(harness.menu.errorText != nil)
        #expect(!form.isSaving)
        #expect(harness.grace.baselineReads.get().count == 1)
    }

    @Test("a picker reads page after page until a short one")
    func pickerPages() async throws {
        let harness = await GraceHarness()
        let full = (1...10).map { GraceSample.site("s-\($0)", "Site \($0)") }
        harness.sites.pages.set([
            1: .success(SitePage(sites: full)),
            2: .success(SitePage(sites: [GraceSample.site("s-10", "Site 10"), GraceSample.site("s-11", "Site 11")])),
        ])
        let model = await harness.started()
        let form = model.minutesForm(for: try #require(model.request(for: .addSiteOverride)))

        await form.start()

        #expect(harness.sites.queries.get().count == 2)
        #expect(form.targetOptions.count == 11)
        #expect(form.targetsPhase == .loaded)
    }

    // MARK: Groups

    @Test("a group needs a name that is not only spaces; both texts are sent trimmed")
    func createGroup() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        let form = model.groupForm(for: nil)

        #expect(form.title == .graceCreateGroupTitle)
        #expect(form.nameError == nil)
        form.name = "   "
        #expect(form.nameError == .key(.graceNameRequired))
        #expect(await form.save() == false)
        #expect(form.check.firstInvalidField == .name)
        #expect(harness.grace.calls.get().isEmpty)

        form.name = "  Night Team "
        form.details = " Gate shift  "
        #expect(form.nameError == nil)
        #expect(await form.save())

        #expect(harness.grace.calls.get() == [.createGroup(name: "Night Team", description: "Gate shift", workforce: .employees)])
        #expect(harness.menu.successText == .key(.graceGroupCreated))
    }

    @Test("editing a group starts from it and changes it in place")
    func editGroup() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        await model.selectWorkforce(.siteSupervisors)
        let form = model.groupForm(for: GraceSample.nightTeam)

        #expect(form.title == .graceEditGroupTitleSiteSupervisor)
        #expect(form.name == "Night Team" && form.details == " Gate shift ")
        #expect(await form.save())

        #expect(harness.grace.calls.get() == [.updateGroup(id: "gr-1", name: "Night Team", description: "Gate shift")])
        #expect(harness.menu.successText == .key(.graceGroupUpdated))
    }

    @Test("a group name of spaces cannot be saved even untouched")
    func untouchedBlankName() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        let form = model.groupForm(for: GraceGroup(id: "gr-3", name: " "))

        #expect(form.nameError == nil)
        #expect(await form.save() == false)
        #expect(form.nameError == .key(.graceNameRequired))
        #expect(harness.grace.calls.get().isEmpty)
    }

    @Test("a group name may have 100 characters and a description 500, counted after trimming")
    func groupLengths() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        let form = model.groupForm(for: nil)
        #expect(GraceGroupFormModel.nameMaxLength == 100)
        #expect(GraceGroupFormModel.descriptionMaxLength == 500)

        form.name = String(repeating: "n", count: 101)
        form.details = String(repeating: "d", count: 501)
        #expect(form.nameError == .key(.maximumMaxlengthCharactersOnlyAllowed, ["100"]))
        #expect(form.detailsError == .key(.maximumMaxlengthCharactersOnlyAllowed, ["500"]))
        #expect(await form.save() == false)
        #expect(harness.grace.calls.get().isEmpty)

        form.name = "  " + String(repeating: "n", count: 100) + "  "
        #expect(form.nameError == nil)
        #expect(await form.save() == false)
        #expect(harness.grace.calls.get().isEmpty)

        form.details = " " + String(repeating: "d", count: 500) + "\n"
        #expect(form.detailsError == nil)
        #expect(await form.save())
        #expect(harness.grace.calls.get() == [.createGroup(
            name: String(repeating: "n", count: 100),
            description: String(repeating: "d", count: 500),
            workforce: .employees
        )])
    }

    @Test("the length is counted in UTF-16 units, as the server counts")
    func groupLengthUnits() {
        // Each face is two UTF-16 units.
        #expect(GraceGroupFormModel.lengthError(String(repeating: "😀", count: 50), limit: 100) == nil)
        #expect(GraceGroupFormModel.lengthError(String(repeating: "😀", count: 51), limit: 100)
            == .key(.maximumMaxlengthCharactersOnlyAllowed, ["100"]))
    }

    @Test("an empty description is fine, and a long description stops the save of an existing group")
    func groupDescriptionOnEdit() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        let form = model.groupForm(for: GraceSample.nightTeam)
        form.details = String(repeating: "d", count: 501)

        #expect(await form.save() == false)
        #expect(harness.grace.calls.get().isEmpty)

        form.details = "   "
        #expect(form.detailsError == nil)
        #expect(await form.save())
        #expect(harness.grace.calls.get() == [.updateGroup(id: "gr-1", name: "Night Team", description: "")])
    }

    // MARK: Members

    private func membersHarness() async -> GraceHarness {
        let harness = await GraceHarness()
        harness.grace.detail.set(.success(GraceGroupDetail(
            group: GraceSample.nightTeam,
            members: [GraceGroupMember(id: "u-1", name: "Huda", email: "huda@example.com", number: "7"), GraceGroupMember(id: "u-9")]
        )))
        harness.grace.assignmentList.set(.success([
            GraceGroupAssignment(personID: "u-1", groupID: "gr-1", groupName: "Night Team"),
            GraceGroupAssignment(personID: "u-2", groupID: "gr-2", groupName: "Day Team"),
        ]))
        harness.showEmployees([
            GraceSample.employee("u-2", "Zaid"),
            GraceSample.employee("u-3", "adam", email: "adam@example.com"),
            GraceSample.employee("u-1", "Huda", number: "7", email: "huda@example.com"),
        ])
        return harness
    }

    @Test("members start ticked; people in another group come last and cannot be ticked")
    func members() async {
        let harness = await membersHarness()
        let model = await harness.started()
        let form = model.membersForm(for: GraceSample.nightTeam)

        await form.start()

        #expect(form.title == .key(.graceManageMembers, ["Night Team"]))
        #expect(form.note == .graceOneGroupNote && form.searchPrompt == .graceSearchMembers)
        #expect(form.selectedIDs == ["u-1", "u-9"])
        #expect(form.selectedCountText == .key(.graceSelectedCount, ["2"]))
        #expect(form.rows == [
            GraceMemberRow(id: "u-3", name: "adam", subtitle: .verbatim("adam@example.com"), isSelected: false, isBlocked: false),
            GraceMemberRow(id: "u-1", name: "Huda", subtitle: .verbatim("#7 · huda@example.com"), isSelected: true, isBlocked: false),
            GraceMemberRow(id: "u-2", name: "Zaid", subtitle: .key(.graceAssignedTo, ["Day Team"]), isSelected: false, isBlocked: true),
        ])

        form.toggle("u-2")
        form.toggle("u-3")
        form.toggle("u-1")
        #expect(form.selectedIDs == ["u-3", "u-9"])

        #expect(await form.save())
        #expect(harness.grace.calls.get() == [.members(groupID: "gr-1", personIDs: ["u-3", "u-9"])])
        #expect(harness.menu.successText == .key(.graceMembersSaved, ["2"]))
    }

    @Test("a search reads the people again and narrows the list")
    func memberSearch() async throws {
        let harness = await membersHarness()
        let model = await harness.started()
        let form = model.membersForm(for: GraceSample.nightTeam)
        await form.start()

        form.searchText = " AD "
        await form.applySearch()

        #expect(try #require(harness.employees.queries.get().last).search == "AD")
        #expect(form.rows.map(\.id) == ["u-3"])
    }

    @Test("when the group cannot be read the error is shown and the form closes")
    func membersUnreadable() async {
        let harness = await membersHarness()
        harness.grace.detail.set(.failure(.noConnection))
        let model = await harness.started()
        let form = model.membersForm(for: GraceSample.nightTeam)

        await form.start()

        #expect(form.shouldClose)
        #expect(harness.menu.errorText != nil)
        #expect(!form.canSave)
        #expect(harness.employees.queries.get().isEmpty)
    }

    @Test("site supervisor groups use their own words")
    func supervisorMembers() async {
        let harness = await GraceHarness()
        let model = await harness.started()
        await model.selectWorkforce(.siteSupervisors)
        let form = model.membersForm(for: GraceSample.dayTeam)

        #expect(form.note == .graceOneGroupNoteSiteSupervisor)
        #expect(form.searchPrompt == .graceSearchMembersSiteSupervisor)
    }
}
