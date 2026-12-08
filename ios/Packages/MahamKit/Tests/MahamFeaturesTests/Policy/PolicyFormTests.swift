import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
private func fill(_ form: PolicyFormModel, except skipped: AppLanguage? = nil) {
    for language in PolicyFormModel.languages where language != skipped {
        form.setTitle("Uniform rules \(language.code)", for: language)
        form.setDescription(
            RichTextDocument(html: "<p>Wear the full uniform on every shift (\(language.code)).</p>"),
            for: language
        )
    }
}

@Suite("Policies: the form")
@MainActor
struct PolicyFormTests {
    @Test("a new policy starts for the company's staff, in English, and loads templates and roles")
    func newPolicy() async {
        let harness = await PolicyHarness(.company)
        let form = harness.form()
        #expect(!form.isEditing)
        #expect(form.titleKey == .addPolicy)
        #expect(form.saveTitle == .save)
        #expect(form.audience == .company)
        #expect(form.showsRoles)
        #expect(form.language == .english)
        #expect(PolicyFormModel.languages == [.english, .arabic, .hindi, .urdu])

        await form.start()
        #expect(form.templates.map(\.id) == ["t-1", "t-2"])
        #expect(form.roleOptions.map(\.id) == ["all", "r-1", "r-2", "r-3"])
        #expect(form.roleOptions[0].isAll)
        // Nothing is shown as wrong before the user types or saves.
        #expect(form.titleError(for: .english) == nil)
        #expect(form.descriptionError(for: .english) == nil)
    }

    @Test("titles and descriptions are checked as the Flutter form checks them")
    func validation() async {
        let harness = await PolicyHarness(.company)
        let form = harness.form()

        form.setTitle("Abc", for: .arabic)
        #expect(form.titleError(for: .arabic) == .key(.titleMinLengthParam, ["Arabic"]))
        form.setTitle("12345", for: .arabic)
        #expect(form.titleError(for: .arabic) == .key(.pleaseEnterAValidInput))
        form.setTitle(String(repeating: "a", count: 151), for: .arabic)
        #expect(form.titleError(for: .arabic) == .key(.maximumMaxlengthCharactersOnlyAllowed, ["150"]))
        form.setTitle("", for: .arabic)
        #expect(form.titleError(for: .arabic) == .key(.errorExtraInputRequired))
        form.setTitle("قواعد الزي", for: .arabic)
        #expect(form.titleError(for: .arabic) == nil)

        // The description is measured as plain text, not as HTML.
        form.setDescription(RichTextDocument(html: "<p><strong>Too short</strong></p>"), for: .hindi)
        #expect(form.descriptionError(for: .hindi) == .key(.descriptionMinLengthParam, ["Hindi"]))
        form.setDescription(RichTextDocument(html: "<p>Wear it on every single shift.</p>"), for: .hindi)
        #expect(form.descriptionError(for: .hindi) == nil)
        #expect(!form.hasError(in: .hindi))
    }

    @Test("saving with a gap brings its language to the front and shows every mistake")
    func incomplete() async {
        let harness = await PolicyHarness(.company)
        let form = harness.form()
        await form.start()
        fill(form, except: .hindi)
        form.toggle(form.roleOptions[1])

        await form.save()

        #expect(form.language == .hindi)
        #expect(form.check.firstInvalidField == .content)
        #expect(form.titleError(for: .hindi) == .key(.errorExtraInputRequired))
        #expect(form.hasError(in: .hindi))
        #expect(!form.hasError(in: .urdu))
        #expect(harness.policies.saved.get().isEmpty)
    }

    @Test("a policy for the company's staff needs a role")
    func rolesRequired() async {
        let harness = await PolicyHarness(.company)
        let form = harness.form()
        await form.start()
        fill(form)
        #expect(form.rolesError == nil)

        await form.save()
        #expect(form.rolesError == .key(.errorExtraInputRequired))
        #expect(form.check.firstInvalidField == .roles)
        #expect(harness.policies.saved.get().isEmpty)

        await form.selectAudience(.employee)
        #expect(form.rolesError == nil)
        #expect(!form.showsRoles)
    }

    @Test("All stands alone among the roles, and codes come from each role")
    func roles() async {
        let harness = await PolicyHarness(.company)
        let form = harness.form()
        await form.start()

        form.toggle(form.roleOptions[1])
        form.toggle(form.roleOptions[3])
        #expect(form.selectedRoleIDs == ["r-1", "r-3"])
        #expect(form.selectedRoleNames == ["Supervisor", "Driver"])
        #expect(form.draft.roleCodes == ["SUPERVISOR", "Driver"])

        form.toggle(form.roleOptions[0])
        #expect(form.selectedRoleIDs == ["all"])
        #expect(form.hasAllRoles)
        form.toggle(form.roleOptions[2])
        #expect(form.selectedRoleIDs == ["all"])
        #expect(form.draft.roleCodes == ["all"])

        form.toggle(form.roleOptions[0])
        #expect(form.selectedRoleIDs.isEmpty)

        form.toggle(form.roleOptions[2])
        await form.selectAudience(.siteSupervisor)
        #expect(form.selectedRoleIDs.isEmpty)
        #expect(form.draft.roleCodes.isEmpty)
    }

