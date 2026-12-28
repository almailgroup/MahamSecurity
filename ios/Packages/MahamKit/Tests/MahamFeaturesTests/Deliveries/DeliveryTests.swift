import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Deliveries: the list")
struct DeliveryListTests {
    @Test("everyone who signs in reads; staff need delivery_list to read and delivery_view to open")
    func access() async {
        let guardHarness = await DeliveryHarness(.guard)
        let guardModel = guardHarness.list()
        #expect(guardModel.canView && guardModel.canOpenDetails && guardModel.canReport)
        #expect(!guardModel.showsSiteFilter)

        let owner = await DeliveryHarness(.company)
        let ownerModel = owner.list()
        #expect(ownerModel.canView && !ownerModel.canReport && ownerModel.showsSiteFilter)

        let supervisor = await DeliveryHarness(.siteSupervisor)
        #expect(supervisor.list().showsSiteFilter)

        let staff = await DeliveryHarness(.companyRole)
        let hidden = staff.list()
        await hidden.start()
        #expect(!hidden.canView)
        #expect(staff.deliveries.queries.get().isEmpty)

        let reader = await DeliveryHarness(.companyRole, permissions: [.deliveryList])
        let readerModel = reader.list()
        #expect(readerModel.canView && !readerModel.canOpenDetails)
        readerModel.open(DeliverySample.delivery())
        #expect(reader.pushed.isEmpty)
    }

    @Test("the search is trimmed but kept in its case; the filters reach the query; clearing keeps the search")
    func searchAndFilters() async throws {
        let harness = await DeliveryHarness(.company)
        let model = harness.list()
        await model.start()

        await model.search("  Laptop ")
        var draft = await model.makeFilterDraft(languageCode: "ar")
        draft.status = .received
        draft.typeID = "t-1"
        draft.siteID = "site-2"
        await model.apply(draft)

        #expect(model.isFilterApplied)
        #expect(harness.deliveries.queries.get().last == DeliveryQuery(search: "Laptop", status: .received, typeID: "t-1", siteID: "site-2"))
        #expect(draft.typeTitle("t-1") == "طرد")
        #expect(draft.siteTitle("site-2") == "Tower B")

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.deliveries.queries.get().last == DeliveryQuery(search: "Laptop"))
    }

    @Test("the filter fetches the active types each time, and the sites where sites are chosen")
    func filterChoices() async throws {
        let guardHarness = await DeliveryHarness(.guard)
        let guardDraft = await guardHarness.list().makeFilterDraft(languageCode: "en")
        #expect(guardDraft.types == DeliverySample.types)
        #expect(guardDraft.sites.isEmpty)
        #expect(guardHarness.deliveries.siteCalls.get() == 0)
        // A site a guard cannot choose is never sent.
        var chosen = guardDraft
        chosen.siteID = "site-1"
        #expect(chosen.selection.siteID == nil)

        let owner = await DeliveryHarness(.company)
        owner.deliveries.activeTypes.set(.failure(.noConnection))
        let model = owner.list()
        let draft = await model.makeFilterDraft(languageCode: "en")
        #expect(draft.types.isEmpty)
        #expect(draft.sites == RecordSample.sites)
        #expect(!model.isPreparingFilter)

        let calendar = model.clock.calendar
        #expect(calendar.component(.year, from: draft.dates.earliestDate) == 2018)
        #expect(calendar.component(.year, from: draft.dates.latestDate) == 2025)
    }

    @Test("a card shows the type in the user's language, the status, the expected or creation time, the site and the guard")
    func card() async {
        let harness = await DeliveryHarness(.company)
        let model = harness.list()

        let expected = model.card(for: DeliverySample.delivery(), languageCode: "ar")
        #expect(expected.typeTitle == "طرد")
        #expect(expected.statusTitle == .deliveryStatusExpected)
        #expect(expected.statusTint == .brand)
        #expect(expected.originTitle == .deliveryExpectedOrigin)
        #expect(expected.comment == "Laptop box")
        #expect(expected.when == "14-11-2023 13:00")
        #expect(expected.siteName == "Tower A")
        #expect(expected.guardName == "Ali")

        var walkIn = DeliverySample.delivery(origin: .walkIn, status: .received, guardID: nil, comment: " ", expectedAt: nil)
        walkIn.type = nil
        let card = model.card(for: walkIn, languageCode: "en")
        #expect(card.typeTitle == nil)
        #expect(card.statusTint == .hex(DeliveryColors.received))
        #expect(card.originTitle == .deliveryWalkIn)
        #expect(card.comment == nil)
        #expect(card.when == "14-11-2023 11:00")
        #expect(card.guardName == nil)
    }

    @Test("a row opens the delivery; coming back fetches the list again")
    func openAndReturn() async {
        let harness = await DeliveryHarness(.guard)
        let model = harness.list()
        await model.start()
        let delivery = DeliverySample.delivery()

        await model.reappeared()
        #expect(harness.deliveries.queries.get().count == 1)

        model.open(delivery)
        #expect(harness.pushed == [.delivery(delivery)])
        await model.reappeared()
        #expect(harness.deliveries.queries.get().count == 2)
        await model.reappeared()
        #expect(harness.deliveries.queries.get().count == 2)

        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.deliveries.queries.get().count == 3)
    }
}

