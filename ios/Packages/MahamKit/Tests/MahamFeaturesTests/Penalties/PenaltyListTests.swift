import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Penalties: the list")
struct PenaltyListTests {
    @Test("who sees the list, the tabs, the add button, the export and the review")
    func rules() async {
        let owner = await PenaltyHarness(.company).list()
        #expect(owner.canView && owner.showsTabs && owner.canAdd && owner.canReview)

        let staff = await PenaltyHarness(.companyRole, permissions: [.penaltyList]).list()
        #expect(staff.canView && !staff.canAdd && !staff.canReview && !staff.canOpen)
        let reviewer = await PenaltyHarness(.companyRole, permissions: [.penaltyList, .penaltyAdd, .penaltyReview, .penaltyView]).list()
        #expect(reviewer.canAdd && reviewer.canReview && reviewer.canOpen)
        #expect(!(await PenaltyHarness(.companyRole).list()).canView)

        let supervisor = await PenaltyHarness(.siteSupervisor).list()
        #expect(supervisor.canView && supervisor.showsTabs && supervisor.canAdd && !supervisor.canReview)
        await supervisor.selectWorkforce(.siteSupervisors)
        #expect(!supervisor.canAdd)

        let guardModel = await PenaltyHarness(.guard).list()
        #expect(guardModel.canView && !guardModel.showsTabs && !guardModel.canAdd && !guardModel.canReview && guardModel.canOpen)
    }