    @Test("a template ties the policy to it and fills what it carries")
    func template() async {
        let harness = await PolicyHarness(.company)
        let form = harness.form()
        await form.start()
        let revision = form.descriptionRevision

        form.selectTemplate(PolicySample.templates[1])

        #expect(form.selectedTemplate?.id == "t-2")
        #expect(form.audience == .siteSupervisor)
        #expect(form.description(for: .english).plainText == "Ask two weeks ahead.")
        #expect(form.descriptionRevision == revision + 1)
        #expect(form.draft.templateID == "t-2")
        #expect(form.draft.descriptions["en"] == "<p>Ask <strong>two</strong> weeks ahead.</p>")

        // A description that is already written is kept.
        form.setDescription(RichTextDocument(html: "<p>My own words for this policy.</p>"), for: .english)
        form.selectTemplate(PolicySample.templates[0])
        #expect(form.description(for: .english).plainText == "My own words for this policy.")
        #expect(form.draft.templateID == "t-1")
    }

    @Test("a complete form is sent, then the screen goes back and the list loads again")
    func saveNew() async {
        let harness = await PolicyHarness(.company)
        harness.menu.navigation.push(.managePolicies)
        harness.menu.navigation.push(.policyForm(nil))
        let form = harness.form()
        await form.start()
        fill(form)
        form.toggle(form.roleOptions[2])

        await form.save()

        let draft = harness.policies.saved.get().first
        #expect(draft?.id == nil)
        #expect(draft?.titles["ur"] == "Uniform rules ur")
        #expect(draft?.descriptions["ar"] == "<p>Wear the full uniform on every shift (ar).</p>")
        #expect(draft?.audience == .company)
        #expect(draft?.roleCodes == ["HR"])
        #expect(draft?.templateID == "")
        #expect(harness.menu.successText == .key(.createdSuccessfully))
        #expect(harness.changes.revision == 1)
        #expect(harness.pushed == [.managePolicies])
    }

    @Test("a refused save stays on the form with the server's message")
    func refusal() async {
        let harness = await PolicyHarness(.company)
        harness.policies.saveOutcome.update { $0 = .failure(MenuSample.refusal(400, "This policy is already assigned.")) }
        let form = harness.form()
        await form.start()
        fill(form)
        await form.selectAudience(.employee)

        await form.save()

        #expect(harness.menu.errorText == .verbatim("This policy is already assigned."))
        #expect(harness.changes.revision == 0)
        #expect(!form.isSaving)
    }

    @Test("editing starts from the policy, and untouched languages are sent back as they were")
    func edit() async {
        let harness = await PolicyHarness(.company)
        let template = PolicyTemplate(id: "t-1", title: LocalizedText(["en": "Dress code"]))
        let policy = PolicySample.policy(targetType: 3, roleCodes: ["Human resources"], template: template)
        let form = harness.form(policy)
        #expect(form.isEditing)
        #expect(form.titleKey == .editPolicy)
        #expect(form.saveTitle == .update)
        #expect(form.audience == .company)
        #expect(form.title(for: .arabic) == "قواعد الزي")
        // Hindi has no description of its own.
        #expect(form.description(for: .hindi).plainText.isEmpty)

        await form.start()
        // The list names roles; the form finds the role by its name.
        #expect(form.selectedRoleIDs == ["r-2"])
        #expect(form.selectedTemplate?.title.text(for: "ar") == "اللباس")

        form.setDescription(RichTextDocument(html: "<p>Pehle se behtar vardi niyam.</p>"), for: .hindi)
        form.setTitle("Uniform rules, revised", for: .english)
        await form.save()

        let draft = harness.policies.saved.get().first
        #expect(draft?.id == "p-1")
        #expect(draft?.titles["en"] == "Uniform rules, revised")
        #expect(draft?.descriptions["en"] == "<p>Wear the <strong>full</strong> uniform at all times.</p>")
        #expect(draft?.descriptions["hi"] == "<p>Pehle se behtar vardi niyam.</p>")
        #expect(draft?.roleCodes == ["HR"])
        #expect(draft?.templateID == "t-1")
        #expect(harness.menu.successText == .key(.updatedSuccessfully))
    }

    @Test("a stored text that is shorter than the typed rule can be saved untouched")
    func looseUntouched() async {
        let harness = await PolicyHarness(.company)
        var policy = PolicySample.policy(targetType: 5)
        policy.title = LocalizedText(["en": "Gate", "ar": "بوابة", "hi": "गेट", "ur": "گیٹ"])
        policy.details = LocalizedText(["en": "<p>Lock</p>", "ar": "<p>اقفل</p>", "hi": "<p>बंद</p>", "ur": "<p>بند</p>"])
        let form = harness.form(policy)
        await form.start()

        await form.save()
        #expect(harness.policies.saved.get().count == 1)

        form.setTitle("Gat", for: .english)
        #expect(form.titleError(for: .english) == .key(.titleMinLengthParam, ["English"]))
    }

    @Test("adding needs add_policy and editing edit_policy")
    func permissions() async {
        let reader = await PolicyHarness(.companyRole, permissions: [.policyList, .editPolicy])
        #expect(!reader.form().canSave)
        #expect(reader.form(PolicySample.policy()).canSave)

        let denied = reader.form()
        await denied.start()
        fill(denied)
        await denied.save()
        #expect(reader.policies.saved.get().isEmpty)
        #expect(reader.policies.roleCalls.get() == 0)
    }

    @Test("roles that cannot be loaded are reported; templates fail quietly")
    func loadFailures() async {
        let harness = await PolicyHarness(.company)
        harness.policies.rolesOutcome.update { $0 = .failure(.noConnection) }
        harness.policies.templatesOutcome.update { $0 = .failure(.noConnection) }
        let form = harness.form()

        await form.start()

        #expect(form.templates.isEmpty)
        #expect(form.roleOptions.map(\.id) == ["all"])
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
    }
}
