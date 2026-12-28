import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Visitors: the form")
struct VisitorFormTests {
    /// A form filled in as far as every rule asks.
    private func filled(_ model: VisitorFormModel) {
        model.setName("Sara Ahmed")
        model.setMobile("55512345")
        model.selectPurpose(.meeting)
        model.setCivilID("123456789012")
        model.addImage([VisitorSample.photo()], to: .civilID)
        model.setNotes("Meeting at reception")
    }

    @Test("only a guard registers a visitor; the new form starts empty and invalid")
    func access() async {
        let owner = await VisitorHarness(.company)
        #expect(!owner.form(.add(siteID: "s-1")).canUse)

        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        #expect(model.canUse)
        #expect(!model.isEditing)
        #expect(model.titleKey == .addVisitorEntry)
        #expect(model.saveTitle == .create)
        #expect(model.showsContactWarning)
        #expect(model.showsDocumentWarning)
        #expect(!model.canSave)
    }

    @Test("a filled form can be saved")
    func filledForm() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))

        filled(model)

        #expect(!model.showsContactWarning)
        #expect(!model.showsDocumentWarning)
        #expect(model.isValid)
        #expect(model.canSave)
    }

    @Test("the name keeps letters, marks, spaces and hyphens, never a hyphen first, and must have a letter")
    func name() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))

        model.setName("Sara2 Al-Sabah.")
        #expect(model.name == "Sara Al-Sabah")
        #expect(model.nameError == nil)

        for accepted in PersonNameSamples.accepted {
            model.setName(accepted)
            #expect(model.nameError == nil, "\(accepted)")
        }
        for refused in ["-Ali", " -Ali", "---"] {
            model.setName(refused)
            #expect(model.nameError == .key(LKey("errorInvalidFullName")), "\(refused)")
            #expect(!model.isValid)
        }
        // Digits and apostrophes cannot be typed.
        model.setName("Ali2")
        #expect(model.name == "Ali")
        model.setName("O'Brien")
        #expect(model.name == "OBrien")
        model.setName("")
        #expect(model.nameError == .key(LKey("errorExtraInputRequired")))
    }

    @Test("a mobile number or an email address is needed; each is checked once typed, without a required message")
    func contact() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        filled(model)
        model.setMobile("")

        #expect(model.showsContactWarning)
        #expect(model.mobileError == nil)
        #expect(!model.isValid)

        model.setEmail("sara@x.com")
        #expect(!model.showsContactWarning)
        #expect(model.isValid)

        model.setMobile("5551a")
        #expect(model.mobile == "5551")
        #expect(model.mobileError == .key(LKey("errorMobileInvalidFormat")))
        #expect(!model.isValid)

        model.setMobile("55512345")
        model.setEmail("sara@x")
        #expect(model.emailError == .key(LKey("errorEmailAddressInvalidFormat")))
        #expect(!model.isValid)

        model.setEmail("")
        #expect(model.emailError == nil)
        #expect(model.isValid)
    }

    @Test("Other asks for a reason of two characters or more; another purpose drops it")
    func purpose() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        filled(model)

        model.selectPurpose(.other)
        #expect(model.showsReason)
        #expect(!model.isValid)
        model.setReason("A")
        #expect(model.reasonError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.setReason("Courier")
        #expect(model.reasonError == nil)
        #expect(model.isValid)

        model.selectPurpose(.delivery)
        #expect(!model.showsReason)
        #expect(model.reason.isEmpty)
    }

    @Test("a new entry needs notes of two characters or more, as the server asks")
    func notesOnAdd() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        #expect(model.notesAreRequired)
        filled(model)
        #expect(model.notesError == nil)

        model.setNotes("")
        #expect(model.notesError == .key(.pleaseEnterNotes))
        #expect(!model.isValid)
        #expect(!model.canSave)
        model.setNotes("   ")
        #expect(model.notesError == .key(.pleaseEnterNotes))
        model.setNotes(" A ")
        #expect(model.notesError == .key(.minimum2CharacterRequired))
        #expect(!model.canSave)
        model.setNotes("Ok")
        #expect(model.notesError == nil)
        #expect(model.canSave)

        model.setNotes(String(repeating: "x", count: 300))
        #expect(model.notes.count == VisitorFormModel.notesLimit)
    }

    @Test("a change may leave the notes empty; filled notes still need two characters")
    func notesOnEdit() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.edit(VisitorSample.visitor(), fromDetails: false))
        #expect(!model.notesAreRequired)

        model.setNotes("")
        #expect(model.notesError == nil)
        #expect(model.isValid)
        model.setNotes("A")
        #expect(model.notesError == .key(.minimum2CharacterRequired))
        #expect(!model.isValid)
        model.setNotes("Ab")
        #expect(model.isValid)
    }

    @Test("a civil ID has twelve digits and needs one or two pictures; a passport number seven to ten characters")
    func documents() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        model.setName("Sara")
        model.setMobile("55512345")
        model.selectPurpose(.visitor)
        model.setNotes("Delivery for the office")

        model.setCivilID("12a3456789012345")
        #expect(model.civilID == "123456789012")
        model.setCivilID("1234")
        #expect(model.civilIDError == .key(.invalidCivilIdLength))
        #expect(model.showsDocumentWarning)
        model.setCivilID("123456789012")
        #expect(model.civilIDError == nil)
        #expect(model.showsImages(of: .civilID))
        #expect(model.imagesWarningText(of: .civilID) == .key(.civilIdDocumentImageRequired))
        #expect(!model.isValid)

        model.addImage([VisitorSample.photo("a.jpg")], to: .civilID)
        model.addImage([VisitorSample.photo("b.jpg")], to: .civilID)
        #expect(model.imageRefusal(of: .civilID) == .key(.maxCivilIdImagesLimit))
        model.addImage([VisitorSample.photo("c.jpg")], to: .civilID)
        #expect(model.imageCount(of: .civilID) == 2)
        #expect(model.isValid)

        model.setPassportNumber("ab-12")
        #expect(model.passportNumber == "AB12")
        #expect(model.passportError == .key(.minimumMinlengthCharactersRequired, ["7"]))
        #expect(model.imagesWarningText(of: .passport) == .key(.passportDocumentImageRequired))
        #expect(!model.isValid)
        model.setPassportNumber("")
        #expect(model.isValid)
    }

    @Test("a passport number takes seven to ten letters and digits, without hyphens or spaces")
    func passportCharacters() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        filled(model)

        model.setPassportNumber("ab 12-3456")
        #expect(model.passportNumber == "AB123456")
        #expect(model.passportError == nil)
        model.addImage([VisitorSample.photo("p.jpg")], to: .passport)
        #expect(model.isValid)

        model.setPassportNumber("AB1234567890")
        #expect(model.passportError == .key(.maximumMaxlengthCharactersOnlyAllowed, ["10"]))
        #expect(!model.isValid)
        model.setPassportNumber("ÄB12345")
        #expect(model.passportNumber == "B12345")
        #expect(!model.isValid)
    }

    @Test("a stored passport number with a hyphen or a space is refused when it would be sent again")
    func storedPassport() async {
        let harness = await VisitorHarness(.guard)
        for stored in ["AB-12345", "AB 12345"] {
            let visitor = VisitorSample.visitor(passportNumber: stored, passportImages: [VisitorFile(fileURL: "document/p.jpg")])
            let model = harness.form(.edit(visitor, fromDetails: false))
            #expect(!model.isValid)

            await model.save()

            #expect(harness.visitors.updated.get().isEmpty)
            #expect(model.passportError == .key(.passportNumberFormat))
            #expect(model.check.firstInvalidField == .passport)
        }
    }

    @Test("a civil ID has exactly twelve digits, also a stored one sent again")
    func storedCivilID() async {
        let harness = await VisitorHarness(.guard)
        for stored in ["1234567890123", "12345678901A", "1234-5678-90"] {
            let model = harness.form(.edit(VisitorSample.visitor(civilID: stored), fromDetails: false))
            #expect(model.civilIDError == .key(.invalidCivilIdLength), "\(stored)")
            #expect(!model.isValid)
            await model.save()
            #expect(harness.visitors.updated.get().isEmpty)
            #expect(model.check.firstInvalidField == .civilID)
        }

        let valid = harness.form(.edit(VisitorSample.visitor(civilID: " 123456789012 "), fromDetails: false))
        #expect(valid.civilIDError == nil)
        #expect(valid.isValid)
    }

    @Test("each number goes with one or two pictures, stored ones counted, never more")
    func storedPictures() async throws {
        let harness = await VisitorHarness(.guard)
        let three = [
            VisitorFile(fileURL: "document/c1.jpg"), VisitorFile(fileURL: "document/c2.jpg"), VisitorFile(fileURL: "document/c3.jpg"),
        ]
        let model = harness.form(.edit(VisitorSample.visitor(civilImages: three), fromDetails: false))
        #expect(model.imageCount(of: .civilID) == 3)
        #expect(model.imagesWarningText(of: .civilID) == .key(.maxCivilIdImagesLimit))
        #expect(model.imageRefusal(of: .civilID) == .key(.maxCivilIdImagesLimit))
        #expect(!model.isValid)

        await model.save()
        #expect(harness.visitors.updated.get().isEmpty)
        #expect(model.check.firstInvalidField == .civilID)

        model.removeStoredImage(at: 2, of: .civilID)
        #expect(model.imagesWarningText(of: .civilID) == nil)
        #expect(model.imageRefusal(of: .civilID) == .key(.maxCivilIdImagesLimit))
        #expect(model.isValid)
        await model.save()
        let sent = try #require(harness.visitors.updated.get().first)
        #expect(sent.civilIDImages?.count == 2)

        // One stored picture leaves room for one new one only.
        let one = harness.form(.edit(VisitorSample.visitor(), fromDetails: false))
        one.addImage([VisitorSample.photo("a.jpg")], to: .civilID)
        one.addImage([VisitorSample.photo("b.jpg")], to: .civilID)
        #expect(one.imageCount(of: .civilID) == 2)

        let passport = harness.form(.edit(VisitorSample.visitor(
            civilID: nil, passportNumber: "A1234567", civilImages: [], passportImages: three
        ), fromDetails: false))
        #expect(passport.imagesWarningText(of: .passport) == .key(.maxPassportImagesLimit))
        #expect(!passport.isValid)
    }

    @Test("vehicles need a number and a photo each, without repeats; Add Vehicle marks what is missing")
    func vehicles() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        filled(model)

        model.setHasVehicle(true)
        #expect(model.vehicles.count == 1)
        #expect(!model.isValid)
        let first = model.vehicles[0]

        model.addVehicle()
        #expect(model.showsVehicleErrors)
        #expect(model.vehicles.count == 1)
        #expect(model.vehicleNoError(model.vehicles[0]) == .key(.pleaseEnterVehicleNumber))
        #expect(model.isMissingImage(model.vehicles[0]))

        model.setVehicleNo("ab 12-x", for: first.id)
        #expect(model.vehicles[0].vehicleNo == "AB12-X")
        await model.setVehicleImage([VisitorSample.photo()], for: first.id)
        model.addVehicle()
        #expect(!model.showsVehicleErrors)
        #expect(model.vehicles.count == 2)

        let second = model.vehicles[1]
        model.setVehicleNo("ab12-x", for: second.id)
        #expect(model.isDuplicate(model.vehicles[1]))
        #expect(model.vehicleNoError(model.vehicles[1]) == .key(.sameVehicleNoNotAllowed))
        model.removeVehicle(id: second.id)
        #expect(model.vehicles.count == 1)
        #expect(!model.canRemoveVehicles)
        #expect(model.isValid)

        model.setHasVehicle(false)
        #expect(model.isValid)
    }

    @Test("a vehicle photo fills in the number read from it, or says none was found")
    func plateReading() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        model.setHasVehicle(true)
        let id = model.vehicles[0].id

        harness.recognizer.lines.set([
            RecognizedTextLine(text: "KA53", left: 10, top: 10, width: 40, height: 20),
            RecognizedTextLine(text: "J2497", left: 12, top: 32, width: 45, height: 20),
        ])
        await model.setVehicleImage([VisitorSample.photo()], for: id)
        #expect(model.vehicles[0].vehicleNo == "KA53J2497")
        #expect(model.vehicles[0].hasImage)
        #expect(harness.menu.successText == .key(.vehicleNumberDetected, ["KA53J2497"]))

        harness.recognizer.lines.set([])
        await model.setVehicleImage([VisitorSample.photo("b.jpg")], for: id)
        #expect(model.vehicles[0].vehicleNo == "KA53J2497")
        #expect(harness.menu.errorText == .key(.vehicleNumberNotDetected))
        #expect(model.readingPlateVehicleID == nil)
    }

    @Test("a new visitor's pictures are stored, then the entry is sent for the site, and the list hears of it")
    func create() async throws {
        let harness = await VisitorHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/stored.jpg")))
        let model = harness.form(.add(siteID: "s-1"))
        harness.navigation.push(.visitorLog)
        harness.navigation.push(.visitorForm(.add(siteID: "s-1")))
        filled(model)
        model.setEmail("sara@x.com")
        model.setNotes("  Gate 2 ")
        model.setHasVehicle(true)
        model.setVehicleNo("AB12", for: model.vehicles[0].id)
        await model.setVehicleImage([VisitorSample.photo("car.jpg")], for: model.vehicles[0].id)

        await model.save()

        #expect(harness.uploads.requests.get().map(\.folder) == ["document", "document"])
        let sent = try #require(harness.visitors.added.get().first)
        let stored = VisitorFile(fileURL: "document/stored.jpg", fileType: "image/jpeg", fileSize: 4)
        #expect(sent == VisitorRequest(
            site: "s-1",
            name: "Sara Ahmed",
            mobile: "+965 55512345",
            email: "sara@x.com",
            purpose: 2,
            notes: "Gate 2",
            civilID: "123456789012",
            hasVehicle: true,
            vehicles: [VisitorVehicleEntry(vehicleNo: "AB12", image: stored)],
            civilIDImages: [stored]
        ))
        #expect(harness.menu.successText == .key(.visitorEntrySuccess))
        #expect(harness.changes.revision == 1)
        #expect(harness.pushed == [.visitorLog])
    }

    @Test("Save on an empty form shows every message, marks the vehicles and points at the name")
    func saveShowsWhatIsMissing() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.add(siteID: "s-1"))
        model.setHasVehicle(true)
        #expect(model.isSaveAvailable)
        #expect(model.nameError == nil)
        #expect(model.purposeError == nil)

        await model.save()

        #expect(harness.visitors.added.get().isEmpty)
        #expect(model.nameError != nil)
        #expect(model.purposeError == .key(.pleaseSelectPurposeOfVisit))
        #expect(model.notesError == .key(.pleaseEnterNotes))
        #expect(model.showsVehicleErrors)
        #expect(model.check.firstInvalidField == .name)

        filled(model)
        await model.save()
        #expect(model.check.firstInvalidField == .vehicles)
        #expect(model.purposeError == nil)
        #expect(harness.visitors.added.get().isEmpty)
    }

    @Test("a changed visitor's check-out without its time is named under the field")
    func checkOutTimeMissing() async throws {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.edit(VisitorSample.visitor(checkOut: "2023-11-14T09:00:00Z"), fromDetails: false))
        let checkInDay = try #require(model.checkInDay)
        model.setCheckOutDay(checkInDay.addingTimeInterval(86_400))
        #expect(model.checkOutError == nil)

        await model.save()

        #expect(model.checkOutError == .key(.pleaseSelectTime))
        #expect(model.check.firstInvalidField == .checkOut)
        #expect(harness.visitors.updated.get().isEmpty)
    }

    @Test("opened by a check-out, the form starts with the check-out now, shows what is missing and saves both")
    func checkOutFromList() async throws {
        let harness = await VisitorHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/stored.jpg")))
        // A civil ID without pictures, in the list and in the details.
        let visitor = VisitorSample.visitor(civilImages: [])
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: visitor)))
        let model = harness.form(.edit(visitor, fromDetails: false, checkOut: harness.time.now))
        harness.navigation.push(.visitorLog)
        harness.navigation.push(.visitorForm(.edit(visitor, fromDetails: false, checkOut: harness.time.now)))
        await model.start()

        let clock = model.clock
        let checkOutDay = try #require(model.checkOutDay)
        #expect(clock.dayText(checkOutDay) == "2023-11-15")
        #expect(model.checkOutTime == harness.time.now)
        #expect(model.checkOutError == nil)
        #expect(model.imagesWarningText(of: .civilID) == .key(.civilIdDocumentImageRequired))
        #expect(!model.canSave)

        model.addImage([VisitorSample.photo()], to: .civilID)
        await model.save()

        let sent = try #require(harness.visitors.updated.get().first)
        #expect(sent.checkIn == "2023-11-14T09:30:00.000")
        #expect(sent.checkOut == "2023-11-15T01:13:00.000")
        #expect(sent.civilID == "123456789012")
        #expect(sent.civilIDImages == [VisitorFile(fileURL: "document/stored.jpg", fileType: "image/jpeg", fileSize: 4)])
        #expect(harness.menu.successText == .key(.visitorUpdatedSuccessfully))
        #expect(harness.changes.revision == 1)
        #expect(harness.pushed == [.visitorLog])

        // An ordinary change keeps the visitor's own check-out, here none.
        let plain = harness.form(.edit(visitor, fromDetails: false))
        #expect(plain.checkOutDay == nil)
        #expect(plain.checkOutTime == nil)
    }

    @Test("a failed upload stops the save and is shown")
    func uploadFailure() async {
        let harness = await VisitorHarness(.guard)
        harness.uploads.outcome.set(.failure(.noConnection))
        let model = harness.form(.add(siteID: "s-1"))
        filled(model)

        await model.save()

        #expect(harness.visitors.added.get().isEmpty)
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
        #expect(harness.changes.revision == 0)
    }

    @Test("a change starts from the visitor: the mobile's country, the times in the company's zone and the vehicles")
    func editStart() async throws {
        let harness = await VisitorHarness(.guard)
        let visitor = VisitorSample.visitor(
            mobile: "+91 9876543210",
            vehicles: [VisitorVehicle(vehicleNo: "KA53", imagePath: "document/car.jpg", imageID: "d-2")]
        )
        let model = harness.form(.edit(visitor, fromDetails: false))

        #expect(model.isEditing)
        #expect(model.titleKey == .updateVisitorEntry)
        #expect(model.country.dialCode == "91")
        #expect(model.mobile == "9876543210")
        #expect(model.hasVehicle)
        #expect(model.vehicles.map(\.existingID) == ["d-2"])
        #expect(model.vehicles[0].storedImage == VisitorFile(fileURL: "document/car.jpg"))
        let clock = model.clock
        let checkInDay = try #require(model.checkInDay)
        let checkInTime = try #require(model.checkInTime)
        #expect(clock.dayText(checkInDay) == "2023-11-14")
        #expect(clock.text(checkInTime, pattern: "HH:mm") == "09:30")
        #expect(model.checkOutDay == nil)
        #expect(model.isValid)
    }

    @Test("an older one-character single vehicle number does not stop the save and is not sent back")
    func legacyVehicleNoSaves() async throws {
        let harness = await VisitorHarness(.guard)
        var visitor = VisitorSample.visitor()
        visitor.vehicleNo = "A"
        let model = harness.form(.edit(visitor, fromDetails: false))

        #expect(model.isValid)
        #expect(model.canSave)

        await model.save()

        let sent = try #require(harness.visitors.updated.get().first)
        #expect(sent.visitorID == "v-1")
        #expect(sent.vehicleNo == nil)
        // The server's update ignores a top-level number, so the body leaves it out.
        #expect(sent.body["visitorId"] == .string("v-1"))
        #expect(sent.body["vehicleNo"] == nil)
        #expect(harness.menu.successText == .key(.visitorUpdatedSuccessfully))
    }

    @Test("a number stored without a space reads as no number")
    func storedMobileWithoutSpace() {
        let split = VisitorFormModel.splitMobile("+96555512345")
        #expect(split.number.isEmpty)
        #expect(split.country == .kuwait)
    }

    @Test("a new check-in day asks for its time again and drops the check-out; a check-out before it is refused")
    func times() async throws {
        let harness = await VisitorHarness(.guard)
        let visitor = VisitorSample.visitor(checkOut: "2023-11-14T09:00:00Z")
        let model = harness.form(.edit(visitor, fromDetails: false))
        let calendar = model.clock.calendar
        #expect(model.checkOutDay != nil && model.checkOutTime != nil)

        let checkInDay = try #require(model.checkInDay)
        let nextDay = try #require(calendar.date(byAdding: .day, value: 1, to: checkInDay))
        model.setCheckInDay(nextDay)
        #expect(model.checkInTime == nil)
        #expect(model.checkOutDay == nil && model.checkOutTime == nil)
        #expect(!model.canSave)

        model.setCheckInTime(model.suggestedTime(for: model.checkInDay))
        #expect(model.canSave)

        let before = try #require(calendar.date(byAdding: .day, value: -1, to: nextDay))
        model.setCheckOutDay(before)
        #expect(model.checkOutDay == nil)

        model.setCheckOutDay(nextDay)
        #expect(model.checkOutDay != nil)
        // A check-out needs its time as well.
        #expect(!model.canSave)
        model.setCheckOutTime(nextDay)
        #expect(model.canSave)
        #expect(model.checkInDayRange.lowerBound == calendar.startOfDay(for: HomeSample.date("2023-11-14T06:30:00Z")))
    }

    @Test("without a check-in day, the check-out asks for it first")
    func checkOutNeedsCheckIn() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.edit(VisitorSample.visitor(checkIn: nil), fromDetails: false))

        model.setCheckOutDay(Date(timeIntervalSince1970: 1_700_000_000))

        #expect(model.checkOutDay == nil)
        #expect(model.checkOutDayRange == nil)
        #expect(harness.menu.messages.current?.text == .key(.pleaseFirstSelectCheckInDate))
        #expect(!model.isValid)
    }

    @Test("a change sends the company's local times, the cleared civil ID with no pictures and the removed vehicles")
    func update() async throws {
        let harness = await VisitorHarness(.guard)
        let visitor = VisitorSample.visitor(
            checkOut: "2023-11-14T09:00:00Z",
            passportNumber: "A1234567",
            passportImages: [VisitorFile(fileURL: "document/p.jpg")],
            vehicles: [
                VisitorVehicle(vehicleNo: "AB1", imagePath: "document/a.jpg", imageID: "d-1"),
                VisitorVehicle(vehicleNo: "AB2", imagePath: "document/b.jpg", imageID: "d-2"),
            ]
        )
        let model = harness.form(.edit(visitor, fromDetails: true))
        harness.navigation.push(.visitorLog)
        harness.navigation.push(.visitorDetails(visitor))
        harness.navigation.push(.visitorForm(.edit(visitor, fromDetails: true)))
        model.setCivilID("")
        model.removeVehicle(id: model.vehicles[1].id)

        await model.save()

        let sent = try #require(harness.visitors.updated.get().first)
        #expect(sent.visitorID == "v-1")
        #expect(sent.checkIn == "2023-11-14T09:30:00.000")
        #expect(sent.checkOut == "2023-11-14T12:00:00.000")
        #expect(sent.civilID == "")
        #expect(sent.civilIDImages == [])
        #expect(sent.passportNumber == "A1234567")
        #expect(sent.passportImages == [VisitorFile(fileURL: "document/p.jpg")])
        #expect(sent.vehicles == [VisitorVehicleEntry(vehicleNo: "AB1", image: VisitorFile(fileURL: "document/a.jpg"))])
        #expect(sent.removedVehicleIDs == ["d-2"])
        #expect(sent.mobile == "+965 55512345")
        #expect(sent.reason == nil)
        #expect(harness.menu.successText == .key(.visitorUpdatedSuccessfully))
        // Saved from the details, the details close too.
        #expect(harness.pushed == [.visitorLog])
    }

    @Test("the populated record replaces the pictures and the vehicles, unless the user changed them")
    func populated() async {
        let harness = await VisitorHarness(.guard)
        let listed = VisitorSample.visitor(civilImages: [], vehicles: [VisitorVehicle(vehicleNo: "AB1", imageID: "d-1")])
        var full = listed
        full.civilIDImages = [VisitorFile(fileURL: "document/c.jpg")]
        full.vehicles = [VisitorVehicle(vehicleNo: "AB1", imagePath: "document/a.jpg", imageID: "d-1")]
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: full)))
        let model = harness.form(.edit(listed, fromDetails: false))
        #expect(model.vehicles[0].storedImage == nil)

        await model.start()

        #expect(harness.visitors.historyRequests.get() == ["v-1"])
        #expect(model.storedCivilIDImages == [VisitorFile(fileURL: "document/c.jpg")])
        #expect(model.vehicles[0].storedImage == VisitorFile(fileURL: "document/a.jpg"))

        let touched = harness.form(.edit(listed, fromDetails: false))
        touched.setHasVehicle(false)
        touched.apply(populated: full)
        #expect(touched.vehicles[0].storedImage == nil)
    }

    @Test("older records with one document field give their paths to the civil ID or the passport")
    func olderDocuments() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.form(.edit(VisitorSample.visitor(civilImages: []), fromDetails: false))
        let older = Visitor(
            id: "v-1",
            civilID: "123456789012",
            passportNumber: "A1234567",
            documentPaths: ["document/one.jpg", "65a0aaaaaaaaaaaaaaaaaaaa", "document/two.jpg"]
        )

        model.apply(populated: older)

        #expect(model.storedCivilIDImages == [VisitorFile(fileURL: "document/one.jpg")])
        #expect(model.storedPassportImages == [VisitorFile(fileURL: "document/two.jpg")])
    }
}
