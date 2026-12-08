import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Assets: the list")
struct AssetListTests {
    @Test("the owner sees every action an available asset allows")
    func ownerCard() async {
        let model = await AssetHarness(.company).list()
        #expect(model.canView && model.canAdd && model.canAssign && model.showsFilter)
        #expect(model.assignTitle == .assignAsset)

        let available = model.card(for: AssetSample.asset())
        #expect(available.actions == [.viewDetails, .history, .edit, .assign, .delete])
        #expect(available.holdingTitle == .assetStatusAvailable)
        #expect(available.isActive == true && available.canToggleActive)
        #expect(available.holder == nil)
        #expect(available.siteName == "-")
        #expect(available.condition == .assetConditionFair)

        let atSite = model.card(for: AssetSample.asset(
            status: .withSite, supervisorID: "ss-1", siteID: "s-1",
            assignment: AssetActiveAssignment(batchID: "b", level: 1, batchStatus: 2)
        ))
        #expect(atSite.actions == [.viewDetails, .history, .edit, .returnAsset, .reassign])
        #expect(atSite.holder == "Omar")
        #expect(!atSite.canToggleActive)

        let inactive = model.card(for: AssetSample.asset(isActive: 2))
        #expect(!inactive.actions.contains(.assign))
    }

    @Test("staff see what their role includes; asset view opens one asset and its history")
    func staffCard() async {
        let lister = await AssetHarness(.companyRole, permissions: [.assetList])
        let listModel = lister.list()
        #expect(listModel.canView && !listModel.canAdd && !listModel.canAssign)
        #expect(listModel.card(for: AssetSample.asset()).actions.isEmpty)
        listModel.openDetails(AssetSample.asset())
        #expect(lister.pushed.isEmpty)

        let viewer = await AssetHarness(.companyRole, permissions: [.assetList, .assetView, .assetAssign])
        let viewModel = viewer.list()
        #expect(viewModel.card(for: AssetSample.asset()).actions == [.viewDetails, .history, .assign])
        viewModel.openDetails(AssetSample.asset())
        #expect(viewer.pushed == [.assetDetails(AssetSample.asset())])
        #expect(!(await AssetHarness(.companyRole)).list().canView)
    }

    @Test("a site supervisor gives site assets to employees and moves employees' assets")
    func supervisorCard() async {
        let model = await AssetHarness(.siteSupervisor).list()
        #expect(!model.canAdd && model.canAssign)
        #expect(model.assignTitle == .assetAssignToEmployee)
        let atSite = model.card(for: AssetSample.asset(status: .withSite, siteID: "s-1"))
        #expect(atSite.actions == [.viewDetails, .assign, .returnAsset])
        #expect(atSite.holdingTitle == nil)
        #expect(atSite.siteName == nil)
        let withEmployee = model.card(for: AssetSample.asset(
            status: .withEmployee, guardID: "g-1", siteID: "s-1",
            assignment: AssetActiveAssignment(batchID: "b", level: 2, batchStatus: 2)
        ))
        #expect(withEmployee.actions == [.viewDetails, .returnAsset, .reassign])
        #expect(withEmployee.holdingTitle == .assetStatusWithEmployee)
    }

    @Test("a guard reads what they hold, without a filter or the details, and returns when allowed")
    func guardCard() async {
        let harness = await AssetHarness(.guard)
        let model = harness.list()
        #expect(!model.showsFilter && !model.canAdd && !model.canAssign)
        #expect(model.emptyMessage == .noAssignedAssetsFoundDesc)
        let held = AssetSample.asset(status: .withEmployee, guardID: "user-guard")
        var card = model.card(for: held)
        #expect(card.actions == [.reassign])
        #expect(card.isActive == nil && card.holdingTitle == nil)
        #expect(model.reassignSheet(for: held) == .handover(held))
        #expect(model.returnAsksDestination)

        var returnable = held
        returnable.serverCanReturn = true
        #expect(model.card(for: returnable).actions == [.reassign])
        let allowed = await AssetHarness(.guard, canReturn: true)
        card = allowed.list().card(for: returnable)
        #expect(card.actions == [.returnAsset, .reassign])

        harness.assets.pages.set([1: .success(AssetPage(assets: [held], total: 1))])
        await model.start()
        await model.search("rad")
        #expect(harness.assets.heldSearches.get() == [nil, "rad"])
        #expect(harness.assets.queries.get().isEmpty)
    }

