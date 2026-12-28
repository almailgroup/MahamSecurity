import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
private func filledNewForm(_ harness: EmployeeHarness) async -> EmployeeFormModel {
    let model = harness.form()
    await model.start()
    await fill(model)
    return model
}

@MainActor
private func fill(_ model: EmployeeFormModel) async {
    model.name = "Ali Hassan"
    model.email = "ali@company.org"
    model.password = "Strong1~pass"
    model.selectEmployeeType(id: "t-1")
    model.selectGender(.male)
    model.setDateOfBirth(HomeSample.date("1990-05-01T00:00:00Z"))
    model.setJoinDate(HomeSample.date("2023-11-15T09:00:00Z"))
    model.addressLine = "Block 4"
    await model.selectCountry(id: "c-kw", for: .permanent)
    await model.selectState(id: "st-1", for: .permanent)
    model.selectCity(id: "ci-1", for: .permanent)
    model.selectNationality(id: "c-in")
    model.selectSite(id: "s-1")
    await model.selectLeavePolicy(id: "p-1")
    model.civilID = "123456789012"
    model.setCivilIDExpiry(HomeSample.date("2030-01-01T00:00:00Z"))
}

@MainActor
@Suite("Employees: the form")
struct EmployeeFormTests {
    @Test("a new employee is sent in the server's keys once every rule passes")
    func create() async {
        let harness = await EmployeeHarness(.company)
        let model = await filledNewForm(harness)
        #expect(model.phase == .loaded && model.hasLoadedOptions)
        #expect(model.missingPrerequisites.isEmpty)
        // Only active types and sites are offered; the switch starts with the company's
        // setting.
        #expect(harness.employees.typeFilters.get() == [1])
        #expect(model.activeSites.map(\.id) == ["s-1"])
        #expect(model.assetReturnEnabled)
        #expect(model.canSave)

        model.employeeNumber = "emp-7 x"
        model.toggleWeekOff(5)
        model.toggleWeekOff(6)
        model.height = "175.5cm"
        await model.save()

        let draft = harness.employees.created.get().first
        #expect(draft?.name == "Ali Hassan" && draft?.email == "ali@company.org" && draft?.mobile == "")
        #expect(draft?.password == "Strong1~pass" && draft?.gender == .male)
        #expect(draft?.dateOfBirth == "1990-05-01" && draft?.joinDate == "2023-11-15")
        #expect(draft?.employeeNumber == "emp-7x" && draft?.height == "175.5")
        #expect(draft?.country == "Kuwait" && draft?.countryID == "c-kw")
        #expect(draft?.state == "Hawalli" && draft?.stateID == "st-1" && draft?.city == "Salmiya" && draft?.cityID == "ci-1")
        #expect(draft?.nationalityID == "c-in" && draft?.siteID == "s-1" && draft?.leavePolicyID == "p-1")
        #expect(draft?.civilID == "123456789012" && draft?.civilIDExpiry == "2030-01-01")
        #expect(draft?.passportNumber == nil && draft?.weekOffDays == [5, 6] && draft?.assetReturnEnabled == true)
        #expect(harness.menu.successText == .key(.employeeCreatedSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("an early tap on Create shows every missing field, goes to the first and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form()
        await model.start()
        #expect(model.isSaveAvailable && !model.canSave)
        #expect(model.error(for: .name) == nil && model.error(for: .gender) == nil)

        await model.save()

        #expect(harness.employees.created.get().isEmpty)
        #expect(model.check.showsAllErrors && model.check.firstInvalidField == .name)
        #expect(model.error(for: .name) != nil && model.error(for: .password) != nil)
        #expect(model.showsMobileOrEmailMessage && model.showsCivilIDOrPassportMessage)
        // The company's only type and only active site are chosen already.
        #expect(model.error(for: .employeeType) == nil && model.error(for: .site) == nil)
        #expect(model.error(for: .gender) == .key(.selectGender))
        #expect(model.error(for: .dateOfBirth) == .key(.pleaseSelectDate))
        // Kuwait is there already; its state is not.
        #expect(model.error(for: .places) == .key(.pleaseSelectState))
        #expect(model.error(for: .nationality) == .key(.selectNationality))
        #expect(model.error(for: .leavePolicy) == .key(.errorExtraInputRequired))
        // Today is the join date already.
        #expect(model.error(for: .joinDate) == nil)

        await fill(model)
        #expect(model.error(for: .places) == nil && model.error(for: .leavePolicy) == nil)
        await model.save()

        #expect(harness.employees.created.get().count == 1)
    }