@MainActor
@Suite("Deliveries: the details")
struct DeliveryDetailsTests {
    @Test("any guard accepts a delivery that waits for a guard, with an optional comment")
    func accept() async {
        let harness = await DeliveryHarness(.guard)
        let model = harness.details(initial: DeliverySample.delivery(status: .waitingForGuard, guardID: nil))

        #expect(model.canAccept && !model.canReceive && !model.canTransfer)
        #expect(model.hints == [.deliveryAcceptHint])

        harness.deliveries.actionOutcome.set(.success(DeliverySample.delivery(status: .expected)))
        await model.accept(comment: "  On my way ")

        #expect(harness.deliveries.calls.get() == [.accept(id: "d-1", comment: "On my way")])
        #expect(model.delivery?.stage == .expected)
        #expect(harness.menu.successText == .key(.deliveryAcceptedMessage))
        #expect(harness.changes.revision == 1)
        #expect(model.canReceive && model.canTransfer)
    }

    @Test("only the assigned guard receives or passes on an expected delivery")
    func assignedGuard() async {
        let harness = await DeliveryHarness(.guard)
        let assigned = harness.details(initial: DeliverySample.delivery(status: .expected))
        #expect(assigned.canReceive && assigned.canTransfer && !assigned.canAccept)
        #expect(assigned.hints == [.deliveryReminderHint, .deliveryTransferHint])

        let other = harness.details(initial: DeliverySample.delivery(status: .expected, guardID: "g-9"))
        #expect(!other.hasActions)
        #expect(other.hints.isEmpty)

        let received = harness.details(initial: DeliverySample.delivery(status: .received))
        #expect(received.hints == [.deliveryClientWillClose])

        assigned.received(DeliverySample.delivery(status: .received))
        #expect(harness.menu.successText == .key(.deliveryReceivedMessage))
        assigned.transferred(DeliverySample.delivery(status: .expected, guardID: "g-2"))
        #expect(harness.menu.successText == .key(.deliveryTransferredMessage))
        #expect(!assigned.canReceive)
    }

    @Test("the owner, staff and site supervisors read only, until the delivery is closed")
    func readers() async {
        let owner = await DeliveryHarness(.company)
        let open = owner.details(initial: DeliverySample.delivery(status: .waitingForGuard))
        #expect(!open.hasActions)
        #expect(open.hints == [.deliveryViewOnly])
        #expect(owner.details(initial: DeliverySample.delivery(status: .completed)).hints.isEmpty)

        let staff = await DeliveryHarness(.companyRole, permissions: [.deliveryList])
        let hidden = staff.details()
        await hidden.load()
        #expect(!hidden.canView)
        #expect(staff.deliveries.detailRequests.get().isEmpty)

        let viewer = await DeliveryHarness(.companyRole, permissions: [.deliveryView])
        #expect(viewer.details().canView)
    }