    @Test("the filter reads the categories and sites and sends what was chosen")
    func filter() async throws {
        let harness = await AssetHarness(.company)
        let model = harness.list()
        await model.start()
        var draft = try #require(await model.makeFilterDraft())
        #expect(draft.categories == AssetSample.categories)
        #expect(draft.sites.map(\.id) == ["site-1", "site-2"])
        #expect(draft.showsSiteFilter && !draft.canClear)
        draft.holding = .withSite
        draft.categoryID = "c-2"
        draft.condition = .lost
        draft.siteID = "site-2"
        #expect(draft.categoryTitle == "Uniform")
        #expect(draft.siteTitle == "Tower B")

        await model.apply(draft)
        #expect(model.isFilterApplied)
        #expect(harness.assets.queries.get().last == AssetQuery(holding: .withSite, categoryID: "c-2", condition: .lost, siteID: "site-2"))

        await model.clearFilters()
        #expect(harness.assets.queries.get().last == AssetQuery())

        harness.assets.activeCategoriesOutcome.set(.failure(.noConnection))
        let supervisor = await AssetHarness(.siteSupervisor)
        supervisor.assets.activeCategoriesOutcome.set(.failure(.noConnection))
        let supervisorDraft = try #require(await supervisor.list().makeFilterDraft())
        #expect(!supervisorDraft.showsSiteFilter && supervisorDraft.sites.isEmpty && supervisorDraft.categories.isEmpty)
        #expect(supervisor.menu.errorText == APIError.noConnection.displayText)
    }

    @Test("switching an asset changes its row; deleting it loads the list again")
    func toggleAndDelete() async {
        let harness = await AssetHarness(.company)
        harness.assets.pages.set([1: .success(AssetPage(assets: [AssetSample.asset()], total: 1))])
        let model = harness.list()
        await model.start()
        #expect(model.toggleQuestion(for: AssetSample.asset()).title == .assetInactiveTitle)

        await model.toggleActive(AssetSample.asset())
        #expect(model.list.items.first?.isActive == 2)

        await model.delete(AssetSample.asset())
        #expect(harness.assets.calls.get() == [.setActive(id: "a-1", isActive: 2), .delete("a-1")])
        #expect(harness.menu.successText == .key(.assetDeletedSuccessfully))

        await model.delete(AssetSample.asset(status: .withEmployee, guardID: "g-1"))
        #expect(harness.assets.calls.get().count == 2)
    }
}

@MainActor
@Suite("Assets: one asset")
struct AssetDetailsTests {
    @Test("the details load before their actions show, and keep the history oldest first")
    func load() async {
        let harness = await AssetHarness(.company)
        var loaded = AssetSample.asset()
        loaded.history = [
            AssetHistoryEntry(id: "h-2", action: "assign", createdAt: HomeSample.date("2023-11-15T06:30:00Z"), actorName: "Owner",
                              toGuardName: "Sara", fromStatus: 1, toStatus: 4, notes: "Night"),
            AssetHistoryEntry(id: "h-1", action: "CREATED", createdAt: HomeSample.date("2023-11-14T06:30:00Z")),
            AssetHistoryEntry(id: "", action: "LOST"),
        ]
        harness.assets.detailOutcome.set(.success(loaded))
        let model = harness.details()
        #expect(model.actions.isEmpty)

        await model.loadIfNeeded()

        #expect(model.actions == [.history, .edit, .assign, .toggleActive, .delete])
        #expect(model.toggleTitle == .inActive)
        let history = model.history
        #expect(history.map(\.id) == ["event-2", "h-1", "h-2"])
        #expect(history[0].title == .verbatim("LOST"))
        #expect(history[1].title == .key(.assetActionCreated))
        #expect(history[2].movement == "Sara")
        #expect(history[2].holdingChange == AssetHoldingChange(from: .assetStatusAvailable, to: .assetStatusWithEmployee))
        #expect(history[2].actor == "Owner")
        #expect(history[2].dateText == "15 Nov 2023, 09:30 AM")
        #expect(history[1].actor == "-")
        #expect(model.createdText == "14 Nov 2023, 09:30 AM")
        #expect(model.photos.count == 1)
    }