    @Test("a guard's list sends no workforce and has no export")
    func guardList() async {
        let harness = await PenaltyHarness(.guard)
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty()], total: 1))])
        let model = harness.list()

        await model.start()

        #expect(harness.penalties.queries.get() == [PenaltyQuery()])
        #expect(!model.canExport)
        #expect(harness.penalties.countRequests.get().isEmpty)
    }

    @Test("the owner's tabs read their counts; a site supervisor's come from the dashboard")
    func badges() async {
        let owner = await PenaltyHarness(.company)
        let model = owner.list()
        await model.start()
        #expect(owner.penalties.queries.get() == [PenaltyQuery(workforce: .employees)])
        #expect(Set(owner.penalties.countRequests.get()) == [.employees, .siteSupervisors])
        #expect(model.badge(for: .employees) == 3)
        #expect(model.badge(for: .siteSupervisors) == 1)

        let supervisor = await PenaltyHarness(.siteSupervisor)
        supervisor.menu.dashboard.outcome.set(.success(DashboardSummary([.pendingPenalties: 4, .pendingPenaltiesSiteSupervisors: 2])))
        let supervisorModel = supervisor.list()
        await supervisorModel.start()
        #expect(supervisor.penalties.countRequests.get().isEmpty)
        #expect(supervisorModel.badge(for: .employees) == 4)
        #expect(supervisorModel.badge(for: .siteSupervisors) == 2)
    }

    @Test("the site supervisors' tab drops the site supervisor filter and lists that workforce")
    func workforce() async throws {
        let harness = await PenaltyHarness(.company)
        let model = harness.list()
        await model.start()
        var draft = model.makeFilterDraft()
        #expect(draft.showsSiteFilters && draft.showsSiteSupervisorFilter)
        draft.status = .pending
        draft.selectSite(SiteOption(id: "s-1", name: "Tower A"))
        draft.selectSiteSupervisor(PenaltyPerson(id: "ss-1", name: "Omar"))
        await model.apply(draft)
        #expect(harness.penalties.queries.get().last == PenaltyQuery(status: .pending, siteID: "s-1", siteSupervisorID: "ss-1", workforce: .employees))

        await model.selectWorkforce(.siteSupervisors)

        #expect(model.filters.siteSupervisor == nil)
        #expect(harness.penalties.queries.get().last == PenaltyQuery(status: .pending, siteID: "s-1", workforce: .siteSupervisors))
        #expect(!model.makeFilterDraft().showsSiteSupervisorFilter)
        #expect(model.addWorkforce == .siteSupervisors)
    }

    @Test("a new site in the filter drops the site supervisor; staff without the site lists get no site filter")
    func filterDraft() async {
        let harness = await PenaltyHarness(.company)
        var draft = harness.list().makeFilterDraft()
        draft.selectSite(SiteOption(id: "s-1"))
        draft.selectSiteSupervisor(PenaltyPerson(id: "ss-1"))
        draft.selectSite(SiteOption(id: "s-1"))
        #expect(draft.siteSupervisor?.id == "ss-1")
        draft.selectSite(SiteOption(id: "s-2"))
        #expect(draft.siteSupervisor == nil)

        let staff = await PenaltyHarness(.companyRole, permissions: [.penaltyList])
        var staffDraft = staff.list().makeFilterDraft()
        #expect(!staffDraft.showsSiteFilters && !staffDraft.showsSiteSupervisorFilter)
        staffDraft.selectSite(SiteOption(id: "s-1"))
        #expect(staffDraft.selection.site == nil)
        let allowed = await PenaltyHarness(.companyRole, permissions: [.penaltyList, .siteSupervisorList])
        #expect(allowed.list().makeFilterDraft().showsSiteFilters)
    }

    @Test("an approval reads the penalty again and updates its row; a list filtered to pending loses it")
    func approve() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty()], total: 1))])
        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty(status: .approved, companyAmount: 10)))
        let model = harness.list()
        await model.start()

        await model.approve(PenaltySample.penalty(), amount: 10)

        #expect(harness.penalties.calls.get() == [.approve(id: "p-1", amount: 10)])
        #expect(model.list.items.first?.isApproved == true)
        #expect(harness.menu.successText == .key(.penaltyApprovedSuccessfully))
        let card = model.card(for: model.list.items[0], languageCode: "en")
        #expect(card.approvedAmountText == "10")
        #expect(card.showsRevoke && !card.showsReview)

        var draft = model.makeFilterDraft()
        draft.status = .pending
        await model.apply(draft)
        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty(status: .rejected)))
        await model.reject(PenaltySample.penalty(), reason: "Wrong")
        #expect(model.list.items.isEmpty)
    }

    @Test("a failed decision leaves the row and says why")
    func failedDecision() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty()], total: 1))])
        harness.penalties.callOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Salary released"))))
        let model = harness.list()
        await model.start()

        await model.reject(PenaltySample.penalty(), reason: "Wrong")

        #expect(model.list.items.first?.isPending == true)
        #expect(harness.menu.errorText == .verbatim("Salary released"))
        #expect(harness.penalties.detailRequests.get().isEmpty)
    }

    @Test("a penalty decided on its own screen changes its row when the list shows again")
    func reappeared() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty()], total: 1))])
        let model = harness.list()
        await model.start()

        harness.changes.record(PenaltySample.penalty(status: .revoked))
        await model.reappeared()

        #expect(model.list.items.first?.isRevoked == true)
    }

    @Test("a row opens the penalty for those who may view it")
    func open() async {
        let harness = await PenaltyHarness(.companyRole, permissions: [.penaltyList])
        harness.list().open(PenaltySample.penalty())
        #expect(harness.pushed.isEmpty)

        let owner = await PenaltyHarness(.company)
        owner.list().open(PenaltySample.penalty())
        #expect(owner.pushed == [.penalty(PenaltySample.penalty())])
    }

    @Test("the export sends the list's filters and offers the file")
    func export() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty()], total: 1))])
        let model = harness.list()
        await model.start()

        await model.export(.pdf)

        #expect(harness.penalties.exports.get() == [PenaltyQuery(workforce: .employees)])
        #expect(harness.files.saved.get().first?.name.hasPrefix("penalties-list-") == true)
        #expect(model.exportedFile != nil)
    }

    @Test("the card shows the person, the amounts with a dash until approved, and the company's days")
    func card() async {
        let model = await PenaltyHarness(.siteSupervisor).list()
        let card = model.card(for: PenaltySample.penalty(), languageCode: "ar")
        #expect(card.personName == "Sara")
        #expect(card.siteName == "Tower A")
        #expect(card.optionName == "تأخير")
        #expect(card.amountText == "12.5")
        #expect(card.approvedAmountText == "\u{2014}")
        #expect(card.dateText == "14 Nov 2023")
        #expect(card.createdText == "14 Nov 2023")
        #expect(card.statusTitle == .penaltyStatusPending)
        #expect(!card.showsReview)
    }
}

@MainActor
@Suite("Penalties: the decisions")
struct PenaltyDecisionTests {
    @Test("the approval starts on the raised amount and checks the range")
    func approval() {
        var draft = PenaltyApprovalDraft(penalty: PenaltySample.penalty(amount: 5))
        #expect(draft.amount == "5")
        draft.setAmount("12.345")
        #expect(draft.amount == "5")
        draft.setAmount("")
        #expect(draft.amountError == nil)
        #expect(draft.validate() == nil)
        #expect(draft.amountError == .key(.required))
        #expect(draft.check.firstInvalidField == .amount)
        draft.setAmount("100000")
        #expect(draft.validate() == nil)
        #expect(draft.amountError == .key(.penaltyAmountRangeError))
        draft.setAmount("7.5")
        #expect(draft.validate() == 7.5)
        #expect(PenaltyApprovalDraft(penalty: PenaltySample.penalty(amount: nil)).amount == "0")
    }