    @Test("the delivery is fetched again; a failure without a row fills the screen, with a row it is told")
    func loading() async {
        let harness = await DeliveryHarness(.guard)
        let model = harness.details("d-1")
        await model.loadIfNeeded()
        #expect(harness.deliveries.detailRequests.get() == ["d-1"])
        #expect(model.phase == .loaded)

        harness.deliveries.detailOutcome.set(.failure(.noConnection))
        let empty = harness.details("d-2")
        await empty.load()
        #expect(empty.phase.failure != nil)

        let shown = harness.details("d-3", initial: DeliverySample.delivery("d-3"))
        await shown.load()
        #expect(shown.phase == .loaded)
        #expect(shown.delivery?.id == "d-3")
        #expect(harness.menu.errorText == .key(.internetErrorDescription))

        let missing = harness.details("  ")
        await missing.load()
        #expect(missing.phase.failure != nil)
    }

    @Test("the summary names the type in the user's language and dashes what is missing")
    func summary() async throws {
        let harness = await DeliveryHarness(.guard)
        var delivery = DeliverySample.delivery(guardID: nil, comment: "")
        delivery.type = nil
        let model = harness.details(initial: delivery)

        let summary = try #require(model.summary(languageCode: "en"))

        #expect(summary.typeTitle == "\u{2014}")
        #expect(summary.guardName == "\u{2014}")
        #expect(summary.siteName == "Tower A")
        #expect(summary.expectedAt == "14-11-2023 13:00")
        #expect(summary.comment == nil)
        #expect(summary.statusTitle == .deliveryStatusExpected)
    }

    @Test("the history runs from the oldest step and leaves out the first comment when it repeats the delivery's")
    func history() async {
        let harness = await DeliveryHarness(.guard)
        let activities = [
            DeliveryActivity(action: 2, comment: "Taken", createdAt: HomeSample.date("2023-11-14T08:10:00Z"), actor: DeliveryPerson(id: "g-1", name: "Ali")),
            DeliveryActivity(action: 1, comment: "Laptop box", createdAt: HomeSample.date("2023-11-14T08:00:00Z")),
            DeliveryActivity(
                action: 4,
                comment: "Arrived",
                documents: [DeliveryDocument(fileURL: "document/proof.jpg", name: "proof.jpg")],
                createdAt: nil,
                actor: DeliveryPerson(id: "g-1", name: "Ali")
            ),
            DeliveryActivity(action: 99, createdAt: HomeSample.date("2023-11-14T09:00:00Z")),
        ]
        let model = harness.details(
            initial: DeliverySample.delivery(activities: activities),
            configuration: VisitorSample.configuration(api: "https://maham.solutions/api")
        )

        let entries = model.history(languageCode: "en")

        #expect(entries.map(\.action) == [.received, .created, .accepted, nil])
        #expect(entries[0].comment == "Arrived")
        #expect(entries[0].byline == "Ali  | -")
        #expect(entries[0].files.first?.url?.absoluteString == "https://maham-prod.s3.eu-west-2.amazonaws.com/document/proof.jpg")
        #expect(entries[1].comment == nil)
        #expect(entries[1].byline == "-  | 14 Nov 2023, 11:00 AM")
        #expect(entries[2].title == .deliveryActionAccepted)
        #expect(entries[2].tint == .hex(DeliveryColors.blue))
        #expect(entries[3].title == .deliveryActivity)
        #expect(entries[3].tint == .hex(DeliveryColors.grey))
    }
}

