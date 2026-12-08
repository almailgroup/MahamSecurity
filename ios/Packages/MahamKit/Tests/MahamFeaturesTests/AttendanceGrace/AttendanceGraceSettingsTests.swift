import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Attendance grace settings")
struct AttendanceGraceSettingsTests {
    // MARK: Who may do what

    @Test("the company may read and change; a role needs the view key to read and both keys to change")
    func access() async {
        let owner = await GraceHarness().model()
        #expect(owner.canView && owner.canUpdate)

        let reader = await GraceHarness.reader().model()
        #expect(reader.canView && !reader.canUpdate)

        let editor = await GraceHarness(.companyRole, permissions: [.graceSettingView, .graceSettingUpdate]).model()
        #expect(editor.canView && editor.canUpdate)

        let updateOnly = await GraceHarness(.companyRole, permissions: [.graceSettingUpdate]).model()
        #expect(!updateOnly.canView && !updateOnly.canUpdate)

        let employee = await GraceHarness(.guard, permissions: [.graceSettingView, .graceSettingUpdate]).model()
        #expect(!employee.canView && !employee.canUpdate)
    }

    @Test("without the view key nothing is read")
    func noAccessReadsNothing() async {
        let harness = await GraceHarness(.companyRole)
        let model = harness.model()

        await model.start()
        model.select(.sites)
        await model.loadVisibleSection()

        #expect(harness.grace.baselineReads.get().isEmpty)
        #expect(harness.sites.queries.get().isEmpty)
        #expect(model.section == .company)
    }

    @Test("a reader sees every button, disabled, and nothing they try is sent")
    func readerSeesDisabledActions() async throws {
        let harness = await GraceHarness.reader()
        harness.grace.rules.set([GraceSample.siteRule])
        let model = await harness.started()

        #expect(!model.canUpdate)
        #expect(model.mainAction == .setDefault)
        #expect(model.card(for: SiteGraceRow(id: "s-1", name: "Tower A")).actions == [.override])
        #expect(model.card(for: SiteGraceRow(id: "s-2", name: "Tower B", grace: GraceSample.siteRule)).actions == [.edit, .remove])
        #expect(model.card(for: GraceSample.nightTeam).actions == [.members, .editGroupGrace, .resetGroupGrace, .editGroup, .deleteGroup])
        model.select(.groups)
        #expect(model.mainAction == .createGroup)
        model.select(.company)

        let minutes = model.minutesForm(for: model.request(for: SiteGraceRow(id: "s-2", name: "Tower B", grace: GraceSample.siteRule)))
        #expect(!minutes.canSave)
        #expect(await minutes.save() == false)
        let group = model.groupForm(for: GraceSample.nightTeam)
        #expect(!group.canSave)
        #expect(await group.save() == false)
        let members = model.membersForm(for: GraceSample.nightTeam)
        #expect(!members.canSave)
        #expect(await members.save() == false)
        await model.removeGrace(configID: "g-2")
        await model.deleteGroup(GraceSample.nightTeam)
        #expect(harness.grace.calls.get().isEmpty)
        #expect(harness.grace.baselineReads.get().count == 1)
    }

    // MARK: Company default