    @Test("the rejection needs a reason")
    func rejection() {
        var draft = PenaltyRejectionDraft()
        #expect(draft.validate() == nil)
        #expect(draft.reasonError == .key(.rejectionReasonEmptyError))
        #expect(draft.check.firstInvalidField == .reason)
        draft.reason = "  Wrong person "
        #expect(draft.validate() == "Wrong person")
    }

    @Test("a penalty that decides its day asks what happens to the attendance")
    func revokeDayFinal() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.list().makeRevokeModel(for: PenaltySample.penalty(status: .approved, isDayFinal: true, hasPrevious: true))
        #expect(model.requiresAttendance && !model.approvesOnly)
        #expect(model.submitTitle == .revoke)
        model.reason = "Mistake"
        var done = await model.submit()
        #expect(!done)
        #expect(model.attendanceError == .key(.attendanceActionRequired))
        #expect(model.check.firstInvalidField == .attendance)

        model.choose(.keepPrevious)
        done = await model.submit()
        #expect(done)
        #expect(harness.penalties.calls.get() == [.revoke(id: "p-1", reason: "Mistake", attendance: .keepPrevious)])
        #expect(harness.menu.successText == .key(.penaltyRevokedSuccessfully))
    }

    @Test("an ordinary penalty revokes with the reason only, which needs a Latin letter")
    func revokePlain() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.list().makeRevokeModel(for: PenaltySample.penalty(status: .approved))
        #expect(!model.requiresAttendance)
        model.choose(.approve)
        #expect(model.attendance == nil)
        model.reason = "خطأ"
        var done = await model.submit()
        #expect(!done)
        #expect(model.reasonError == .key(.revokeReasonInvalid))
        #expect(model.check.firstInvalidField == .reason)
        model.reason = " Wrong "
        done = await model.submit()
        #expect(done)
        #expect(harness.penalties.calls.get() == [.revoke(id: "p-1", reason: "Wrong", attendance: nil)])
    }

    @Test("without an earlier final action the day can only be approved, and the earlier action is named")
    func revokeApproveOnly() async {
        let harness = await PenaltyHarness(.company)
        var penalty = PenaltySample.penalty(status: .approved, isDayFinal: true, hasPrevious: false)
        penalty.previousDayFinalRejectionActionType = 3
        penalty.previousDayFinalPenaltyAmount = 2
        let model = harness.list().makeRevokeModel(for: penalty)
        #expect(model.approvesOnly)
        #expect(model.attendance == .approve)
        #expect(model.question == .attendanceApproveOnlyQuestion)
        #expect(model.previousActionLabel == .key(.attendanceApprovalActionRejectedPenaltyAmount, ["2"]))
    }
}

@MainActor
@Suite("Penalties: one penalty")
struct PenaltyDetailsTests {
    @Test("the details read the penalty again and find the place of its position")
    func load() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty(status: .pending)))
        let model = harness.details()

        await model.loadIfNeeded()

        #expect(harness.penalties.detailRequests.get() == ["p-1"])
        #expect(model.place == .found(AttendanceSample.fullAddress))
        #expect(model.mobile == "+96550000000")
        #expect(model.createdText == "14 Nov 2023, 09:30 AM")
        #expect(model.showsReview && !model.showsRevoke)

        harness.addresses.answer.set(nil)
        var moved = PenaltySample.penalty(status: .pending)
        moved.latitude = 29.5
        moved.longitude = 48
        harness.penalties.detailOutcome.set(.success(moved))
        await model.load()
        #expect(model.place == .found("29.5, 48"))
    }

    @Test("only reviewers decide, and a revoked penalty says who revoked it")
    func rules() async {
        let supervisor = await PenaltyHarness(.siteSupervisor)
        #expect(!supervisor.details().showsReview)
        let staff = await PenaltyHarness(.companyRole, permissions: [.penaltyView])
        #expect(staff.details().canView && !staff.details().showsReview)
        #expect(!(await PenaltyHarness(.companyRole)).details().canView)

        var revoked = PenaltySample.penalty(status: .revoked, companyAmount: 10)
        revoked.actionByName = "Owner"
        revoked.revokeReason = "Mistake"
        let owner = await PenaltyHarness(.company)
        let model = owner.details(revoked)
        #expect(!model.showsRevoke && !model.showsReview)
        #expect(model.approvedAmountText == "10")
        #expect(model.revocation?.by == "Owner")
        #expect(model.revocation?.reason == "Mistake")
        #expect(model.revocation?.at == "\u{2014}")
    }

    @Test("a decision on the details is recorded for the list")
    func decide() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty(status: .approved, companyAmount: 12.5)))
        let model = harness.details()

        await model.approve(amount: 12.5)

        #expect(model.penalty.isApproved)
        #expect(harness.changes.revision == 1)
        #expect(model.showsRevoke)
    }
}