    @Test("a failed first load shows the error; a guard has no details")
    func failure() async {
        let harness = await AssetHarness(.company)
        harness.assets.detailOutcome.set(.failure(.noConnection))
        let model = harness.details()
        await model.load()
        #expect(!model.isLoaded)
        if case .failed = model.phase {} else {
            Issue.record("Expected a failed phase, found \(model.phase).")
        }
        #expect(!(await AssetHarness(.guard)).details().canView)
    }

    @Test("deleting goes back to the list and tells it to load again")
    func delete() async {
        let harness = await AssetHarness(.company)
        harness.navigation.push(.assets)
        harness.navigation.push(.assetDetails(AssetSample.asset()))
        let model = harness.details()
        await model.load()

        await model.delete()

        #expect(harness.pushed == [.assets])
        #expect(harness.changes.revision == 1)
    }
}

@MainActor
@Suite("Assets: the forms")
struct AssetFormTests {
    @Test("names, serials and descriptions follow the server's rules")
    func validation() async {
        let harness = await AssetHarness(.company)
        let model = harness.form()
        await model.start()
        #expect(model.nameError == nil && model.categoryError == nil)
        await model.save()
        #expect(model.nameError == .key(.assetNameRequired))
        #expect(model.serialError == .key(.assetSerialRequired))
        #expect(model.categoryError == .key(.assetPleaseSelectCategory))
        #expect(model.check.firstInvalidField == .name)

        model.name = "R"
        model.serialNumber = "A B"
        #expect(model.nameError == .key(.assetNameMinLength))
        #expect(model.serialError == .key(.assetSerialFormat))
        model.name = "Radio #1"
        #expect(model.nameError == .key(.assetNameFormat))
        model.name = String(repeating: "r", count: 51)
        #expect(model.nameError == .key(.assetNameMaxLength))
        model.name = "راديو 1_a.b-c"
        model.serialNumber = "SN/2024-01_a.b"
        #expect(model.nameError == nil && model.serialError == nil)
        model.description = String(repeating: "d", count: 256)
        #expect(model.descriptionError == .key(.assetDescriptionMaxLength))
        #expect(harness.assets.created.get().isEmpty)
    }