    @Test("without a saved company rule the default shows 15 minutes each and offers to set one")
    func fallbackDefault() async {
        let harness = await GraceHarness()
        harness.grace.baselines.set([.employees: .success(CompanyGraceBaseline(sourceType: "DEFAULT"))])

        let model = await harness.started()

        #expect(harness.grace.baselineReads.get() == [.employees])
        #expect(model.companyPhase == .loaded)
        #expect(model.companyUsesFallback)
        #expect(model.companySummary == GraceCompanySummary(
            title: .graceCompanyTitle,
            description: .graceCompanyFallbackDescription,
            showsFallbackNote: true,
            lateMinutes: 15,
            earlyMinutes: 15
        ))
        #expect(model.mainAction == .setDefault)
        let request = model.request(for: .setDefault)
        #expect(request?.scope == .company && request?.configID == nil)
        #expect(request?.lateMinutes == 15 && request?.earlyMinutes == 15)
    }

    @Test("a saved company rule is shown and edited in place")
    func savedDefault() async {
        let harness = await GraceHarness()
        harness.grace.baselines.set([.employees: .success(GraceSample.savedBaseline)])

        let model = await harness.started()

        #expect(!model.companyUsesFallback)
        #expect(model.companySummary.description == .graceCompanyDescription)
        #expect(model.companySummary.lateMinutes == 10 && model.companySummary.earlyMinutes == 6)
        #expect(model.mainAction == .editDefault)
        #expect(model.request(for: .editDefault)?.configID == "g-0")
    }

    @Test("a failed read of the company default shows the error, and no button")
    func baselineFailure() async {
        let harness = await GraceHarness()
        harness.grace.baselines.set([.employees: .failure(.noConnection)])

        let model = await harness.started()

        guard case .failed = model.companyPhase else {
            Issue.record("Expected the failure to show, got \(model.companyPhase)")
            return
        }
        #expect(model.mainAction == nil)
    }

    // MARK: Workforce

    @Test("the other workforce reads its own default and starts every list and the preview over")
    func switchWorkforce() async {
        let harness = await GraceHarness()
        harness.showSites([GraceSample.site("s-1", "Tower A")])
        harness.grace.baselines.set([.siteSupervisors: .success(GraceSample.savedBaseline)])
        let model = await harness.started()
        model.select(.sites)
        await model.loadVisibleSection()
        model.siteSearchText = "tow"
        let loadedSites = model.sites

        await model.selectWorkforce(.siteSupervisors)

        #expect(harness.grace.baselineReads.get() == [.employees, .siteSupervisors])
        #expect(model.workforce == .siteSupervisors)
        #expect(model.sites !== loadedSites && model.sites.phase == .idle)
        #expect(model.siteSearchText.isEmpty)
        #expect(model.section == .sites)
        #expect(model.companySummary.title == .graceCompanyTitleSiteSupervisor)
        #expect(model.personHeader.searchPrompt == .graceSearchGuardsSiteSupervisor)
        #expect(model.banner == .graceBannerSiteSupervisor)
        #expect(GraceSection.people.title(for: model.workforce) == .siteSupervisors)
        #expect(GraceMainAction.addPersonOverride.title(for: model.workforce) == .graceAddGuardOverrideSiteSupervisor)

        await model.loadVisibleSection()
        #expect(harness.grace.siteRuleReads.get() == [["s-1"], ["s-1"]])
    }

    // MARK: Lists

    @Test("sites show their own rule or the company minutes, and only a page with sites asks for rules")
    func siteRows() async throws {
        let harness = await GraceHarness()
        harness.grace.baselines.set([.employees: .success(GraceSample.savedBaseline)])
        harness.grace.rules.set([GraceSample.siteRule])
        harness.showSites([GraceSample.site("s-1", "Tower A", email: "  "), GraceSample.site("s-2", "Tower B", email: "b@site.com")])
        let model = await harness.started()

        model.select(.sites)
        await model.loadVisibleSection()

        #expect(harness.grace.siteRuleReads.get() == [["s-1", "s-2"]])
        let rows = model.sites.items
        #expect(rows.map(\.id) == ["s-1", "s-2"])
        #expect(rows[0].grace == nil && rows[1].grace == GraceSample.siteRule)

        let inherited = model.card(for: rows[0])
        #expect(inherited.details.isEmpty)
        #expect(inherited.badge == GraceBadge(text: .key(.graceCompanyDefault), isHighlighted: false))
        #expect(inherited.lines == [
            .joined([.key(.graceLateGrace), .verbatim(": 10 "), .key(.graceMinutesUnit)]),
            .joined([.key(.graceEarlyCheckout), .verbatim(": 6 "), .key(.graceMinutesUnit)]),
        ])
        #expect(inherited.actions == [.override])

        let own = model.card(for: rows[1])
        #expect(own.details == ["b@site.com"])
        #expect(own.badge == GraceBadge(text: .key(.graceOverride), isHighlighted: true))
        #expect(own.lines[0] == .joined([.key(.graceLateGrace), .verbatim(": 5 "), .key(.graceMinutesUnit)]))
        #expect(own.actions == [.edit, .remove])
        #expect(GraceCardAction.remove.isDestructive && !GraceCardAction.edit.isDestructive)

        let edit = model.request(for: rows[1])
        #expect(edit.configID == "g-2" && edit.target == GraceOption(id: "s-2", name: "Tower B"))
        #expect(edit.lateMinutes == 5 && edit.earlyMinutes == 0)

        harness.showSites([])
        model.siteSearchText = "none"
        await model.searchSites()
        #expect(try #require(harness.sites.queries.get().last).search == "none")
        #expect(harness.grace.siteRuleReads.get().count == 1)
        #expect(model.sites.isEmpty)
    }

    @Test("employees show their badge and email, and inherit when they have no rule")
    func employeeRows() async {
        let harness = await GraceHarness()
        harness.grace.rules.set([GraceSample.personRule])
        harness.showEmployees([
            GraceSample.employee("u-1", "Huda", number: "7", email: "huda@example.com"),
            GraceSample.employee("u-2", "Omar"),
        ])
        let model = await harness.started()

        model.select(.people)
        await model.loadVisibleSection()

        #expect(harness.grace.personRuleReads.get() == [["u-1", "u-2"]])
        let rows = model.people.items
        let own = model.card(for: rows[0])
        #expect(own.details == ["#7", "huda@example.com"])
        #expect(own.badge == GraceBadge(text: .key(.graceGuardOverride), isHighlighted: true))
        #expect(own.lines[1] == .joined([.key(.graceEarlyCheckout), .verbatim(": 20 "), .key(.graceMinutesUnit)]))
        #expect(own.actions == [.edit, .remove])

        let inherited = model.card(for: rows[1])
        #expect(inherited.details.isEmpty)
        #expect(inherited.badge == GraceBadge(text: .key(.graceInherited), isHighlighted: false))
        #expect(inherited.lines == [
            .joined([.key(.graceLateGrace), .verbatim(": "), .key(.graceInherited)]),
            .joined([.key(.graceEarlyCheckout), .verbatim(": "), .key(.graceInherited)]),
        ])
        #expect(inherited.actions == [.override])
    }

    @Test("site supervisors are read as the pickers read them: active ones, without the list key")
    func supervisorRows() async throws {
        let harness = await GraceHarness()
        harness.supervisors.pages.set([1: .success(SiteSupervisorPage(supervisors: [GraceSample.supervisor("u-5", "Mona")], total: 1))])
        let model = await harness.started()
        await model.selectWorkforce(.siteSupervisors)

        model.select(.people)
        await model.loadVisibleSection()

        let query = try #require(harness.supervisors.queries.get().first)
        #expect(query.activeStatus == 1 && query.skipsPermissionCheck)
        #expect(model.people.items.map(\.name) == ["Mona"])
        #expect(model.card(for: model.people.items[0]).details == ["#SUP-u-5", "u-5@example.com"])
        #expect(model.card(for: model.people.items[0]).badge.text == .key(.graceInherited))
    }

    @Test("a group card shows its own minutes or that it inherits, and every group action for those who may change it")
    func groupCards() async {
        let harness = await GraceHarness()
        harness.showGroups([GraceSample.nightTeam, GraceSample.dayTeam])
        let model = await harness.started()

        model.select(.groups)
        await model.loadVisibleSection()

        #expect(harness.grace.groupQueries.get() == [.init(page: 1, search: nil, workforce: .employees)])
        let own = model.card(for: model.groups.items[0])
        #expect(own.description == "Gate shift")
        #expect(own.members == .joined([.key(.graceMembers), .verbatim(": 2")]))
        #expect(own.badge == GraceBadge(text: .key(.graceLateEarly, ["12", "8"]), isHighlighted: true))
        #expect(own.inheritsNote == nil)
        #expect(own.actions == [.members, .editGroupGrace, .resetGroupGrace, .editGroup, .deleteGroup])

        let inherited = model.card(for: model.groups.items[1])
        #expect(inherited.description == nil)
        #expect(inherited.badge == nil && inherited.inheritsNote == .graceInheritsParent)
        #expect(inherited.actions == [.members, .setGroupGrace, .editGroup, .deleteGroup])

        let request = model.request(for: GraceSample.nightTeam)
        #expect(request.scope == .group && request.configID == "g-9" && request.lateMinutes == 12)
    }

    @Test("an empty group list invites to create one with the bottom button only, and says no match while searching")
    func groupSearch() async throws {
        let harness = await GraceHarness()
        let model = await harness.started()
        model.select(.groups)
        await model.loadVisibleSection()

        #expect(model.groupEmptyState == GraceEmptyState(title: .graceNoGroupsTitle, message: .graceNoGroupsText))
        #expect(model.mainAction == .createGroup)

        model.groupSearchText = "  night "
        await model.searchGroups()

        #expect(try #require(harness.grace.groupQueries.get().last).search == "night")
        #expect(model.appliedGroupSearch == "night")
        #expect(model.groupEmptyState == GraceEmptyState(title: .graceNoGroupsMatch))
    }

    @Test("pull to refresh reads the default again and only the visible list")
    func refreshVisible() async {
        let harness = await GraceHarness()
        harness.showSites([GraceSample.site("s-1", "Tower A")])
        let model = await harness.started()
        model.select(.sites)
        await model.loadVisibleSection()
        model.select(.groups)
        await model.loadVisibleSection()

        await model.refreshVisibleSection()

        #expect(harness.grace.baselineReads.get().count == 2)
        #expect(harness.grace.groupQueries.get().count == 2)
        #expect(harness.sites.queries.get().count == 1)
        #expect(model.companyPhase == .loaded)
    }

    // MARK: Deleting

    @Test("removing a rule asks first, then reads the default and the loaded lists again")
    func removeRule() async {
        let harness = await GraceHarness()
        harness.grace.rules.set([GraceSample.siteRule])
        harness.showSites([GraceSample.site("s-2", "Tower B")])
        let model = await harness.started()
        model.select(.sites)
        await model.loadVisibleSection()

        let question = model.removalQuestion(name: "Tower B")
        #expect(question == GraceQuestion(
            title: .key(.graceRemoveOverrideTitle),
            message: .key(.graceRemoveOverrideBody, ["Tower B"]),
            confirmTitle: .graceYesRemove
        ))

        await model.removeGrace(configID: "g-2")

        #expect(harness.grace.calls.get() == [.delete("g-2")])
        #expect(harness.grace.baselineReads.get().count == 2)
        #expect(harness.sites.queries.get().count == 2)
        #expect(harness.grace.groupQueries.get().isEmpty)
        #expect(harness.menu.successText == .key(.graceOverrideRemoved))
        #expect(!model.isWorking)
    }

    @Test("deleting a group asks with its name; a refusal is shown and nothing is read again")
    func deleteGroup() async {
        let harness = await GraceHarness()
        harness.showGroups([GraceSample.nightTeam])
        let model = await harness.started()
        model.select(.groups)
        await model.loadVisibleSection()

        let question = model.deletionQuestion(for: GraceSample.nightTeam)
        #expect(question.title == .key(.graceDeleteGroupTitle, ["Night Team"]))
        #expect(question.confirmTitle == .graceYesDeleteGroup)

        harness.grace.callOutcome.set(.failure(MenuSample.refusal(404, "Group not found")))
        await model.deleteGroup(GraceSample.nightTeam)
        #expect(harness.menu.errorText != nil)
        #expect(harness.grace.groupQueries.get().count == 1)
        #expect(!model.isWorking)

        harness.grace.callOutcome.set(.success(()))
        await model.deleteGroup(GraceSample.nightTeam)
        #expect(harness.grace.calls.get() == [.deleteGroup("gr-1"), .deleteGroup("gr-1")])
        #expect(harness.grace.groupQueries.get().count == 2)
        #expect(harness.menu.successText == .key(.graceGroupDeleted))
    }

    // MARK: Preview

    @Test("the preview asks for a person, then shows the rule they get and why")
    func preview() async {
        let harness = await GraceHarness()
        harness.showEmployees([GraceSample.employee("u-1", "Huda", number: "7")])
        harness.grace.previewOutcome.set(.success(GracePreview(
            lateCheckInTime: 12,
            earlyCheckOutTime: 8,
            sourceType: "GROUP",
            inherited: true,
            sourceName: "Group: Night Team",
            siteName: "Tower A",
            groupName: "Night Team",
            siteSource: "SCHEDULE"
        )))
        let model = await harness.started()
        model.select(.preview)
        await model.loadVisibleSection()

        #expect(model.previewOptions == [GraceOption(id: "u-1", name: "Huda", subtitle: "#7")])
        #expect(model.previewHint == .graceSelectGuardFirst)
        #expect(!model.canCalculatePreview)

        model.choosePreviewPerson(id: "u-1")
        #expect(model.previewHint == nil && model.canCalculatePreview)
        await model.calculatePreview()

        #expect(harness.grace.previewReads.get() == ["u-1"])
        #expect(model.previewCard == GracePreviewCard(
            badge: GraceBadge(text: .key(.graceInherited), isHighlighted: false),
            lines: [
                GracePreviewLine(label: .graceLateGrace, value: .joined([.verbatim("12 "), .key(.graceMinutesUnit)])),
                GracePreviewLine(label: .graceEarlyCheckout, value: .joined([.verbatim("8 "), .key(.graceMinutesUnit)])),
                GracePreviewLine(label: .graceSource, value: .verbatim("Group: Night Team")),
            ],
            explanation: [
                .format(.graceExplainGroup, [.verbatim("Night Team"), .verbatim("Tower A")]),
                .format(.graceSiteFromSchedule, [.verbatim("Tower A")]),
                .format(.graceGroupUsed, [.verbatim("Night Team")]),
            ]
        ))
    }

    @Test("a person's own rule, with no site and no group, is explained in the workforce's words")
    func ownRuleExplanation() {
        let preview = GracePreview(lateCheckInTime: 1, earlyCheckOutTime: 2, sourceType: "GUARD", inherited: false, siteName: " ", siteSource: "NONE")

        #expect(AttendanceGraceSettingsModel.explanation(of: preview, siteSupervisors: true) == [
            .key(.graceExplainGuardSiteSupervisor), .key(.graceSiteFromNone), .key(.graceNoGroupSiteSupervisor),
        ])
        let legacy = GracePreview(lateCheckInTime: 1, earlyCheckOutTime: 2, sourceType: "LEGACY_SETTING", inherited: true, siteSource: "PROFILE")
        #expect(AttendanceGraceSettingsModel.explanation(of: legacy, siteSupervisors: false) == [
            .key(.graceExplainLegacy), .format(.graceSiteFromProfile, [.key(.unknownSite)]), .key(.graceNoGroup),
        ])
    }

    @Test("switching the workforce drops the chosen person and the answer")
    func previewResets() async {
        let harness = await GraceHarness()
        harness.showEmployees([GraceSample.employee("u-1", "Huda")])
        harness.grace.previewOutcome.set(.success(GracePreview(lateCheckInTime: 1, earlyCheckOutTime: 2, sourceType: "COMPANY", inherited: true)))
        let model = await harness.started()
        model.select(.preview)
        await model.loadVisibleSection()
        model.choosePreviewPerson(id: "u-1")
        await model.calculatePreview()
        #expect(model.previewCard?.explanation.first == .key(.graceExplainCompany))
        #expect(model.previewCard?.lines.last?.value == .verbatim("COMPANY"))

        await model.selectWorkforce(.siteSupervisors)

        #expect(model.previewPerson == nil && model.preview == nil && model.previewOptions.isEmpty)
        #expect(model.previewOptionsPhase == .idle)
        #expect(model.previewHint == .graceSelectGuardFirstSiteSupervisor)
    }
}