@MainActor
@Suite("Penalties: the add form")
struct PenaltyFormTests {
    @Test("the owner chooses the workforce and sends no place; a site supervisor raises against employees")
    func whom() async {
        let owner = await PenaltyHarness(.company)
        let model = owner.form(.siteSupervisors)
        await model.start()
        #expect(model.choosesWorkforce && !model.requiresLocation)
        #expect(model.workforce == .siteSupervisors)
        #expect(model.location == .notNeeded)
        #expect(owner.location.asks.isEmpty)

        let supervisor = await PenaltyHarness(.siteSupervisor)
        let supervisorModel = supervisor.form(.siteSupervisors)
        #expect(!supervisorModel.choosesWorkforce && supervisorModel.requiresLocation)
        #expect(supervisorModel.workforce == .employees)
        supervisorModel.selectWorkforce(.siteSupervisors)
        #expect(supervisorModel.workforce == .employees)
    }

    @Test("the person waits for the site, and a new site or workforce starts again")
    func order() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.form()
        #expect(model.personPicker == nil)
        #expect(model.personRefusal == .key(.pleaseSelectSiteFirst))
        model.selectPerson(PenaltyPickerChoice(id: "g-1", label: "Sara", name: "Sara"))
        #expect(model.person == nil)

        model.selectSite(PenaltyPickerChoice(id: "s-1", label: "Tower A", name: "Tower A"))
        #expect(model.personPicker == .person(.employees, siteID: "s-1", checksPermission: true))
        model.selectPerson(PenaltyPickerChoice(id: "g-1", label: "Sara", name: "Sara"))
        model.selectSite(PenaltyPickerChoice(id: "s-1", label: "Tower A", name: "Tower A"))
        #expect(model.person?.id == "g-1")
        model.selectSite(PenaltyPickerChoice(id: "s-2", label: "Tower B", name: "Tower B"))
        #expect(model.person == nil)

