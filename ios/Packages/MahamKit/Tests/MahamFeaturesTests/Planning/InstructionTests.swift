import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Instructions: the list")
struct InstructionListTests {
    @Test("the list needs the list key; adding needs the add key as well")
    func access() async {
        let reader = await PlanningHarness(.companyRole, permissions: [.instructionList])
        #expect(reader.instructionList().canView)
        #expect(!reader.instructionList().canAdd)

        let outsider = await PlanningHarness(.companyRole, permissions: [.instructionAdd])
        #expect(!outsider.instructionList().canView)

        let supervisor = await PlanningHarness(.siteSupervisor)
        let model = supervisor.instructionList()
        #expect(model.canView)
        #expect(!model.canAdd)
        #expect(!model.showsFilter)
    }

    @Test("the search is trimmed and lower-cased; the site filter is sent and cleared")
    func searchAndFilter() async {
        let harness = await PlanningHarness(.company)
        let model = harness.instructionList()
        await model.start()

        await model.search(" Keys  ")
        var draft = await model.makeFilterDraft()
        draft.siteID = "s-3"
        await model.apply(draft)
        #expect(harness.instructions.queries.get().last == InstructionQuery(search: "keys", siteID: "s-3"))
        #expect(model.isFilterApplied)

        await model.clearFilters()
        #expect(harness.instructions.queries.get().last == InstructionQuery(search: "keys"))
        #expect(!model.isFilterApplied)
    }

    @Test("a site supervisor's list takes no site")
    func supervisorFilter() async {
        let harness = await PlanningHarness(.siteSupervisor)
        let model = harness.instructionList()
        await model.start()

        let draft = await model.makeFilterDraft()
        await model.apply(InstructionFilterDraft(siteID: "s-1", sites: draft.sites, canClear: false))

        #expect(harness.instructions.queries.get() == [InstructionQuery()])
        #expect(harness.employees.siteReads.get() == 0)
    }

    @Test("the card shows the title, the rich text and the site; an inactive site's instruction cannot be changed")
    func card() async {
        let harness = await PlanningHarness(.companyRole, permissions: [.instructionList, .instructionUpdate, .instructionDelete])
        let model = harness.instructionList()

        let card = model.card(for: PlanningSample.instruction())
        #expect(card.title == "Keys")
        #expect(card.text?.plainText.contains("Lock the gate at night") == true)
        #expect(card.siteName == "Tower A")
        #expect(card.siteMobile == "+965 55512345")
        #expect(card.actions == [.edit, .delete])
        #expect(model.card(for: PlanningSample.instruction(siteActive: 2)).actions == [.delete])

        let reader = await PlanningHarness(.companyRole, permissions: [.instructionList])
        #expect(reader.instructionList().card(for: PlanningSample.instruction()).actions.isEmpty)
    }

    @Test("a confirmed delete removes the card and says so")
    func delete() async {
        let harness = await PlanningHarness(.company)
        harness.instructions.pages.set([1: .success(InstructionPage(instructions: [
            PlanningSample.instruction("in-1"), PlanningSample.instruction("in-2"),
        ], total: 2))])
        let model = harness.instructionList()
        await model.start()

        #expect(model.deleteQuestion().isDestructive)
        await model.delete(PlanningSample.instruction("in-1"))

        #expect(harness.instructions.deleted.get() == ["in-1"])
        #expect(model.list.items.map(\.id) == ["in-2"])
        #expect(harness.successText == .key(.instructionDeletedSuccessfully))
    }

    @Test("adding and editing open the form only when allowed; the list loads again after a save")
    func openingAndReturning() async {
        let harness = await PlanningHarness(.company)
        let model = harness.instructionList()
        await model.start()

        model.add()
        model.edit(PlanningSample.instruction(siteActive: 2))
        model.edit(PlanningSample.instruction())
        #expect(harness.pushed == [.instructionForm(.add), .instructionForm(.edit(PlanningSample.instruction()))])

        harness.instructionChanges.recordChange()
        await model.reappeared()
        #expect(harness.instructions.queries.get().count == 2)
    }
}

