import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Sites: the list")
struct SiteListTests {
    @Test("the owner gets every action, and the card reads the site's contact, day and address")
    func owner() async {
        let harness = await SiteHarness(.company)
        harness.sites.pages.set([1: .success(SitePage(sites: [SiteSample.site()], total: 1))])
        let model = harness.list()
        #expect(model.canView && model.canAdd && model.canViewDetails)

        await model.start()

        #expect(harness.sites.queries.get() == [SiteQuery()])
        let card = model.card(for: SiteSample.site())
        #expect(card.actions == [.toggleStatus, .edit, .changePassword, .delete])
        #expect(card.name == "Tower A" && card.isActive && card.opensDetails)
        #expect(card.mobile == "+965 55512345" && card.email == "a@site.com")
        // Added at midnight in Kuwait.
        #expect(card.addedOn == "2023-11-15")
        #expect(card.address == "Block 4, Street 2")
        #expect(card.statusTitle == .active && card.toggleTitle == .inActive)
    }

    @Test("staff get the actions of their permissions; the add button needs the list key too")
    func staff() async {
        let viewer = await SiteHarness(.companyRole, permissions: [.siteList])
        let viewerModel = viewer.list()
        #expect(viewerModel.canView && !viewerModel.canAdd && !viewerModel.canViewDetails)
        #expect(viewerModel.card(for: SiteSample.site()).actions.isEmpty)
        viewerModel.openDetails(SiteSample.site())
        #expect(viewer.pushed.isEmpty)

        let adder = await SiteHarness(.companyRole, permissions: [.siteAdd])
        #expect(!adder.list().canAdd && !adder.list().canView)

        let editor = await SiteHarness(.companyRole, permissions: [.siteList, .siteAdd, .siteView, .siteUpdate, .supervisorSiteChangesPassword])
        let editorModel = editor.list()
        #expect(editorModel.canAdd && editorModel.canViewDetails)
        #expect(editorModel.card(for: SiteSample.site()).actions == [.toggleStatus, .edit, .changePassword])
        #expect(!(await SiteHarness(.siteSupervisor)).list().canView)
    }

    @Test("the search is trimmed and lower-cased, and the status filter applies and clears")
    func filters() async {
        let harness = await SiteHarness(.company)
        let model = harness.list()

        await model.start()
        await model.search("  Tower ")
        await model.apply(.inactive)
        #expect(model.isFilterApplied)
        await model.clearFilters()

        #expect(harness.sites.queries.get() == [
            SiteQuery(),
            SiteQuery(search: "tower"),
            SiteQuery(search: "tower", activeStatus: 2),
            SiteQuery(search: "tower"),
        ])
        #expect(!model.isFilterApplied)
    }

    @Test("switching asks first and flips the row; deleting removes it and says so")
    func actions() async {
        let harness = await SiteHarness(.company)
        harness.sites.pages.set([1: .success(SitePage(sites: [SiteSample.site(), SiteSample.site("s-2")], total: 2))])
        let model = harness.list()
        await model.start()

        let question = model.question(for: .toggleStatus, on: SiteSample.site())
        #expect(question?.title == .key(.inactiveSite))
        #expect(question?.message == .format(.activeInactiveEmployeeDesc, [.key(.inActiveThisSite)]))
        #expect(question?.isDestructive == true)
        #expect(model.question(for: .toggleStatus, on: SiteSample.site(isActive: 2))?.title == .key(.activeSite))

        await model.perform(.toggleStatus, on: SiteSample.site())
        #expect(model.list.items.first?.isActive == 2)

        await model.perform(.delete, on: SiteSample.site("s-2"))
        #expect(model.list.items.map(\.id) == ["s-1"])
        #expect(harness.sites.calls.get() == [.toggle("s-1"), .delete("s-2")])
        #expect(harness.menu.successText == .key(.siteDeletedSuccessfully))
    }

    @Test("a failed action leaves the row and says why")
    func failure() async {
        let harness = await SiteHarness(.company)
        harness.sites.pages.set([1: .success(SitePage(sites: [SiteSample.site()], total: 1))])
        harness.sites.callOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Site has employees"))))
        let model = harness.list()
        await model.start()

        await model.perform(.delete, on: SiteSample.site())

        #expect(model.list.items.map(\.id) == ["s-1"])
        #expect(harness.menu.errorText != nil)
    }

    @Test("a site opens its details, its form, and the password gate")
    func opening() async {
        let harness = await SiteHarness(.company)
        let model = harness.list()

        model.openDetails(SiteSample.site())
        model.add()
        model.open(.edit, for: SiteSample.site())

        #expect(harness.pushed == [.siteDetails(SiteSample.site()), .siteForm(.add), .siteForm(.edit(SiteSample.site()))])
    }

    @Test("the list loads again once a site was saved above it")
    func reappeared() async {
        let harness = await SiteHarness(.company)
        let model = harness.list()
        await model.start()

        await model.reappeared()
        harness.changes.recordChange()
        await model.reappeared()

        #expect(harness.sites.queries.get().count == 2)
    }
}