    @Test("a new asset uploads its photos to the asset folder and sends them with the fields")
    func create() async throws {
        let harness = await AssetHarness(.company)
        harness.uploads.outcome.set(.success(UploadedFile(key: "asset/1_a.png", thumbnailKey: "asset/thumbnail/1_a.png")))
        let model = harness.form()
        await model.start()
        model.name = " Radio "
        model.serialNumber = "RD-1"
        model.selectCategory(id: "c-2")
        model.condition = .damaged
        model.addPhotos([PickedFile(fileName: "a.png", contentType: "image/png", data: Data([1, 2, 3]))])

        await model.save()

        let draft = try #require(harness.assets.created.get().last)
        #expect(draft == AssetDraft(
            name: "Radio",
            serialNumber: "RD-1",
            categoryID: "c-2",
            condition: 3,
            description: nil,
            photos: [AssetPhotoFile(name: "a.png", fileURL: "asset/1_a.png", fileType: "image/png", fileSize: 3, thumbnail: "asset/thumbnail/1_a.png")]
        ))
        #expect(harness.uploads.requests.get().map(\.folder) == ["asset"])
        #expect(model.isSaved)
        #expect(harness.menu.successText == .key(.assetCreatedSuccessfully))
    }

    @Test("a change keeps the stored photos left, and its switched-off category stays on offer")
    func edit() async throws {
        let harness = await AssetHarness(.company)
        var asset = AssetSample.asset()
        asset.categoryID = "c-9"
        asset.categoryName = "Old"
        asset.photos.append(TaskDocument(name: "b.jpg", fileURL: "asset/b.jpg"))
        let model = harness.form(asset)
        await model.start()
        #expect(model.categories.first == AssetCategory(id: "c-9", title: "Old", isActive: 1))
        #expect(model.condition == .fair)
        model.removeStoredPhoto(at: 1)

        await model.save()

        let draft = try #require(harness.assets.updated.get().last)
        #expect(draft.categoryID == "c-9")
        #expect(draft.description == "Handheld")
        #expect(draft.photos == [AssetPhotoFile(name: "radio.jpg", fileURL: "asset/radio.jpg", fileType: "image/jpeg", fileSize: 120)])
        #expect(harness.menu.successText == .key(.assetUpdatedSuccessfully))
    }

    @Test("a category name follows the server's rules and is sent trimmed")
    func category() async {
        let harness = await AssetHarness(.company)
        let model = harness.categoryForm()
        #expect(model.titleError == nil)
        await model.save()
        #expect(model.titleError == .key(.assetCategoryNameRequired))
        #expect(model.check.firstInvalidField == .title)
        model.title = "Tools!"
        #expect(model.titleError == .key(.assetCategoryNameFormat))
        model.title = " Tools "
        await model.save()
        #expect(model.isSaved)

        let rename = harness.categoryForm(AssetCategory(id: "c-1", title: "Device"))
        #expect(rename.screenTitle == .editAssetCategory)
        rename.title = "Devices"
        await rename.save()
        #expect(harness.assets.calls.get() == [.createCategory("Tools"), .updateCategory(id: "c-1", title: "Devices")])
    }

    @Test("the categories: staff need their keys; the status filter and the switch")
    func categories() async {
        let staff = await AssetHarness(.companyRole, permissions: [.assetCategoryList])
        let staffModel = staff.categories()
        #expect(staffModel.canView && !staffModel.canAdd && !staffModel.canUpdate)
        #expect(!staffModel.card(for: AssetSample.categories[0]).hasActions)

        let harness = await AssetHarness(.company)
        harness.assets.categoryPages.set([1: .success(AssetCategoryPage(categories: AssetSample.categories, total: 2))])
        let model = harness.categories()
        await model.start()
        await model.selectStatus(.active)
        #expect(harness.assets.categoryQueries.get().last == AssetCategoryQuery(activeStatus: 1))
        #expect(model.toggleQuestion(for: AssetSample.categories[0]).title == .assetCategoryInactiveTitle)
        await model.toggle(AssetSample.categories[0])
        #expect(model.list.items.first?.isActiveStatus == false)
        #expect(!(await AssetHarness(.siteSupervisor)).categories().canView)
    }
}