@MainActor
@Suite("Deliveries: the proof sheet")
struct DeliveryProofTests {
    @Test("a report says under the type, the comment and the files what is missing, then stores the files and creates the delivery")
    func report() async {
        let harness = await DeliveryHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "/document/1_a.jpg")))
        let model = harness.proof(.report)
        await model.start()
        #expect(model.types == DeliverySample.types)
        #expect(model.typeID == nil)

        #expect(model.typeError == nil && model.commentError == nil && model.filesError == nil)
        await model.save()
        #expect(model.typeError == .key(.deliveryTypeRequired))
        #expect(model.commentError == .key(.deliveryCommentRequired))
        #expect(model.filesError == .key(.deliveryAttachmentRequired))
        #expect(model.check.firstInvalidField == .type)
        model.selectType("t-1")
        #expect(model.typeError == nil)
        #expect(model.typeTitle(languageCode: "ar") == "طرد")
        await model.save()
        #expect(model.check.firstInvalidField == .comment)
        model.comment = "  Box at gate "
        #expect(model.commentError == nil)
        await model.save()
        #expect(model.filesError == .key(.deliveryAttachmentRequired))
        #expect(model.check.firstInvalidField == .files)
        #expect(harness.deliveries.calls.get().isEmpty)

        model.addFiles([DeliverySample.file("a.jpg")])
        await model.save()

        #expect(model.error == nil)
        #expect(harness.uploads.requests.get().map(\.folder) == ["document"])
        #expect(harness.deliveries.calls.get() == [.create(
            type: "t-1",
            comment: "Box at gate",
            documents: [DeliveryDocument(fileURL: "document/1_a.jpg", name: "a.jpg", type: "image/jpeg", size: 3)]
        )])
        #expect(model.saved?.stage == .received)
    }

    @Test("one active type is chosen already; with none the sheet says so")
    func singleType() async {
        let harness = await DeliveryHarness(.guard)
        harness.deliveries.activeTypes.set(.success([DeliverySample.types[1]]))
        let model = harness.proof(.report)
        await model.start()
        #expect(model.typeID == "t-2")

        harness.deliveries.activeTypes.set(.failure(.noConnection))
        let empty = harness.proof(.report)
        await empty.start()
        #expect(empty.types.isEmpty)
    }

    @Test("at most five files of the allowed kinds and sizes; a sixth is refused under the form")
    func files() async {
        let harness = await DeliveryHarness(.guard)
        let model = harness.proof(.receive(deliveryID: "d-1"))

        model.addFiles([DeliverySample.file("a.exe")])
        #expect(model.files.isEmpty)
        #expect(harness.menu.errorText == .key(.filesUnsupportedTypeDesc))

        model.addFiles((1...6).map { DeliverySample.file("f\($0).pdf") })
        #expect(model.files.count == 5)
        #expect(harness.menu.errorText == .key(.fileCountLimit, ["5"]))
        #expect(!model.mayAddFiles())
        #expect(model.error == .key(.deliveryTooManyFiles))

        model.removeFile(id: model.files[0].id)
        #expect(model.mayAddFiles())
        model.addFiles([DeliverySample.file("report.docx")])
        #expect(model.files.count == 5)
    }

    @Test("a receipt needs no type and records the arrival; a refusal keeps the sheet")
    func receive() async {
        let harness = await DeliveryHarness(.guard)
        let model = harness.proof(.receive(deliveryID: "d-1"))
        await model.start()
        #expect(!model.needsType)
        #expect(model.titleKey == .deliveryMarkReceived)
        model.comment = "Arrived"
        model.addFiles([DeliverySample.file("a.jpg")])

        harness.deliveries.actionOutcome.set(.failure(MenuSample.refusal(400, "Cannot receive.")))
        await model.save()
        #expect(model.saved == nil)
        #expect(harness.menu.errorText == .verbatim("Cannot receive."))

        harness.deliveries.actionOutcome.set(.success(DeliverySample.delivery(status: .received)))
        await model.save()
        #expect(model.saved != nil)
        #expect(harness.deliveries.calls.get().last == .receive(
            id: "d-1",
            comment: "Arrived",
            documents: [DeliveryDocument(fileURL: "attendance-selfie/1_abc.jpg", name: "a.jpg", type: "image/jpeg", size: 3)]
        ))
    }
}

@MainActor
@Suite("Deliveries: passing a delivery on")
struct DeliveryTransferTests {
    @Test("a guard is required; the comment goes along")
    func transfer() async {
        let harness = await DeliveryHarness(.guard)
        let model = harness.transfer()
        await model.start()
        #expect(model.guards == [DeliveryPerson(id: "g-2", name: "Bilal")])
        #expect(model.canSubmit)

        await model.submit()
        #expect(model.error == .key(.deliveryTransferGuardRequired))
        #expect(model.check.firstInvalidField == .person && harness.deliveries.calls.get().isEmpty)

        model.selectGuard("g-2")
        model.comment = "Shift over"
        #expect(model.error == nil)
        #expect(model.selectedGuardName == "Bilal")
        await model.submit()

        #expect(harness.deliveries.calls.get() == [.assign(id: "d-1", guardID: "g-2", comment: "Shift over")])
        #expect(model.saved != nil)
    }