@MainActor
@Suite("Sites: the form")
struct SiteFormTests {
    @Test("the name follows the server's rule: 2 to 50 letters, digits, spaces, _ or -")
    func nameRule() {
        #expect(SiteRules.nameError("") == .key(.errorExtraInputRequired))
        #expect(SiteRules.nameError("A") == .key(.minimum2CharacterRequired))
        #expect(SiteRules.nameError("Tower_A-2") == nil)
        #expect(SiteRules.nameError("برج الشمال") == nil)
        #expect(SiteRules.nameError("Tower #1") == .key(.pleaseEnterAValidInput))
        #expect(SiteRules.nameError(String(repeating: "a", count: 51)) == .key(.maximumMaxlengthCharactersOnlyAllowed, ["50"]))
    }

    @Test("the radius is kilometres from 0.001 to 100, typed as digits and one point")
    func radiusRule() {
        #expect(SiteRules.radiusError("") == .key(.errorExtraInputRequired))
        #expect(SiteRules.radiusError("0") == .key(.pleaseEnterAValidInput))
        #expect(SiteRules.radiusError("0.001") == nil)
        #expect(SiteRules.radiusError("100") == nil)
        #expect(SiteRules.radiusError("100.5") == .key(.pleaseEnterAValidInput))
        #expect(SiteRules.radiusInput("1.2.3km") == "1.23")
        #expect(SiteRules.radiusText(2) == "2")
        #expect(SiteRules.radiusText(0.5) == "0.5")
    }

    @Test("Create on an empty form names every field, the places and the position, and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await SiteHarness(.company)
        let model = harness.form()
        await model.start()
        #expect(model.isSaveAvailable)
        #expect(model.placesError == nil && model.error(for: .location) == nil)

        await model.save()

        #expect(model.error(for: .name) != nil)
        // Kuwait is chosen already; its state is what is missing.
        #expect(model.placesError == .key(.pleaseSelectState))
        #expect(model.error(for: .location) == .key(.pleaseSelectLocation))
        // The map is first on the screen, so the position is what the form points at.
        #expect(model.check.firstInvalidField == .location)
        #expect(harness.sites.created.get().isEmpty)

        await model.selectState(id: "st-1")
        #expect(model.placesError == .key(.pleaseSelectCity))
    }