    @Test("with several types and sites to choose from, an early tap asks for both")
    func createAsksForTypeAndSite() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.types.set(EmployeeSample.types + [EmployeeType(id: "t-3", title: "Driver", isActive: 1)])
        harness.employees.siteList.set(.success(EmployeeSample.sites + [EmployeeSiteOption(id: "s-3", name: "Tower C", isActive: 1)]))
        let model = harness.form()
        await model.start()

        await model.save()

        #expect(model.error(for: .employeeType) == .key(.selectEmployeeType))
        #expect(model.error(for: .site) == .key(.pleaseSelectSite))
        model.selectEmployeeType(id: "t-3")
        model.selectSite(id: "s-3")
        #expect(model.error(for: .employeeType) == nil && model.error(for: .site) == nil)
    }

    @Test("a new employee joins today and lives in Kuwait, with Kuwait's states ready")
    func presets() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form()
        #expect(model.dayText(model.joinDate) == "2023-11-15")

        await model.start()

        #expect(model.permanent.countryID == "c-kw" && model.permanent.countryName == "Kuwait")
        #expect(model.permanent.states?.map(\.id) == ["st-1", "st-2"])
        #expect(model.canChooseState(.permanent))
        // The present address is optional and stays empty.
        #expect(!model.present.hasCountry)
        let draft = model.makeDraft(documents: [], photoPath: nil)
        #expect(draft.joinDate == "2023-11-15" && draft.country == "Kuwait" && draft.countryID == "c-kw")
    }

    @Test("a new employee's optional fields start folded; a change starts open; a message keeps them open")
    func optionalFold() async {
        let harness = await EmployeeHarness(.company)
        let model = await filledNewForm(harness)
        #expect(!model.showsOptional)
        // None of the folded fields is one the server needs.
        #expect(EmployeeFormModel.optionalFields.isDisjoint(with: [.name, .password, .gender, .dateOfBirth, .joinDate, .address, .places, .employeeType, .site, .leavePolicy]))

        model.toggleOptional()
        #expect(model.showsOptional)
        model.toggleOptional()
        #expect(!model.showsOptional)

        // A wrong weight opens the fold, which cannot be closed over the message.
        model.weight = "501"
        #expect(model.showsOptional)
        model.toggleOptional()
        #expect(model.showsOptional)
        model.weight = "80"
        #expect(!model.showsOptional)

        let change = harness.form(.edit(employeeID: "g-1"))
        #expect(change.showsOptional)
    }

    @Test("an early tap on Create goes to the first missing required field before any folded one")
    func requiredFieldsComeFirst() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form()
        await model.start()
        model.weight = "501"

        await model.save()

        #expect(model.check.firstInvalidField == .name)
        #expect(model.showsOptional)
        let fields = EmployeeFormModel.Field.allCases
        let lastRequired = fields.lastIndex { !EmployeeFormModel.optionalFields.contains($0) } ?? 0
        let firstOptional = fields.firstIndex { EmployeeFormModel.optionalFields.contains($0) } ?? 0
        #expect(lastRequired < firstOptional)
    }

    @Test("without Kuwait in the list the country waits to be chosen; a change keeps the employee's own values")
    func presetsOnlyWhereKnown() async {
        let harness = await EmployeeHarness(.company)
        harness.profiles.countries.set([NationalityOption(id: "c-in", name: "India", nationality: "Indian")])
        let model = harness.form()
        await model.start()
        #expect(!model.permanent.hasCountry)

        let change = harness.form(.edit(employeeID: "g-1"))
        #expect(change.joinDate == nil)
        await change.start()
        #expect(change.dayText(change.joinDate) == "2023-01-10")
    }

    @Test("the field rules are the server's")
    func rules() async {
        let harness = await EmployeeHarness(.company)
        let model = await filledNewForm(harness)
        #expect(model.error(for: .name) == nil)

        model.name = "Ali J. Hassan"
        #expect(model.error(for: .name) == .key(.nameLettersOnly))
        for name in PersonNameSamples.accepted {
            model.name = name
            #expect(model.error(for: .name) == nil, "\(name)")
        }
        for name in PersonNameSamples.refused {
            model.name = name
            #expect(model.error(for: .name) == .key(.nameLettersOnly), "\(name)")
        }
        model.name = "علي حسن"
        #expect(model.error(for: .name) == nil)
        model.email = "ali@company"
        #expect(model.error(for: .email) == .key(.emailInvalid) && !model.canSave)
        model.email = ""
        #expect(model.showsMobileOrEmailMessage && !model.canSave)
        model.mobileNumber = "5551"
        #expect(model.error(for: .mobile) == .key(.errorMobileInvalidFormat))
        model.mobileNumber = "55512345"
        #expect(!model.showsMobileOrEmailMessage && model.canSave)
        model.weight = "501"
        #expect(model.error(for: .weight) == .key(.weightFormat))
        model.weight = "80"
        model.drivingLicence = "ab 12-3"
        #expect(model.drivingLicence == "AB12-3" && model.error(for: .drivingLicence) == nil)
        model.addressLine = "B"
        #expect(model.error(for: .address) == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.addressLine = "B4"
        model.notes = String(repeating: "n", count: 300)
        #expect(model.notes.count == EmployeeRules.notesLimit)
        model.passportNumber = "ab12"
        #expect(model.error(for: .passportNumber) == .key(.passportNumberMin))
        model.passportNumber = "ab123"
        #expect(model.passportNumber == "AB123")
        #expect(model.error(for: .passportExpiry) == nil && model.failure(of: .passportExpiry) == .key(.passportExpiryRequired))
        #expect(!model.canSave)
        model.setPassportExpiry(HomeSample.date("2031-01-01T00:00:00Z"))
        #expect(model.canSave)
        model.civilID = ""
        model.passportNumber = ""
        #expect(model.showsCivilIDOrPassportMessage && !model.canSave)
    }

    @Test("a sixth day off is refused, as the server allows five")
    func weekOffLimit() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form()
        for day in 0...5 {
            model.toggleWeekOff(day)
        }
        #expect(model.weekOffDays == [0, 1, 2, 3, 4])
        #expect(harness.menu.errorText == .key(.weekOffDaysMax))
        model.toggleWeekOff(0)
        #expect(model.weekOffDays == [1, 2, 3, 4])
    }

    @Test("a country without states needs no state or city, and sends none")
    func countryWithoutStates() async {
        let harness = await EmployeeHarness(.company)
        let model = await filledNewForm(harness)
        await model.selectCountry(id: "c-in", for: .permanent)
        #expect(model.permanent.stateText == .key(.thisCountryHasNoState))
        #expect(model.permanent.cityText == .key(.thisStateHasNoCity))
        #expect(model.canSave)
        let draft = model.makeDraft(documents: [], photoPath: nil)
        #expect(draft.country == "India" && draft.state == nil && draft.stateID == nil && draft.cityID == nil)

        await model.selectCountry(id: "c-kw", for: .permanent)
        #expect(!model.canSave)
        await model.selectState(id: "st-2", for: .permanent)
        #expect(model.permanent.cityText == .key(.thisStateHasNoCity) && model.canSave)
    }

    @Test("the present address follows the permanent one while the switch is on")
    func sameAsPermanent() async {
        let harness = await EmployeeHarness(.company)
        let model = await filledNewForm(harness)
        model.setSameAsPermanent(true)
        #expect(model.present.line == "Block 4" && model.present.cityName == "Salmiya")
        model.presentAddressLine = "Ignored"
        #expect(model.present.line == "Block 4")
        let draft = model.makeDraft(documents: [], photoPath: nil)
        #expect(draft.presentAddress == EmployeePresentAddress(
            fullAddress: "Block 4", country: "Kuwait", state: "Hawalli", city: "Salmiya",
            countryID: "c-kw", stateID: "st-1", cityID: "ci-1"
        ))
        model.setSameAsPermanent(false)
        model.presentAddressLine = "Flat 2"
        #expect(model.present.line == "Flat 2" && model.present.countryName == "Kuwait")
    }

    @Test("the company must have a type, a policy and an active site first")
    func prerequisites() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.types.set([EmployeeType(id: "t-2", title: "Old", isActive: 2)])
        harness.employees.policies.set([])
        harness.employees.siteList.set(.success([EmployeeSiteOption(id: "s-2", name: "Closed", isActive: 2)]))
        let model = harness.form()
        #expect(model.missingPrerequisites.isEmpty)
        await model.start()
        #expect(model.missingPrerequisites == [.guardPrerequisiteAddEmployeeType, .guardPrerequisiteAddLeavePolicy, .guardPrerequisiteAddSite])
        #expect(model.prerequisiteIntro == .guardPrerequisiteBannerIntro && !model.canSave)
    }

    @Test("staff need employee_add to add and employee_update to change")
    func access() async {
        #expect((await EmployeeHarness(.companyRole, permissions: [.employeeAdd])).form().canUse)
        #expect(!(await EmployeeHarness(.companyRole, permissions: [.employeeAdd])).form(.edit(employeeID: "g-1")).canUse)
        #expect((await EmployeeHarness(.companyRole, permissions: [.employeeUpdate])).form(.edit(employeeID: "g-1")).canUse)
        #expect(!(await EmployeeHarness(.siteSupervisor)).form().canUse)
    }

    @Test("a change opens on the stored employee and keeps the personal details as they are")
    func editPopulates() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form(.edit(employeeID: "g-1"))
        await model.start()
        #expect(model.name == "Ali Hassan" && model.mobileNumber == "55512345" && model.mobileCountry.dialCode == "965")
        #expect(model.gender == .male && model.locksPersonalDetails && !model.showsSiteField)
        #expect(model.employeeTypeTitle == "Security Guard" && model.leavePolicyTitle == "Standard")
        #expect(model.nationalityTitle == "Indian" && model.weekOffDays == [5, 6])
        #expect(model.permanent.stateID == "st-1" && model.permanent.cities?.map(\.id) == ["ci-1"])
        #expect(model.sameAsPermanent)
        #expect(!model.hasChanges && model.canSave)
        model.selectGender(.female)
        #expect(model.gender == .male)

        // Nothing changed: the form closes as saved without a request.
        await model.save()
        #expect(harness.employees.updated.get().isEmpty)
        #expect(harness.menu.successText == .key(.employeeUpdatedSuccessfully))
    }

    @Test("a change sends the employee number and clears a document taken out")
    func editSends() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form(.edit(employeeID: "g-1"))
        await model.start()
        model.employeeNumber = ""
        #expect(model.error(for: .employeeNumber) == .key(.errorExtraInputRequired) && !model.canSave)
        model.employeeNumber = "EMP000124"
        model.passportNumber = "AB12345"
        model.setPassportExpiry(HomeSample.date("2031-01-01T00:00:00Z"))
        model.civilID = ""
        model.removeStoredDocument(at: 0)
        #expect(model.hasChanges && model.canSave)
        await model.save()
        let draft = harness.employees.updated.get().first
        #expect(draft?.employeeNumber == "EMP000124" && draft?.password == nil)
        #expect(draft?.civilID == nil && draft?.passportNumber == "AB12345" && draft?.passportExpiry == "2031-01-01")
        #expect(draft?.removedDocumentIDs == ["d-1"] && draft?.siteID == "s-1" && draft?.leavePolicyID == "p-1")
    }

    @Test("an employee without a site who is given one has a change to save")
    func editGivesSite() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.detailOutcome.set(.success(EmployeeSample.employee(siteID: nil)))
        let model = harness.form(.edit(employeeID: "g-1"))
        await model.start()
        #expect(model.showsSiteField)
        #expect(!model.hasChanges)

        model.selectSite(id: "s-1")

        #expect(model.hasChanges && model.canSave)
        await model.save()
        #expect(harness.employees.updated.get().first?.siteID == "s-1")
    }

    @Test("an employee whose site is switched off cannot be changed")
    func inactiveSite() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.detailOutcome.set(.success(EmployeeSample.employee(siteID: "s-2")))
        let model = harness.form(.edit(employeeID: "g-1"))
        await model.start()
        #expect(model.missingPrerequisites == [.guardPrerequisiteInactiveSite])
        #expect(model.prerequisiteFooter == .guardPrerequisiteBannerFooterEdit && !model.canSave)
    }

    @Test("a changed policy is checked, previewed and confirmed before the form takes it")
    func leavePolicyChange() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form(.edit(employeeID: "g-1"))
        await model.start()

        harness.employees.changeCheck.set(LeavePolicyChangeCheck(canChange: false, reason: "guard.leave_policy_change_blocked_pending"))
        await model.selectLeavePolicy(id: "p-2")
        #expect(harness.menu.errorText == .key(.cannotChangeLeavePolicy))
        #expect(model.policyChange == nil && model.leavePolicyID == "p-1")

        harness.employees.changeCheck.set(LeavePolicyChangeCheck(canChange: true))
        await model.selectLeavePolicy(id: "p-2")
        let change = model.policyChange
        #expect(change?.currentRows.map(\.remainingOfTotal) == ["25 / 30", "10 / 10"])
        #expect(change?.allocations.map(\.code) == ["AL"] && change?.days(for: "AL") == "35")
        #expect(change?.removedRows.map(\.code) == ["SL"])
        change?.setDays("400", for: "AL")
        #expect(change?.daysError(for: "AL") == .key(.pleaseEnterAValueLessThanTheMaximumNumberOf) && change?.canConfirm == false)
        // "Confirm" stays tappable: it brings the wrong number into view and sends nothing.
        #expect(change?.isConfirmAvailable == true)
        await change?.confirm()
        #expect(change?.check.firstInvalidField == "AL" && change?.isConfirmed == false)
        change?.setDays("12.5.1", for: "AL")
        #expect(change?.days(for: "AL") == "12.51" && change?.canConfirm == true)
        change?.setDays("20", for: "AL")
        await change?.confirm()
        #expect(change?.isConfirmed == true)
        model.finishPolicyChange()
        #expect(model.leavePolicyID == "p-2" && model.policyChange == nil)
        #expect(harness.employees.calls.get().last == .confirm(
            employee: "g-1", policy: "p-2", overrides: [LeaveBalanceOverride(leaveCode: "AL", allocatedDays: 20)]
        ))
        #expect(harness.changes.revision == 1)
    }

    @Test("a picture without a face is refused; files keep to six")
    func pictureAndFiles() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form()
        harness.faces.hasFace.set(false)
        await model.choosePhoto(Data([1, 2, 3]))
        #expect(model.pickedPhoto == nil)
        #expect(harness.menu.errorText == .key(.faceNotDetectedPleaseUploadAProfileWithYourFace))
        harness.faces.hasFace.set(true)
        await model.choosePhoto(Data([1, 2, 3]))
        #expect(model.pickedPhoto == Data([1, 2, 3]))

        let files = (1...7).map { PickedFile(fileName: "f\($0).pdf", contentType: "application/pdf", data: Data([1])) }
        model.addFiles(files + [PickedFile(fileName: "a.doc", contentType: "application/msword", data: Data([1]))])
        #expect(model.newFiles.count == 6 && model.remainingFiles == 0)
        #expect(model.addFilesRefusal() == FilePickRules.countLimit(6))
    }

    @Test("the picture and the files are stored before the employee is saved")
    func uploads() async {
        let harness = await EmployeeHarness(.company)
        let model = await filledNewForm(harness)
        await model.choosePhoto(Data([9]))
        model.addFiles([PickedFile(fileName: "id.pdf", contentType: "application/pdf", data: Data([1, 2]))])
        harness.uploads.outcome.set(.success(UploadedFile(key: "stored/key.bin")))
        await model.save()
        #expect(harness.uploads.requests.get().map(\.folder) == ["document", "profile"])
        let draft = harness.employees.created.get().first
        #expect(draft?.profileImage == "stored/key.bin")
        #expect(draft?.newDocuments == [TaskFileUpload(path: "stored/key.bin", name: "id.pdf", size: 2, type: "document")])

        harness.uploads.outcome.set(.failure(.noConnection))
        let second = await filledNewForm(harness)
        second.addFiles([PickedFile(fileName: "id.pdf", contentType: "application/pdf", data: Data([1]))])
        await second.save()
        #expect(harness.employees.created.get().count == 1)
        #expect(harness.menu.errorText == .key(.somethingWentWrongInUploadingDocumentPleaseTryAgain))
    }

    @Test("the date pickers keep the Flutter ranges, and still show a stored date outside them")
    func dateRanges() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.form()
        await model.start()
        let calendar = model.calendar
        let today = calendar.startOfDay(for: harness.time.now)
        func day(_ date: Date) -> DateComponents { calendar.dateComponents([.year, .month, .day], from: date) }
        let year = calendar.component(.year, from: today)

        #expect(day(model.birthRange.lowerBound) == DateComponents(year: 1950, month: 1, day: 1))
        #expect(model.birthRange.upperBound == calendar.date(byAdding: .year, value: -18, to: today))
        #expect(model.suggestedDate(in: model.birthRange, isBirthday: true) == model.birthRange.upperBound)
        #expect(day(model.joinRange.upperBound) == DateComponents(year: year + 5, month: 12, day: 31))
        let expiry = model.expiryRange(including: nil)
        #expect(expiry.lowerBound == today)
        #expect(expiry.upperBound == calendar.date(byAdding: .year, value: 20, to: today))
        #expect(model.suggestedDate(in: expiry, isBirthday: false) == harness.time.now)

        let lapsed = calendar.date(byAdding: .year, value: -1, to: today) ?? today
        #expect(model.expiryRange(including: lapsed).lowerBound == lapsed)
        model.setDateOfBirth(today)
        #expect(model.birthRange.upperBound == today)
    }
}