@MainActor
@Suite("Instructions: the form")
struct InstructionFormTests {
    @Test("a new instruction is sent with its site, its trimmed title and its HTML")
    func create() async {
        let harness = await PlanningHarness(.company)
        harness.menu.navigation.push(.instructions)
        let model = harness.instructionForm()
        await model.start()

        #expect(!model.canSave)
        model.selectSite(id: "s-1")
        model.setTitle("  Keys ")
        model.setDetails(RichTextDocument(html: "<p>Lock the gate at night</p>"))
        #expect(model.titleError == nil)
        #expect(model.detailsError == nil)
        #expect(model.canSave)
        await model.save()

        let sent = harness.instructions.created.get()
        #expect(sent.count == 1)
        #expect(sent.first?.siteID == "s-1")
        #expect(sent.first?.title == "Keys")
        #expect(sent.first?.details.contains("Lock the gate at night") == true)
        #expect(harness.successText == .key(.instructionCreatedSuccessfully))
        #expect(harness.instructionChanges.revision == 1)
        #expect(harness.pushed.isEmpty)
    }

    @Test("Create on an empty form names the site, the title and the text, and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await PlanningHarness(.company)
        let model = harness.instructionForm()
        await model.start()
        #expect(model.isSaveAvailable)
        #expect(model.siteError == nil)

        await model.save()

        #expect(model.siteError == .key(.pleaseSelectSite))
        #expect(model.titleError == .key(.errorExtraInputRequired))
        #expect(model.detailsError == .key(.errorExtraInputRequired))
        #expect(model.check.firstInvalidField == .site)
        #expect(harness.instructions.created.get().isEmpty)
    }

    @Test("the title needs a letter and at most 255 characters; the text at least ten characters")
    func rules() async {
        let harness = await PlanningHarness(.company)
        let model = harness.instructionForm()
        await model.start()
        model.selectSite(id: "s-1")

        model.setTitle("12")
        #expect(model.titleError != nil)
        model.setTitle(String(repeating: "a", count: 256))
        #expect(model.titleError != nil)
        model.setTitle("Keys")
        #expect(model.titleError == nil)

        model.setDetails(RichTextDocument(html: "<p>Short</p>"))
        #expect(model.detailsError != nil)
        #expect(!model.canSave)
        model.setDetails(RichTextDocument(html: "<p>Long enough text</p>"))
        #expect(model.detailsError == nil)
        #expect(model.canSave)
    }

    @Test("a change keeps the site and sends the loaded HTML back while the text is untouched")
    func update() async {
        let harness = await PlanningHarness(.company)
        let instruction = PlanningSample.instruction()
        let model = harness.instructionForm(.edit(instruction))
        await model.start()

        #expect(!model.canChooseSite)
        model.selectSite(id: "s-3")
        model.setTitle("Gate keys")
        await model.save()

        let sent = harness.instructions.updated.get()
        #expect(sent.map(\.id) == ["in-1"])
        #expect(sent.first?.draft == InstructionDraft(siteID: "s-1", title: "Gate keys", details: instruction.details ?? ""))
        #expect(harness.successText == .key(.instructionUpdatedSuccessfully))
    }

    @Test("an instruction of an inactive site is held back")
    func prerequisites() async {
        let harness = await PlanningHarness(.company)
        var instruction = PlanningSample.instruction(siteActive: 2)
        instruction.site?.id = "s-2"
        let model = harness.instructionForm(.edit(instruction))
        await model.start()

        #expect(model.missingPrerequisites == [.guardPrerequisiteInactiveSite])
        #expect(!model.canSave)
    }

    @Test("the form needs the add key to add and the update key to change")
    func access() async {
        let harness = await PlanningHarness(.companyRole, permissions: [.instructionList, .instructionAdd])
        #expect(harness.instructionForm().canUse)
        #expect(!harness.instructionForm(.edit(PlanningSample.instruction())).canUse)
    }
}