    @Test("a new site is saved once every field, the address and the position are set")
    func create() async {
        let harness = await SiteHarness(.company)
        let model = harness.form()
        await model.start()
        #expect(model.phase == .loaded && !model.canSave)

        model.name = " Tower A "
        model.email = "a@site.com"
        model.mobileNumber = "55512345"
        model.password = "Secret#12"
        model.addressLine = "Block 4"
        model.radius = "0.5"
        await model.selectCountry(id: "c-kw")
        await model.selectState(id: "st-1")
        model.selectCity(id: "ci-1")
        #expect(!model.canSave)
        await model.setLocation(SiteLocationChoice(fullAddress: "Gate 2, Salmiya", latitude: 29.37, longitude: 47.97))
        #expect(model.canSave)

        await model.save()

        #expect(harness.sites.created.get() == [SiteDraft(
            name: "Tower A",
            email: "a@site.com",
            mobile: "+965 55512345",
            password: "Secret#12",
            address: "Block 4",
            country: "Kuwait",
            state: "Hawalli",
            city: "Salmiya",
            countryID: "c-kw",
            stateID: "st-1",
            cityID: "ci-1",
            latitude: 29.37,
            longitude: 47.97,
            displayAddress: "Gate 2, Salmiya",
            allowedRadius: 0.5
        )])
        #expect(harness.menu.successText == .key(.siteCreatedSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("a new site's address starts in Kuwait, with Kuwait's states ready; the radius stays empty")
    func presets() async {
        let harness = await SiteHarness(.company)
        let model = harness.form()
        await model.start()

        #expect(model.address.countryID == "c-kw" && model.address.countryName == "Kuwait")
        #expect(model.canChooseState)
        #expect(model.address.states?.map(\.id) == ["st-1", "st-2"])
        // Owner question 6 is open: no default radius.
        #expect(model.radius.isEmpty)
    }

    @Test("the pin fills an empty address line and replaces the preset country; what the person gave stays")
    func pinFillsAddress() async {
        let harness = await SiteHarness(.company)
        harness.profiles.countries.set([
            NationalityOption(id: "c-kw", name: "Kuwait", nationality: "Kuwaiti"),
            NationalityOption(id: "c-sa", name: "Saudi Arabia", nationality: "Saudi"),
        ])
        let model = harness.form()
        await model.start()
        #expect(model.address.countryID == "c-kw")

        await model.setLocation(SiteLocationChoice(fullAddress: "Tower B, Khobar", latitude: 26.2, longitude: 50.2, country: "Saudi Arabia"))

        #expect(model.addressLine == "Tower B, Khobar")
        #expect(model.address.countryID == "c-sa" && model.address.countryName == "Saudi Arabia")

        // The person's own line and country are kept when the pin moves.
        model.addressLine = "Block 4"
        await model.selectCountry(id: "c-kw")
        await model.setLocation(SiteLocationChoice(fullAddress: "Tower C, Dammam", latitude: 26.4, longitude: 50.1, country: "Saudi Arabia"))
        #expect(model.addressLine == "Block 4")
        #expect(model.address.countryID == "c-kw")
        #expect(model.location?.fullAddress == "Tower C, Dammam")
    }

    @Test("coordinates are not an address; an unknown country or a chosen state keeps the country")
    func pinWithoutAddress() async {
        let harness = await SiteHarness(.company)
        let model = harness.form()
        await model.start()

        await model.setLocation(SiteLocationChoice(fullAddress: "29.50000, 48.25000", latitude: 29.5, longitude: 48.25, country: "Atlantis"))
        #expect(model.addressLine.isEmpty)
        #expect(model.address.countryID == "c-kw")

        // A state chosen under the preset country accepts that country.
        await model.selectState(id: "st-1")
        await model.setLocation(SiteLocationChoice(fullAddress: "Gate 1, Delhi", latitude: 28.6, longitude: 77.2, country: "India"))
        #expect(model.address.countryID == "c-kw" && model.address.stateID == "st-1")

        let change = harness.form(.edit(SiteSample.site()))
        await change.start()
        await change.setLocation(SiteLocationChoice(fullAddress: "Somewhere", latitude: 29.1, longitude: 47.1, country: "India"))
        #expect(change.addressLine == "Block 4, Street 2")
        #expect(change.address.countryID == "c-kw")
    }

    @Test("the map hands the form the pin's country in English, found by its code")
    func pickerCountry() async {
        let harness = await SiteHarness(.company)
        harness.addresses.answer.set(PlaceAddress(name: "برج", locality: "الكويت", country: "الكويت", countryCode: "KW"))
        let model = harness.picker()

        await model.start()

        #expect(model.choice?.country == "Kuwait")
        #expect(PlaceAddress(country: "Kuwait").englishCountryName == "Kuwait")
    }

    @Test("without Kuwait in the list the country waits to be chosen")
    func presetOnlyWhereKnown() async {
        let harness = await SiteHarness(.company)
        harness.profiles.countries.set([NationalityOption(id: "c-in", name: "India", nationality: "Indian")])
        let model = harness.form()
        await model.start()
        #expect(!model.address.hasCountry)
    }

    @Test("a change opens on the row, finds the country, state and city by name, and sends no password")
    func edit() async {
        let harness = await SiteHarness(.company)
        let model = harness.form(.edit(SiteSample.site()))
        #expect(model.name == "Tower A" && model.radius == "0.5" && model.mobileNumber == "55512345")
        #expect(model.location == SiteLocationChoice(fullAddress: "Gate 2, Salmiya", latitude: 29.3763, longitude: 47.9776))

        await model.start()

        #expect(model.address.countryID == "c-kw")
        #expect(model.address.stateID == "st-1" && model.address.cityID == "ci-1")
        #expect(model.canSave && model.title == .editSite && model.saveTitle == .update)
        await model.save()
        let sent = harness.sites.updated.get()
        #expect(sent.map(\.id) == ["s-1"])
        #expect(sent.first?.draft.password == nil)
        #expect(sent.first?.draft.stateID == "st-1")
        #expect(harness.menu.successText == .key(.siteEditedSuccessfully))
    }

    @Test("messages show once a field was changed; a site without a position cannot be saved")
    func messages() async {
        let harness = await SiteHarness(.company)
        let model = harness.form(.edit(SiteSample.site(location: GeoPoint(longitude: 0, latitude: 0))))
        await model.start()
        #expect(model.location == nil && !model.canSave)
        #expect(model.error(for: .radius) == nil)

        model.radius = "500"
        model.email = "not-an-email"

        #expect(model.error(for: .radius) == .key(.pleaseEnterAValidInput))
        #expect(model.error(for: .email) != nil)
        #expect(model.error(for: .password) == nil)
    }

    @Test("staff need the add key to add and the update key to change")
    func access() async {
        let adder = await SiteHarness(.companyRole, permissions: [.siteAdd])
        #expect(adder.form().canUse && !adder.form(.edit(SiteSample.site())).canUse)
        let editor = await SiteHarness(.companyRole, permissions: [.siteUpdate])
        #expect(!editor.form().canUse && editor.form(.edit(SiteSample.site())).canUse)
    }
}

