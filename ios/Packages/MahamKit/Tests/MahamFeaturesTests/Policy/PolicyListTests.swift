import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Policies: My Policy")
@MainActor
struct MyPolicyTests {
    @Test("the list asks for the user's own policies, and a search is trimmed but keeps its case")
    func listAndSearch() async {
        let harness = await PolicyHarness(.guard)
        harness.policies.listPages.update { $0[1] = PolicySample.page([PolicySample.policy()]) }
        let model = harness.myPolicies()

        await model.list.loadIfNeeded()
        #expect(model.list.items.map(\.id) == ["p-1"])
        #expect(harness.policies.listRequests.get().last?.query == PolicyListQuery(scope: .assigned))

        await model.search("  Uniform ")
        #expect(harness.policies.listRequests.get().last?.query == PolicyListQuery(scope: .assigned, search: "Uniform"))
        let count = harness.policies.listRequests.get().count

        // The same query again is not loaded twice.
        await model.search("Uniform")
        #expect(harness.policies.listRequests.get().count == count)
    }

    @Test("a card shows the app's language, falling back to English")
    func card() async {
        let harness = await PolicyHarness(.siteSupervisor)
        let template = PolicyTemplate(id: "t-1", title: LocalizedText(["en": "Dress code", "ar": "اللباس"]))
        let entry = PolicyEntry(id: "p-1", policy: PolicySample.policy(template: template))
        let model = harness.myPolicies()

        let arabic = model.card(for: entry, language: .arabic)
        #expect(arabic.title == "قواعد الزي")
        #expect(arabic.templateTitle == "اللباس")
        #expect(arabic.isActive)
        #expect(arabic.audience == .employee)
        #expect(arabic.createdText == "14 Nov 2023, 09:30 AM")
        #expect(arabic.text?.plainText == "ارتدِ الزي الكامل في جميع الأوقات.")

        let hindi = model.card(for: entry, language: .hindi)
        // Hindi has no description: the English one is shown.
        #expect(hindi.text?.plainText == "Wear the full uniform at all times.")
        #expect(model.card(for: PolicyEntry(id: "x", policy: Policy(id: "x")), language: .english).createdText == "-")
    }

    @Test("the details sheet has every language, and the files with complete addresses")
    func details() async throws {
        let harness = await PolicyHarness(.guard)
        let configuration = try AppConfiguration(infoDictionary: AppConfigurationSample.info)
        let model = MyPolicyModel(
            session: harness.session,
            policies: harness.policies,
            configuration: configuration,
            timekeeper: harness.time.running
        )
        let entry = PolicyEntry(id: "p-1", policy: PolicySample.policy(status: 2, targetType: 9))

        let details = model.details(for: entry, language: .english)

        #expect(PolicyDetails.languages == [.english, .hindi, .arabic, .urdu])
        #expect(details.content(in: .urdu).title == "یونیفارم")
        #expect(details.content(in: .hindi).text?.plainText == "Wear the full uniform at all times.")
        #expect(details.audience == nil)
        #expect(!details.isActive)
        #expect(details.attachments.map(\.name) == ["rules.pdf", "map.png"])
        #expect(details.attachments[0].url == configuration.mediaURL(forPath: "policy/rules.pdf"))
        #expect(details.attachments[1].url?.absoluteString == "https://cdn.example.com/files/map.png?v=2")
    }
}

@Suite("Policies: the company's list")
@MainActor
struct CompanyPolicyTests {
    @Test("the owner may do everything; a staff role as its permissions say")
    func permissions() async {
        let owner = await PolicyHarness(.company).companyPolicies()
        #expect(owner.canView && owner.canAdd && owner.canEdit && owner.canDelete && owner.canChangeStatus)

        let reader = await PolicyHarness(.companyRole, permissions: [.policyListAlt]).companyPolicies()
        #expect(reader.canView)
        #expect(!reader.canAdd && !reader.canEdit && !reader.canDelete && !reader.canChangeStatus)

        let editor = await PolicyHarness(
            .companyRole,
            permissions: [.policyList, .addPolicy, .editPolicy, .deletePolicy, .policyStatusAlt]
        ).companyPolicies()
        #expect(editor.canAdd && editor.canEdit && editor.canDelete && editor.canChangeStatus)

        // Without a list permission nothing else counts.
        let blocked = await PolicyHarness(.companyRole, permissions: [.addPolicy, .policyStatus])
        let model = blocked.companyPolicies()
        #expect(!model.canView && !model.canAdd && !model.canChangeStatus)
        await model.start()
        #expect(blocked.policies.listRequests.get().isEmpty)

        #expect(!(await PolicyHarness(.guard).companyPolicies().canView))
    }