    @Test("without guards to choose from, nothing can be sent")
    func noGuards() async {
        let harness = await DeliveryHarness(.guard)
        harness.deliveries.guardsOutcome.set(.failure(.http(HTTPFailure(status: 404))))
        let model = harness.transfer()
        await model.start()

        #expect(model.guards.isEmpty)
        #expect(!model.canSubmit)
        await model.submit()
        #expect(harness.deliveries.calls.get().isEmpty)
    }
}

@MainActor
@Suite("Deliveries: the types")
struct DeliveryTypeTests {
    @Test("the owner manages the types; staff need the list, add and update permissions")
    func access() async {
        let owner = await DeliveryHarness(.company)
        let ownerModel = owner.types()
        #expect(ownerModel.canView && ownerModel.canAdd && ownerModel.canUpdate)

        let staff = await DeliveryHarness(.companyRole, permissions: [.deliveryTypeList])
        let staffModel = staff.types()
        #expect(staffModel.canView && !staffModel.canAdd && !staffModel.canUpdate)
        let card = staffModel.card(for: DeliverySample.types[0], languageCode: "en")
        #expect(!card.hasActions)

        let guardHarness = await DeliveryHarness(.guard)
        #expect(!guardHarness.types().canView)
    }

    @Test("staff read the types with delivery_type_list or delivery_type_add, as the server lets them")
    func listRule() async {
        for permissions in [[PermissionKey.deliveryTypeList], [.deliveryTypeAdd]] {
            let staff = await DeliveryHarness(.companyRole, permissions: permissions)
            let model = staff.types()
            #expect(model.canView)
            await model.start()
            #expect(staff.deliveries.typeQueries.get().count == 1)
            let access = MenuSample.access(.companyRole, permissions)
            let menu = ProfileMenu.entries(for: access, summary: nil, unreadChats: 0)
            #expect(menu.entry("deliveryModule")?.children.ids == ["deliveryModule.deliveryTypes"])
            #expect(HomeShortcuts.company(for: access).map(\.id) == ["deliveryTypes"])
        }

        for permissions in [[PermissionKey](), [.deliveryTypeUpdate], [.deliveryView]] {
            let staff = await DeliveryHarness(.companyRole, permissions: permissions)
            let model = staff.types()
            #expect(!model.canView)
            await model.start()
            #expect(staff.deliveries.typeQueries.get().isEmpty)
            let access = MenuSample.access(.companyRole, permissions)
            #expect(ProfileMenu.entries(for: access, summary: nil, unreadChats: 0).entry("deliveryModule") == nil)
            #expect(!HomeShortcuts.company(for: access).map(\.id).contains("deliveryTypes"))
        }
    }

    @Test("adding a type needs delivery_type_add, and only it")
    func addRule() async {
        let adder = await DeliveryHarness(.companyRole, permissions: [.deliveryTypeAdd])
        #expect(adder.types().canAdd)

        let others = await DeliveryHarness(.companyRole, permissions: [.deliveryTypeList, .deliveryTypeUpdate, .deliveryList])
        #expect(!others.types().canAdd)
    }

    @Test("renaming a type and its status change need delivery_type_update")
    func updateRule() async {
        let updater = await DeliveryHarness(.companyRole, permissions: [.deliveryTypeList, .deliveryTypeUpdate])
        let model = updater.types()
        #expect(model.canUpdate)
        #expect(model.card(for: DeliverySample.types[0], languageCode: "en").showsEdit)
        await model.toggle(DeliverySample.types[0])
        #expect(updater.deliveries.calls.get() == [.toggleType(id: DeliverySample.types[0].id)])

        let reader = await DeliveryHarness(.companyRole, permissions: [.deliveryTypeList, .deliveryTypeAdd])
        let readerModel = reader.types()
        #expect(!readerModel.canUpdate)
        #expect(!readerModel.card(for: DeliverySample.types[0], languageCode: "en").showsEdit)
        await readerModel.toggle(DeliverySample.types[0])
        #expect(reader.deliveries.calls.get().isEmpty)
    }