@MainActor
@Suite("Employee types")
struct EmployeeTypeTests {
    @Test("the list follows the role's permissions and searches in lower case")
    func list() async {
        let owner = await EmployeeHarness(.company)
        let model = owner.types()
        #expect(model.canView && model.canAdd && model.canUpdate && model.canDelete)
        let card = model.card(for: EmployeeSample.types[0])
        #expect(card.showsToggle && card.showsEdit && card.showsDelete && card.toggleTitle == .inActive)

        await model.start()
        await model.search(" GUARD ")
        await model.selectStatus(.inactive)
        #expect(owner.employees.typeQueries.get() == [
            EmployeeTypeQuery(), EmployeeTypeQuery(search: "guard"), EmployeeTypeQuery(search: "guard", activeStatus: 2),
        ])

        let reader = await EmployeeHarness(.companyRole, permissions: [.employeeTypeList])
        let readerModel = reader.types()
        #expect(readerModel.canView && !readerModel.canAdd)
        #expect(!readerModel.card(for: EmployeeSample.types[0]).hasActions)
        #expect(!(await EmployeeHarness(.siteSupervisor)).types().canView)
    }

    @Test("switching and deleting change the row in place")
    func actions() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.typePages.set([1: .success(EmployeeTypePage(types: EmployeeSample.types, total: 2))])
        let model = harness.types()
        await model.start()
        #expect(model.toggleQuestion(for: EmployeeSample.types[0]) == ActiveToggleQuestion(
            title: .inactiveEmployeeTypeTitle, message: .areYouSureWantToInactiveEmployeeTypeDesc, confirmTitle: .inActive
        ))
        await model.toggle(EmployeeSample.types[0])
        #expect(model.list.items.first?.isActive == 2)
        await model.delete(EmployeeSample.types[1])
        #expect(model.list.items.map(\.id) == ["t-1"])
        #expect(harness.menu.successText == .key(.employeeTypeDeletedSuccessfully))
        model.renamed(EmployeeSample.types[0], to: "Guard")
        #expect(model.list.items.first?.title == "Guard")
        #expect(harness.employees.calls.get() == [.toggleType("t-1"), .deleteType("t-2")])
    }

    @Test("the name keeps letters of any alphabet and needs 5 to 50 of them")
    func form() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.typeForm()
        #expect(model.screenTitle == .createEmployeeType && !model.canSave)
        // "Create" on an empty name says the name is needed and sends nothing.
        #expect(model.isSaveAvailable && model.titleError == nil)
        await model.save()
        #expect(model.titleError == .key(.errorExtraInputRequired) && model.check.firstInvalidField == .title)
        #expect(harness.employees.calls.get().isEmpty)
        model.title = "Guard 1!"
        #expect(model.title == "Guard ")
        #expect(model.titleError == nil && model.canSave)
        model.title = "Gua"
        #expect(model.titleError == .key(.minimumMinlengthCharactersRequired, ["5"]) && !model.canSave)
        model.title = "حارس أمن"
        #expect(model.canSave)
        await model.save()
        #expect(harness.employees.calls.get() == [.createType("حارس أمن")])
        #expect(model.isSaved && harness.menu.successText == .key(.employeeTypeCreatedSuccessfully))

        let edit = harness.typeForm(EmployeeSample.types[0])
        #expect(edit.title == "Security Guard" && edit.saveTitle == .update)
        edit.title = " Night Guard "
        await edit.save()
        #expect(harness.employees.calls.get().last == .updateType(id: "t-1", title: "Night Guard"))
        #expect(edit.savedTitle == "Night Guard")
    }
}