@MainActor
@Suite("Sites: the details")
struct SiteDetailsTests {
    @Test("the header reads the site; the address falls back to the map's, then to its parts")
    func header() async {
        let harness = await SiteHarness(.company)
        let header = harness.details().header
        #expect(header.name == "Tower A" && header.isActive)
        #expect(header.address == "Block 4, Street 2")
        #expect(header.radius == "0.5")
        // "View on map" under the address goes to the site's own position.
        #expect(header.mapURL?.absoluteString.contains("ll=29.3763,47.9776") == true)
        #expect(harness.details(SiteSample.site(location: nil)).header.mapURL == nil)
        #expect(SiteDetailsModel.addressText(Address(displayAddress: "Gate 2")) == "Gate 2")
        #expect(SiteDetailsModel.addressText(Address(country: "Kuwait", city: "Salmiya", street: "St 2")) == "St 2, Salmiya, Kuwait")
        #expect(SiteDetailsModel.addressText(Address()) == nil)
    }

    @Test("the code is read when the details open, and shown in the company's time")
    func loadsCode() async {
        let harness = await SiteHarness(.company)
        let model = harness.details()
        #expect(model.showsQRCode && model.qrKey == nil && !model.canDownload)

        await model.start()

        #expect(harness.sites.calls.get() == [.qrCode("s-1")])
        #expect(model.qrKey == "czE.abc" && model.canDownload)
        #expect(model.generatedAtText == "01 Dec 2026, 11:00 AM")
    }

    @Test("a stored key that cannot be scanned is not drawn")
    func unscannable() async {
        let harness = await SiteHarness(.company)
        harness.sites.stored.set(.success(SiteQRCode(key: "s-1")))
        let model = harness.details()

        await model.start()

        #expect(model.qrKey == nil)
        // Until a code is known, the time is the site's last change.
        #expect(model.generatedAtText == "21 Nov 2023, 12:00 AM")
    }

    @Test("a new code replaces the old one and says so; one that cannot be scanned is refused")
    func regenerate() async {
        let harness = await SiteHarness(.company)
        let model = harness.details()
        await model.start()
        #expect(model.regenerateQuestion.title == .key(.regenerateQrConfirmTitle))

        await model.regenerate()
        #expect(model.qrKey == "czE.def")
        #expect(model.generatedAtText == "07 Dec 2026, 12:30 PM")
        #expect(harness.menu.successText == .key(.qrRegeneratedSuccess))

        harness.sites.fresh.set(.success(SiteQRCode(key: "broken")))
        await model.regenerate()
        #expect(model.qrKey == "czE.def")
        #expect(harness.menu.errorText == .key(.noDataFound))
    }

    @Test("staff without site_qr see no code and read none")
    func withoutQRKey() async {
        let harness = await SiteHarness(.companyRole, permissions: [.siteList, .siteView])
        let model = harness.details()

        await model.start()

        #expect(model.canView && !model.showsQRCode && !model.canRegenerate)
        #expect(harness.sites.calls.get().isEmpty)
    }

    @Test("the drawn code is kept under the Flutter app's file name for the share sheet")
    func download() async {
        let harness = await SiteHarness(.company)
        let model = harness.details(SiteSample.site(name: "Tower A/1"))
        await model.start()

        model.saveQRCode(png: Data([1, 2, 3]))

        #expect(harness.files.saved.get().map(\.name) == ["QR_Tower_A_1_1700000000000.png"])
        #expect(model.exportedFile?.url.lastPathComponent == "QR_Tower_A_1_1700000000000.png")
        #expect(harness.menu.successText == .key(.fileDownloadedSuccessfully))
    }