        model.selectWorkforce(.siteSupervisors)
        #expect(model.site == nil)
        #expect(model.isSiteSupervisorSubject)
    }

    @Test("the day runs from the first of last month to today in the company's time")
    func dates() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.form()
        #expect(model.dateText == "2023-11-15")
        #expect(model.clock.dayText(model.dateRange.lowerBound) == "2023-10-01")
        model.setDate(HomeSample.date("2023-01-01T12:00:00Z"))
        #expect(model.dateText == "2023-10-01")
        model.setDate(HomeSample.date("2023-11-12T12:00:00Z"))
        #expect(model.dateText == "2023-11-12")
    }

    @Test("the fields are checked in order, and a missing place stops the penalty")
    func validation() async {
        let harness = await PenaltyHarness(.companyRole, permissions: [.penaltyAdd])
        harness.location.status = .refused
        let model = harness.form()
        await model.start()
        #expect(model.location == .denied)

        #expect(model.siteError == nil && model.commentsError == nil)
        await model.submit()
        #expect(model.siteError == .key(.pleaseSelectSite))
        #expect(model.personError == .key(.penaltyPleaseSelectGuard))
        #expect(model.optionError == .key(.penaltyPleaseSelectOption))
        #expect(model.amountError == .key(.penaltyPleaseEnterAmount))
        #expect(model.commentsError == .key(.penaltyPleaseEnterComments))
        #expect(model.check.firstInvalidField == .site)

        model.selectSite(PenaltyPickerChoice(id: "s-1", label: "Tower A", name: "Tower A"))
        model.selectPerson(PenaltyPickerChoice(id: "g-1", label: "Sara", name: "Sara"))
        model.selectOption(id: "o-1")
        #expect(model.amount == "5.00")
        model.comments = "Slept"
        await model.submit()
        #expect(harness.menu.errorText == .key(.locationRequired))
        #expect(harness.penalties.created.get().isEmpty)
    }

    @Test("the penalty sends the person, the kind, the site, the day, the place and the uploaded pictures")
    func submit() async throws {
        let harness = await PenaltyHarness(.siteSupervisor)
        harness.uploads.outcome.set(.success(UploadedFile(key: "image/1_a.jpg")))
        let model = harness.form()
        await model.start()
        model.selectSite(PenaltyPickerChoice(id: "s-1", label: "Tower A", name: "Tower A"))
        model.selectPerson(PenaltyPickerChoice(id: "g-1", label: "Sara (s@x.com)", name: "Sara"))
        model.selectOption(id: "o-2")
        #expect(model.amount.isEmpty)
        model.setAmount("7.5")
        model.comments = "  Left the post  "
        model.addFiles([PickedFile(fileName: "a.jpg", contentType: "image/jpeg", data: Data([1, 2])), PickedFile(fileName: "b.pdf", contentType: "application/pdf", data: Data([1]))])
        #expect(model.files.count == 1)
        #expect(harness.menu.errorText == .key(.filesUnsupportedTypeDesc))

        await model.submit()

        let draft = try #require(harness.penalties.created.get().last)
        #expect(draft == PenaltyDraft(
            personID: "g-1",
            workforce: .employees,
            siteID: "s-1",
            optionID: "o-2",
            amount: 7.5,
            comments: "Left the post",
            date: "2023-11-15",
            latitude: AttendanceSample.atSite.latitude,
            longitude: AttendanceSample.atSite.longitude,
            attachments: [PenaltyAttachment(path: "image/1_a.jpg", name: "a.jpg", size: 2, type: "image/jpeg")]
        ))
        #expect(harness.uploads.requests.get().map(\.folder) == ["image"])
        #expect(model.isFinished)
        #expect(harness.menu.successText == .key(.penaltyAddedSuccessfully))
    }
}

@MainActor
@Suite("Penalties: the pickers")
struct PenaltyPickerTests {
    @Test("the site picker loads every active site, then searches after a pause")
    func sites() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.picker(.site)
        await model.start()
        #expect(model.choices.map(\.id) == ["site-1", "site-2"])
        #expect(model.choices.first?.name == "Tower A")
        #expect(model.title == .sitesManagement)

        await model.search("tow")
        #expect(harness.penalties.siteSearches.get() == [nil, "tow"])
    }

    @Test("the person picker names whom it lists, and a failed load lists nobody")
    func people() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.picker(.person(.siteSupervisors, siteID: "s-1", checksPermission: false))
        await model.start()
        #expect(model.title == .siteSupervisorList)
        #expect(model.choices == [PenaltyPickerChoice(id: "g-1", label: "Sara (s@x.com)", name: "Sara")])
        #expect(harness.penalties.peopleRequests.get() == ["8|s-1|-|false"])

        harness.penalties.people.set(.failure(.noConnection))
        await model.search("x")
        #expect(model.choices.isEmpty)
        #expect(harness.menu.errorText == nil)
    }
}