    @Test("the search and the status reach the query")
    func filters() async {
        let harness = await DeliveryHarness(.company)
        let model = harness.types()
        await model.start()

        await model.search(" Parcel ")
        await model.selectStatus(.inactive)

        #expect(model.isFilterApplied)
        #expect(harness.deliveries.typeQueries.get().last == DeliveryTypeQuery(search: "Parcel", activeStatus: 2))
        await model.selectStatus(.all)
        #expect(harness.deliveries.typeQueries.get().last == DeliveryTypeQuery(search: "Parcel", activeStatus: nil))
    }

    @Test("a status change asks first and changes the row in place")
    func toggle() async {
        let harness = await DeliveryHarness(.company)
        let active = DeliverySample.types[0]
        harness.deliveries.typePages.set([1: .success(DeliveryTypePage(types: [active]))])
        let model = harness.types()
        await model.start()

        let question = model.toggleQuestion(for: active)
        #expect(question == DeliveryTypeToggleQuestion(title: .deliveryTypeInactiveTitle, message: .deliveryTypeInactiveDesc, confirmTitle: .inActive))
        let card = model.card(for: active, languageCode: "en")
        #expect(card.statusTitle == .active)
        #expect(card.toggleTitle == .inactive)

        await model.toggle(active)

        #expect(harness.deliveries.calls.get() == [.toggleType(id: "t-1")])
        #expect(model.list.items.first?.isActive == false)
        let inactive = model.list.items[0]
        #expect(model.toggleQuestion(for: inactive).confirmTitle == .active)
    }

    @Test("every language needs a name of 2 to 50 characters starting with a letter or digit; the first failing one is shown")
    func validation() async {
        let harness = await DeliveryHarness(.company)
        let model = harness.typeForm()
        model.setName("Parcel", for: .english)
        #expect(model.error == nil)

        await model.save()

        #expect(model.language == .arabic)
        #expect(model.error == .key(.deliveryTypeNameRequired, ["Arabic"]))
        #expect(model.check.firstInvalidField == .name)
        #expect(harness.deliveries.calls.get().isEmpty)

        model.setName("ط", for: .arabic)
        #expect(model.error == .key(.deliveryTypeNameMin))
        model.setName("-طرد", for: .arabic)
        #expect(model.error == .key(.deliveryTypeNameFormat))
        model.setName("123", for: .arabic)
        #expect(model.error == .key(.deliveryTypeNameFormat))
        model.setName("طرد 2_كبير", for: .arabic)
        #expect(model.error == nil)
        model.setName(String(repeating: "a", count: 60), for: .hindi)
        #expect(model.name(for: .hindi).count == 50)
    }

    @Test("a new type is created with its trimmed names; a renamed type keeps its id")
    func save() async {
        let harness = await DeliveryHarness(.company)
        let model = harness.typeForm()
        model.setName(" Parcel ", for: .english)
        model.setName("طرد", for: .arabic)
        model.setName("पार्सल", for: .hindi)
        model.setName("پارسل", for: .urdu)

        await model.save()

        #expect(harness.deliveries.calls.get() == [.createType(["en": "Parcel", "ar": "طرد", "hi": "पार्सल", "ur": "پارسل"])])
        #expect(model.isSaved)
        #expect(harness.menu.successText == .key(.deliveryTypeSaved))

        let edit = harness.typeForm(DeliveryType(id: "t-1", titles: ["en": "Parcel", "ar": "طرد", "hi": "पार्सल", "ur": "پارسل"]))
        #expect(edit.isEditing)
        #expect(edit.saveTitle == .update)
        harness.deliveries.changeOutcome.set(.failure(MenuSample.refusal(409, "Already exists.")))
        await edit.save()
        #expect(!edit.isSaved)
        #expect(harness.menu.errorText == .verbatim("Already exists."))
        #expect(harness.deliveries.calls.get().last == .updateType(id: "t-1", titles: ["en": "Parcel", "ar": "طرد", "hi": "पार्सल", "ur": "پارسل"]))
    }
}