    @Test("the status change takes policy_status or status_policy, either alone")
    func statusKeys() async {
        for key in [PermissionKey.policyStatus, .policyStatusAlt] {
            let model = await PolicyHarness(.companyRole, permissions: [.policyList, key]).companyPolicies()
            #expect(model.canChangeStatus)
            #expect(!model.canAdd && !model.canEdit && !model.canDelete)
        }
        let without = await PolicyHarness(.companyRole, permissions: [.policyList, .editPolicy]).companyPolicies()
        #expect(!without.canChangeStatus)
    }

    @Test("filters and the search reach the request")
    func filters() async {
        let harness = await PolicyHarness(.company)
        let model = harness.companyPolicies()
        await model.start()
        #expect(harness.policies.listRequests.get().last?.query == PolicyListQuery(scope: .created))

        await model.search(" Uniform ")
        await model.apply(PolicyFilters(audience: .siteSupervisor, status: Policy.inactiveStatus))
        #expect(model.isFilterApplied)
        #expect(harness.policies.listRequests.get().last?.query == PolicyListQuery(
            scope: .created, search: "uniform", audience: .siteSupervisor, status: 2
        ))

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.policies.listRequests.get().last?.query == PolicyListQuery(scope: .created, search: "uniform"))
        #expect(PolicyFilters.statuses.map(PolicyFilters.title(ofStatus:)) == [.active, .inActive])
    }

    @Test("switching a policy changes its row and says so")
    func toggle() async {
        let harness = await PolicyHarness(.company)
        harness.policies.listPages.update { $0[1] = PolicySample.page([PolicySample.policy(status: 1)]) }
        let model = harness.companyPolicies()
        await model.start()

        await model.toggleStatus(of: model.list.items[0])
        #expect(harness.policies.actions.get() == [.toggle("p-1")])
        #expect(model.list.items[0].policy.status == Policy.inactiveStatus)
        #expect(harness.menu.successText == .key(.statusChanged))

        await model.toggleStatus(of: model.list.items[0])
        #expect(model.list.items[0].policy.status == Policy.activeStatus)
        #expect(model.busyPolicyID == nil)
    }

    @Test("deleting removes the row; a refusal keeps it and shows the server's message")
    func delete() async {
        let harness = await PolicyHarness(.company)
        harness.policies.listPages.update {
            $0[1] = PolicySample.page([PolicySample.policy("p-1"), PolicySample.policy("p-2")])
        }
        let model = harness.companyPolicies()
        await model.start()

        harness.policies.actionOutcome.update { $0 = .failure(MenuSample.refusal(404, "Policy not found")) }
        await model.delete(model.list.items[0])
        #expect(model.list.items.map(\.id) == ["p-1", "p-2"])
        #expect(harness.menu.errorText == .verbatim("Policy not found"))

        harness.policies.actionOutcome.update { $0 = .success(()) }
        await model.delete(model.list.items[0])
        #expect(model.list.items.map(\.id) == ["p-2"])
        #expect(harness.menu.successText == .key(.deletedSuccessfully))
    }

    @Test("actions the role lacks do nothing")
    func deniedActions() async {
        let harness = await PolicyHarness(.companyRole, permissions: [.policyList])
        harness.policies.listPages.update { $0[1] = PolicySample.page([PolicySample.policy()]) }
        let model = harness.companyPolicies()
        await model.start()

        await model.toggleStatus(of: model.list.items[0])
        await model.delete(model.list.items[0])
        model.add()
        model.edit(model.list.items[0])

        #expect(harness.policies.actions.get().isEmpty)
        #expect(harness.pushed.isEmpty)
    }

    @Test("add and edit open the form; a saved form makes the list load again")
    func formAndReturn() async {
        let harness = await PolicyHarness(.company)
        let policy = PolicySample.policy()
        harness.policies.listPages.update { $0[1] = PolicySample.page([policy]) }
        let model = harness.companyPolicies()
        await model.start()

        model.add()
        model.edit(model.list.items[0])
        #expect(harness.pushed == [.policyForm(nil), .policyForm(policy)])

        let before = harness.policies.listRequests.get().count
        await model.reappeared()
        #expect(harness.policies.listRequests.get().count == before)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.policies.listRequests.get().count == before + 1)
    }

    @Test("the routes are titled as the Flutter screens")
    func titles() {
        #expect(Route.managePolicies.title == .createPolicy)
        #expect(Route.policyForm(nil).title == .addPolicy)
        #expect(Route.policyForm(PolicySample.policy()).title == .editPolicy)
        #expect(Route.myPolicy.title == .myPolicy)
        #expect(PolicyAudience.formOrder.map(\.title) == [.company, .sitesManagement, .siteSupervisor, .employee])
    }
}