@MainActor
@Suite("Penalties: the options")
struct PenaltyOptionTests {
    @Test("staff need the list, add and update keys; locked options only open read-only")
    func rules() async {
        let staff = await PenaltyHarness(.companyRole, permissions: [.penaltyOptionList])
        let model = staff.options()
        #expect(model.canView && !model.canAdd && !model.canUpdate)
        let card = model.card(for: PenaltySample.options[0], languageCode: "en")
        #expect(!card.showsToggle && !card.showsEdit && card.showsViewDetails)

        let owner = await PenaltyHarness(.company)
        let ownerModel = owner.options()
        let open = ownerModel.card(for: PenaltySample.options[0], languageCode: "ar")
        #expect(open.title == "تأخير")
        #expect(open.amountText == "5.00")
        #expect(open.showsToggle && open.showsEdit)
        let locked = ownerModel.card(for: PenaltySample.options[1], languageCode: "en")
        #expect(locked.amountText == "\u{2014}")
        #expect(!locked.showsToggle && !locked.showsEdit)

        ownerModel.edit(PenaltySample.options[1])
        ownerModel.open(PenaltySample.options[0])
        ownerModel.add()
        #expect(owner.pushed == [
            .penaltyOptionForm(PenaltyOptionFormArguments(option: PenaltySample.options[1], isReadOnly: true)),
            .penaltyOptionForm(PenaltyOptionFormArguments(option: PenaltySample.options[0], isReadOnly: true)),
            .penaltyOptionForm(PenaltyOptionFormArguments(option: nil, isReadOnly: false)),
        ])
    }

    @Test("the status filter and the switch")
    func toggle() async {
        let harness = await PenaltyHarness(.company)
        harness.penalties.optionPages.set([1: .success(PenaltyOptionPage(options: PenaltySample.options, total: 2))])
        let model = harness.options()
        await model.start()
        await model.selectStatus(.inactive)
        #expect(harness.penalties.optionQueries.get().last == PenaltyOptionQuery(activeStatus: 2))
        #expect(model.toggleQuestion(for: PenaltySample.options[0]).confirmTitle == .inActive)

        await model.toggle(PenaltySample.options[0])
        await model.toggle(PenaltySample.options[1])

        #expect(harness.penalties.calls.get() == [.toggleOption("o-1")])
        #expect(model.list.items.first?.isActive == 2)
    }

    @Test("every language needs a title of 2 to 150 characters; the first that fails is shown")
    func titles() async {
        let harness = await PenaltyHarness(.company)
        let model = harness.optionForm()
        #expect(model.screenTitle == .addPenaltyOption)
        #expect(model.titleError == nil)
        model.setTitle("L", for: .english)
        #expect(model.titleError == .key(.penaltyOptionNameMinLength, ["English"]))
        model.setTitle("Late", for: .english)
        model.setTitle(String(repeating: "a", count: 151), for: .hindi)

        await model.save()

        #expect(model.language == .arabic)
        #expect(model.titleError == .key(.penaltyOptionNameRequired, ["Arabic"]))
        #expect(model.check.firstInvalidField == .title)
        #expect(harness.penalties.savedOptions.get().isEmpty)
        model.language = .hindi
        #expect(model.titleError == .key(.penaltyOptionNameMaxLength, ["Hindi"]))
    }

    @Test("an option saves its four titles and its amount, then goes back")
    func save() async throws {
        let harness = await PenaltyHarness(.company)
        harness.navigation.push(.penaltyOptions)
        harness.navigation.push(.penaltyOptionForm(PenaltyOptionFormArguments(option: nil, isReadOnly: false)))
        let model = harness.optionForm()
        for (language, title) in [(AppLanguage.english, " Late "), (.arabic, "تأخير"), (.hindi, "देर"), (.urdu, "تاخیر")] {
            model.setTitle(title, for: language)
        }
        model.setAmount("0")
        #expect(model.amountError == nil)
        await model.save()
        #expect(model.amountError == .key(.penaltyEnterValidPositiveAmount))
        #expect(model.check.firstInvalidField == .amount)

        model.setAmount("2.5")
        await model.save()

        let draft = try #require(harness.penalties.savedOptions.get().last)
        #expect(draft == PenaltyOptionDraft(titles: ["en": "Late", "ar": "تأخير", "hi": "देर", "ur": "تاخیر"], amount: 2.5))
        #expect(harness.optionChanges.revision == 1)
        #expect(harness.pushed == [.penaltyOptions])
        #expect(harness.menu.successText == .key(.penaltyOptionCreatedSuccessfully))
    }

    @Test("a change keeps the option's id; a locked or read-only option cannot be changed")
    func edit() async throws {
        let harness = await PenaltyHarness(.companyRole, permissions: [.penaltyOptionList, .penaltyOptionUpdate])
        let option = PenaltyOption(id: "o-9", title: LocalizedText(["en": "Late", "ar": "تأخير", "hi": "देर", "ur": "تاخیر"]), amount: 5)
        let model = harness.optionForm(option)
        #expect(model.isEditMode && model.canUse)
        #expect(model.amount == "5")
        await model.save()
        #expect(harness.penalties.savedOptions.get().last?.id == "o-9")
        #expect(harness.menu.successText == .key(.penaltyOptionUpdatedSuccessfully))

        let locked = harness.optionForm(PenaltySample.options[1])
        #expect(locked.isViewMode && locked.screenTitle == .viewPenaltyOption)
        locked.setTitle("Changed", for: .english)
        #expect(locked.title(for: .english) == "Others")
        let readOnly = harness.optionForm(option, readOnly: true)
        #expect(readOnly.isViewMode && readOnly.canUse)

        let adder = await PenaltyHarness(.companyRole, permissions: [.penaltyOptionList])
        #expect(!adder.optionForm().canUse)
    }
}