@MainActor
@Suite("Assets: giving out, back and on")
struct AssetMoveTests {
    @Test("the company chooses a site, then a supervisor and assets from the pool")
    func assignToSupervisor() async throws {
        let harness = await AssetHarness(.company)
        harness.assets.pages.set([1: .success(AssetPage(assets: [
            AssetSample.asset("a-1"),
            AssetSample.asset("a-2", siteID: "site-1"),
            AssetSample.asset("a-3", isActive: 2),
        ]))])
        let model = harness.assign()
        await model.start()
        #expect(model.title == .assignAsset)
        #expect(model.showsSiteField && !model.showsTargetField && !model.showsSupervisorField)
        #expect(harness.assets.queries.get().isEmpty)

        await model.selectSite(id: "site-1")
        #expect(model.showsTargetField && model.showsSupervisorField && !model.showsEmployeeField)
        #expect(harness.assets.supervisorRequests.get() == ["site-1"])
        #expect(harness.assets.queries.get().last == AssetQuery(holding: .available, activeStatus: 1))
        #expect(model.assetChoices.map(\.id) == ["a-1"])
        #expect(model.siteSupervisorChoices.first?.label == "Omar (SS-7)")
        #expect(model.siteSupervisorChoices.last?.label == "Huda")

        await model.submit()
        #expect(model.recipientError == .key(.assetPleaseSelectSupervisor))
        #expect(model.assetsError == .key(.assetPleaseSelectAssets))
        #expect(model.check.firstInvalidField == .recipient)
        #expect(harness.assets.assignments.get().isEmpty)

        model.selectRecipient(id: "ss-1")
        model.toggleAsset(id: "a-1")
        #expect(model.selectedAssetsText == "RD-1 Radio")
        model.notes = " Night shift "
        await model.submit()

        #expect(harness.assets.assignments.get() == [AssetAssignmentDraft(
            assetIDs: ["a-1"], level: .companyToSite, siteID: "site-1", recipientID: "ss-1", notes: "Night shift"
        )])
        #expect(model.isDone)
        #expect(harness.menu.successText == .key(.assetAssignedSuccessfully))
    }

    @Test("Assign stays tappable before a site is chosen and shows what is missing, the site first")
    func assignShowsWhatIsMissing() async {
        let harness = await AssetHarness(.company)
        let model = harness.assign()
        await model.start()
        #expect(model.siteError == nil && model.assetsError == nil)

        await model.submit()

        #expect(model.siteError == .key(.pleaseSelectSite))
        #expect(model.assetsError == .key(.assetPleaseSelectAssets))
        // The person field is not on screen before the site, so it has no message yet.
        #expect(model.recipientError == nil)
        #expect(model.check.firstInvalidField == .site)
        #expect(model.check.incompleteTap?.number == 1)
        #expect(harness.assets.assignments.get().isEmpty)

        await model.submit()
        #expect(model.check.incompleteTap?.number == 2)
    }

    @Test("to an employee the company offers the pool and the assets held at that site")
    func assignToEmployee() async throws {
        let harness = await AssetHarness(.company)
        harness.assets.pages.set([1: .success(AssetPage(assets: [
            AssetSample.asset("a-1"),
            AssetSample.asset("a-2", status: .withSite, supervisorID: "ss-1", siteID: "site-1"),
            AssetSample.asset("a-3", status: .withSite, siteID: "site-2"),
        ]))])
        let preset = AssetSample.asset("a-2", status: .withSite, supervisorID: "ss-1", siteID: "site-1")
        let model = harness.assign(preset)
        await model.start()
        #expect(model.siteID == "site-1")
        #expect(model.selectedAssetIDs == [])
        await model.selectTarget(.employee)

        #expect(harness.assets.employeeRequests.get() == ["site-1"])
        #expect(harness.assets.queries.get().last == AssetQuery(activeStatus: 1))
        #expect(model.assetChoices.map(\.id) == ["a-1", "a-2"])
        #expect(model.employeeChoices.first?.label == "Sara (Tower A)")
        model.selectRecipient(id: "g-2")
        model.toggleAsset(id: "a-2")
        await model.submit()
        #expect(harness.assets.assignments.get().last == AssetAssignmentDraft(
            assetIDs: ["a-2"], level: .siteToEmployee, recipientID: "g-2"
        ))
    }

    @Test("a site supervisor gives site-held assets to an employee without choosing a site")
    func supervisorAssign() async throws {
        let harness = await AssetHarness(.siteSupervisor)
        harness.assets.pages.set([1: .success(AssetPage(assets: [
            AssetSample.asset("a-1"),
            AssetSample.asset("a-2", status: .withSite, siteID: "site-1"),
        ]))])
        let model = harness.assign()
        await model.start()
        #expect(model.title == .assetAssignToEmployee)
        #expect(!model.showsSiteField && model.showsEmployeeField)
        #expect(harness.assets.employeeRequests.get() == [nil])
        #expect(harness.assets.queries.get().last == AssetQuery(holding: .withSite, activeStatus: 1))
        #expect(model.assetChoices.map(\.id) == ["a-2"])
    }

    @Test("moving an asset keeps it fixed and leaves out whoever holds it")
    func reassign() async throws {
        let harness = await AssetHarness(.company)
        let held = AssetSample.asset(status: .withEmployee, guardID: "g-1", siteID: "site-1")
        let model = harness.assign(held, isReassignment: true)
        await model.start()
        #expect(model.title == .reassignAsset && model.submitTitle == .reassignAsset)
        #expect(model.target == .employee && model.siteID == "site-1")
        #expect(model.employees.map(\.id) == ["g-2"])
        #expect(model.fixedAssetLabel == "RD-1 Radio")
        #expect(harness.assets.queries.get().isEmpty)

        model.selectRecipient(id: "g-2")
        await model.submit()
        #expect(harness.assets.assignments.get() == [AssetAssignmentDraft(
            assetIDs: ["a-1"], level: .siteToEmployee, recipientID: "g-2", isReassignment: true
        )])
        #expect(harness.menu.successText == .key(.assetReassignedSuccessfully))
    }

    @Test("a guard hands over to a colleague other than themselves")
    func handover() async throws {
        let harness = await AssetHarness(.guard)
        let held = AssetSample.asset(status: .withEmployee, guardID: "g-1")
        let model = harness.handover(held)
        #expect(!model.canSubmit)
        await model.start()
        #expect(model.employees.map(\.id) == ["g-2"])
        #expect(model.employeeError == nil)
        await model.submit()
        #expect(model.employeeError == .key(.assetPleaseSelectEmployee))
        #expect(model.check.firstInvalidField == .employee)

        model.select(id: "g-2")
        #expect(model.selectedName == "Bilal")
        await model.submit()
        #expect(harness.assets.calls.get() == [.handOver(id: "a-1", from: "g-1", to: "g-2", notes: nil)])
        #expect(model.isDone)
    }

    @Test("a return asks a guard where the asset goes, and explains the site supervisor's return")
    func returning() async {
        let guardHarness = await AssetHarness(.guard, canReturn: true)
        let held = AssetSample.asset(status: .withEmployee, guardID: "user-guard")
        let model = guardHarness.returning(held, asksDestination: true)
        #expect(model.explanation == .assetReturnDesc)
        model.destination = .site
        #expect(model.explanation == .assetReturnDescSite)
        model.notes = String(repeating: "n", count: 256)
        #expect(model.notesError == nil)
        await model.submit()
        #expect(model.notesError == .key(.assetDescriptionMaxLength))
        #expect(model.check.firstInvalidField == .notes)
        model.notes = " Shift over "
        await model.submit()
        #expect(guardHarness.assets.calls.get() == [.returnAsset(id: "a-1", destination: .site, notes: "Shift over")])
        #expect(guardHarness.menu.successText == .key(.assetReturnedSuccessfully))

        let supervisor = await AssetHarness(.siteSupervisor)
        #expect(supervisor.returning(held).explanation == .assetReturnDescSite)
        let atSite = supervisor.returning(AssetSample.asset(status: .withSite, siteID: "s-1"))
        #expect(atSite.explanation == .assetReturnDesc)
        await atSite.submit()
        #expect(supervisor.assets.calls.get() == [.returnAsset(id: "a-1", destination: nil, notes: nil)])
    }

    @Test("the history sheet reads the asset again")
    func history() async {
        let harness = await AssetHarness(.company)
        var loaded = AssetSample.asset()
        loaded.history = [AssetHistoryEntry(id: "h-1", action: "RETURN", fromGuardName: "Sara", toSiteName: "Tower A")]
        harness.assets.detailOutcome.set(.success(loaded))
        let model = harness.history()
        await model.loadIfNeeded()
        #expect(model.items.map(\.movement) == ["Sara \u{2192} Tower A"])
        #expect(model.items.first?.tint == .hex(TaskColors.yellow))
    }
}