    @Test("each module opens its list on the site")
    func modules() async {
        let harness = await SiteHarness(.company)
        let model = harness.details()
        let site = SiteSample.site().option

        for module in SiteModule.allCases {
            model.open(module)
        }

        #expect(harness.pushed == [
            .siteEmployees(site), .siteShiftings(site), .siteSchedules(site), .siteTaskList(site), .siteLeaves(site),
            .siteAttendance(site), .siteVisitorLog(site), .siteIncidentReports(site), .siteNotes(site), .siteComplaints(site),
        ])
        #expect(SiteModule.allCases.map(\.title) == [
            .employee, .shifting, .assignEmployeeScheduling, .task, .leave, .attendance, .visitorLog, .incidentReports, .notes, .complaintList,
        ])
    }
}

@MainActor
@Suite("Sites: choosing the position")
struct SiteLocationPickerTests {
    @Test("a new site starts on the device's position and its address")
    func startsOnDevice() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker()

        await model.start()

        #expect(model.phase == .ready)
        #expect(model.pin == AttendanceSample.atSite && model.cameraTarget == AttendanceSample.atSite)
        #expect(model.address == AttendanceSample.address.fullAddress)
        #expect(model.canSave)
    }

    @Test("without permission the map opens empty and waits for a tap")
    func noPermission() async {
        let harness = await SiteHarness(.company)
        harness.location.status = .refused
        let model = harness.picker()

        await model.start()

        #expect(model.phase == .ready && model.pin == nil && !model.canSave)
        #expect(model.choice == nil)
    }

    @Test("a change opens on the site's position and keeps its address")
    func startsOnSite() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker(SiteLocationChoice(fullAddress: "Gate 2", latitude: 29.1, longitude: 47.1))

        await model.start()

        #expect(model.pin == DevicePosition(latitude: 29.1, longitude: 47.1))
        #expect(model.address == "Gate 2")
        #expect(harness.addresses.asked.get().isEmpty)
        #expect(harness.location.asks.isEmpty)
    }

    @Test("Use my location moves the pin and the map to the device's position")
    func useMyLocation() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker(SiteLocationChoice(fullAddress: "Gate 2", latitude: 29.1, longitude: 47.1))
        await model.start()

        await model.useMyLocation()

        #expect(!model.isLocating && !model.isLocationUnavailable)
        #expect(model.pin == AttendanceSample.atSite && model.cameraTarget == AttendanceSample.atSite)
        #expect(model.address == AttendanceSample.address.fullAddress)
        #expect(harness.location.asks.count == 1)
    }

    @Test("Use my location without a position says so and keeps the pin")
    func useMyLocationRefused() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker(SiteLocationChoice(fullAddress: "Gate 2", latitude: 29.1, longitude: 47.1))
        await model.start()
        harness.location.status = .notAsked
        harness.location.answer = .refused

        await model.useMyLocation()

        #expect(harness.location.permissionRequests == 1)
        #expect(model.isLocationUnavailable)
        #expect(model.pin == DevicePosition(latitude: 29.1, longitude: 47.1) && model.address == "Gate 2")

        harness.location.status = .granted
        await model.useMyLocation()
        #expect(!model.isLocationUnavailable && model.pin == AttendanceSample.atSite)
    }

    @Test("a tap moves the pin; without an address the coordinates stand in")
    func tap() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker()
        await model.start()
        harness.addresses.answer.set(nil)

        await model.place(at: DevicePosition(latitude: 29.5, longitude: 48.25))

        #expect(model.address == "29.50000, 48.25000")
        #expect(model.cameraTarget == AttendanceSample.atSite)
    }

    @Test("a search waits for typing to stop; a result moves the pin and the map")
    func search() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker()
        await model.start()
        harness.addresses.answer.set(nil)

        await model.searchPlaces("  marina ")
        #expect(harness.search.asked.get() == ["marina"])
        #expect(model.suggestions == [SiteSample.suggestion])

        await model.choose(SiteSample.suggestion)
        #expect(model.suggestions.isEmpty)
        #expect(model.pin == SiteSample.suggestion.position && model.cameraTarget == SiteSample.suggestion.position)
        #expect(model.address == "Marina Mall, Salmiya, Kuwait")

        harness.search.answer.set([])
        await model.searchPlaces("nowhere")
        #expect(model.searchFoundNothing)
        await model.searchPlaces("")
        #expect(!model.searchFoundNothing && model.suggestions.isEmpty)
    }

    @Test("the details go before the address")
    func details() async {
        let harness = await SiteHarness(.company)
        let model = harness.picker(SiteLocationChoice(fullAddress: "Salmiya, Kuwait", latitude: 29.1, longitude: 47.1))
        await model.start()
        #expect(model.addressTitle == "Salmiya")

        model.details = "  Gate 2 "

        #expect(model.choice == SiteLocationChoice(fullAddress: "Gate 2, Salmiya, Kuwait", latitude: 29.1, longitude: 47.1))
    }
}
