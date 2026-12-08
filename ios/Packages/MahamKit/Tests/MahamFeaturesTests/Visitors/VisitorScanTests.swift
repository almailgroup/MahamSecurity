import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Visitors: reading a pass")
struct VisitorPassCodeTests {
    @Test("a record id or a pass id is taken as it is")
    func identifiers() {
        #expect(VisitorPass.visitorID(in: " 65a0aaaaaaaaaaaaaaaaaaaa ") == "65a0aaaaaaaaaaaaaaaaaaaa")
        #expect(VisitorPass.visitorID(in: "VS-231114-ABC123") == "VS-231114-ABC123")
        #expect(VisitorPass.visitorID(in: "vs-231114-abc123") == "vs-231114-abc123")
    }

    @Test("an address gives its query member, the part after visitor-pass, or its last part")
    func addresses() {
        #expect(VisitorPass.visitorID(in: "https://maham.solutions/en/visitor-pass/VS-231114-ABC123") == "VS-231114-ABC123")
        #expect(VisitorPass.visitorID(in: "https://maham.solutions/pass?visitorId=65a0aaaaaaaaaaaaaaaaaaaa") == "65a0aaaaaaaaaaaaaaaaaaaa")
        #expect(VisitorPass.visitorID(in: "https://x.test/a/b/VS-1") == "VS-1")
    }

    @Test("a JSON object gives its first visitor member")
    func json() {
        #expect(VisitorPass.visitorID(in: #"{"visitorPass":"VS-231114-ABC123"}"#) == "VS-231114-ABC123")
        #expect(VisitorPass.visitorID(in: #"{"visitorId":"nope","passCode":"VS-1"}"#) == nil)
    }

    @Test("anything else is not a pass")
    func refused() {
        #expect(VisitorPass.visitorID(in: "hello world") == nil)
        #expect(VisitorPass.visitorID(in: "VS-") == nil)
        #expect(VisitorPass.visitorID(in: "https://maham.solutions/en/visitor-pass/") == nil)
    }

    @Test("the pass's code leads to the web page of the build's server")
    func address() {
        let configuration = VisitorSample.configuration(api: "https://maham.solutions/api")
        #expect(VisitorPass.address(passID: "VS-1", visitorID: "v-1", configuration: configuration)
            == "https://maham.solutions/en/visitor-pass/VS-1")
        #expect(VisitorPass.address(passID: " ", visitorID: "v-1", configuration: configuration)
            == "https://maham.solutions/en/visitor-pass/v-1")
    }
}

@MainActor
@Suite("Visitors: the pass scanner")
struct VisitorScanTests {
    @Test("the camera starts once allowed; a refusal and a missing camera have their own states")
    func camera() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.scan()

        await model.appear()
        #expect(model.phase == .scanning)
        #expect(model.showsTorchButton)
        model.toggleTorch()
        #expect(harness.scanner.torch == [true])

        let refused = await VisitorHarness(.guard)
        refused.camera.current = .refused
        let refusedModel = refused.scan()
        await refusedModel.appear()
        #expect(refusedModel.phase == .cameraRefused)
        refusedModel.openSettings()
        #expect(refused.settings.opened == 1)

        let broken = await VisitorHarness(.guard)
        broken.scanner.isBroken = true
        let brokenModel = broken.scan()
        await brokenModel.appear()
        #expect(brokenModel.phase == .cameraUnavailable)
    }

    @Test("only a guard scans")
    func access() async {
        let harness = await VisitorHarness(.company)
        let model = harness.scan()

        await model.appear()

        #expect(!model.canScan)
        #expect(harness.scanner.starts == 0)
    }

    @Test("a code that is no pass is refused once; a pass stops the reading and asks where the visitor is")
    func reading() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.scan()
        await model.appear()

        harness.scanner.see("hello world")
        #expect(harness.menu.errorText == .key(.qrScanError))
        harness.menu.messages.dismiss()
        harness.scanner.see("hello world")
        #expect(harness.menu.messages.current == nil)
        #expect(model.scannedVisitorID == nil)

        model.toggleTorch()
        harness.scanner.see("https://maham.solutions/en/visitor-pass/VS-231114-ABC123")
        #expect(model.scannedVisitorID == "VS-231114-ABC123")
        #expect(harness.scanner.pauses == 1)
        #expect(!model.isTorchOn)
        #expect(!model.showsTorchButton)

        harness.scanner.see("65a0aaaaaaaaaaaaaaaaaaaa")
        #expect(model.scannedVisitorID == "VS-231114-ABC123")
    }

    @Test("the location is required; the scan is recorded and the visitor replaces the scanner")
    func submit() async {
        let harness = await VisitorHarness(.guard)
        let model = harness.scan()
        harness.navigation.push(.visitorLog)
        harness.navigation.push(.visitorScan)
        await model.appear()
        harness.scanner.see("VS-231114-ABC123")

        model.location = "   "
        await model.submitLocation()
        #expect(model.locationError == .key(.locationRequired))
        #expect(model.check.firstInvalidField == .location)
        #expect(harness.visitors.scans.get().isEmpty)

        model.location = " Gate 1 "
        #expect(model.locationError == nil)
        await model.submitLocation()

        #expect(harness.visitors.scans.get() == ["VS-231114-ABC123|Gate 1"])
        #expect(harness.menu.successText == .key(.visitorScanSuccess))
        #expect(harness.changes.revision == 1)
        #expect(harness.pushed == [.visitorLog, .visitorDetails(VisitorSample.visitor("v-9"))])
        #expect(model.scannedVisitorID == nil)
    }

    @Test("a refused scan keeps the sheet with the server's words; cancelling goes back to the list")
    func refusalAndCancel() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.scanOutcome.set(.failure(MenuSample.refusal(400, "Visitor already checked out.")))
        let model = harness.scan()
        harness.navigation.push(.visitorLog)
        harness.navigation.push(.visitorScan)
        await model.appear()
        harness.scanner.see("VS-1")
        model.location = "Gate"

        await model.submitLocation()

        #expect(harness.menu.errorText == .verbatim("Visitor already checked out."))
        #expect(model.scannedVisitorID == "VS-1")
        #expect(harness.pushed == [.visitorLog, .visitorScan])

        model.cancelLocation()
        #expect(model.scannedVisitorID == nil)
        #expect(harness.pushed == [.visitorLog])
    }
}

@MainActor
@Suite("Visitors: the details")
struct VisitorDetailsTests {
    @Test("the populated record and the scans complete the list's row")
    func start() async {
        let harness = await VisitorHarness(.guard)
        let listed = VisitorSample.visitor(civilImages: [VisitorFile(fileURL: "document/listed.jpg")])
        var populated = VisitorSample.visitor(civilImages: [])
        populated.notes = "Gate 2"
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: populated, scans: [
            VisitorScan(id: "h-2", location: "Lobby", scannedAt: HomeSample.date("2023-11-14T08:00:00Z"), scannedBy: "Bilal"),
            VisitorScan(id: "h-1", location: " ", scannedAt: nil, scannedBy: nil),
        ])))
        let model = harness.details(listed)

        await model.start()

        #expect(model.visitor.notes == "Gate 2")
        #expect(model.visitor.civilIDImages == [VisitorFile(fileURL: "document/listed.jpg")])
        #expect(model.scanRows == [
            VisitorScanRow(id: "h-2", number: 1, location: "Lobby", time: "14 Nov 2023  11:00 AM", scannedBy: "Bilal"),
            VisitorScanRow(id: "h-1", number: 2, location: nil, time: "-", scannedBy: nil),
        ])
        #expect(!model.isLoadingScans)
    }

    @Test("a guard checks out a visitor still inside from the details, with the stored civil ID; the details show it")
    func checkOut() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: VisitorSample.visitor("v-1"))))
        let model = harness.details(VisitorSample.visitor("v-1"))
        #expect(model.canCheckOut)

        await model.checkOut()

        #expect(harness.visitors.historyRequests.get() == ["v-1"])
        #expect(harness.visitors.checkOuts.get().map(\.body) == [[
            "visitorId": "v-1",
            "checkOut": "2023-11-15T01:13:20.000",
            "civilId": "123456789012",
            "civilIdImages": [["fileUrl": "document/civil.jpg", "fileType": "image/jpeg", "fileSize": 0]],
        ]])
        #expect(harness.pushed.isEmpty)
        #expect(model.visitor.checkOut == harness.time.now)
        #expect(!model.canCheckOut)
        #expect(!model.isCheckingOut)
        #expect(harness.changes.revision == 1)
        #expect(harness.menu.successText == .key(.visitorUpdatedSuccessfully))

        await model.checkOut()
        #expect(harness.visitors.checkOuts.get().count == 1)

        let supervisor = await VisitorHarness(.siteSupervisor)
        let read = supervisor.details(VisitorSample.visitor("v-1"))
        #expect(!read.canCheckOut)
        await read.checkOut()
        #expect(supervisor.visitors.checkOuts.get().isEmpty)
    }

    @Test("from the details, a visitor without a usable civil ID or passport opens the form with the check-out now")
    func checkOutOpensForm() async {
        let harness = await VisitorHarness(.guard)
        // Neither number is stored.
        let visitor = VisitorSample.visitor("v-1", civilID: nil, civilImages: [])
        harness.visitors.historyOutcome.set(.success(VisitorScanHistory(visitor: visitor)))
        let model = harness.details(visitor)

        await model.checkOut()

        #expect(harness.visitors.checkOuts.get().isEmpty)
        #expect(harness.pushed == [.visitorForm(.edit(visitor, fromDetails: true, checkOut: harness.time.now))])
        #expect(harness.menu.messages.current?.text == .key(.visitorCheckOutNeedsIdentity))
        #expect(model.canCheckOut)
        #expect(!model.isCheckingOut)
        #expect(harness.changes.revision == 0)
    }

    @Test("from the details, a visitor that is gone sends nothing")
    func checkOutGone() async {
        let harness = await VisitorHarness(.guard)
        harness.visitors.historyOutcome.set(.failure(MenuSample.refusal(404, "Visitor not found.")))
        let model = harness.details(VisitorSample.visitor("v-1"))

        await model.checkOut()

        #expect(harness.visitors.checkOuts.get().isEmpty)
        #expect(harness.menu.errorText == .verbatim("Visitor not found."))
        #expect(harness.pushed.isEmpty)
        #expect(model.canCheckOut)
    }

    @Test("a failed fetch keeps the row and shows no scans")
    func failure() async {
        let harness = await VisitorHarness(.company)
        harness.visitors.historyOutcome.set(.failure(.noConnection))
        let visitor = VisitorSample.visitor()
        let model = harness.details(visitor)

        await model.start()

        #expect(model.visitor == visitor)
        #expect(model.scanRows.isEmpty)
        #expect(harness.menu.messages.current == nil)
    }

    @Test("only a guard changes the visitor, from a form that closes the details after saving")
    func edit() async {
        let harness = await VisitorHarness(.guard)
        let visitor = VisitorSample.visitor()
        let model = harness.details(visitor)

        model.edit()

        #expect(model.canEdit)
        #expect(harness.pushed == [.visitorForm(.edit(visitor, fromDetails: true))])

        let owner = await VisitorHarness(.company)
        let ownerModel = owner.details(visitor)
        ownerModel.edit()
        #expect(!ownerModel.canEdit)
        #expect(owner.pushed.isEmpty)
    }

    @Test("the details list the lines, the duty, the documents, the vehicles and the pass")
    func presentation() async throws {
        let harness = await VisitorHarness(.guard)
        let visitor = VisitorSample.visitor(
            email: "sara@x.com",
            checkOut: "2023-11-14T09:00:00Z",
            purpose: .other,
            reason: "Courier",
            passportNumber: "A1234567",
            passportImages: [VisitorFile(fileURL: "p.jpg")],
            vehicles: [VisitorVehicle(vehicleNo: "AB1", imagePath: "document/car.jpg"), VisitorVehicle(vehicleNo: nil)]
        )
        let model = harness.details(visitor, configuration: VisitorSample.configuration(api: "https://maham.solutions/api"))

        let details = model.details

        #expect(details.lines.map(\.kind) == [.passID, .checkIn, .checkOut, .purpose, .reason, .email, .civilID, .passport])
        #expect(details.lines[1].value == .verbatim("2023-11-14 09:30 AM"))
        #expect(details.lines[3].value == .key(.other))
        #expect(details.statusTitle == .checkout)
        #expect(details.duty.map(\.title) == [.site, .employee])
        #expect(details.documents.map(\.kind) == [.civilID, .passport])
        let passport = try #require(details.documents.last?.files.first)
        #expect(passport.url?.absoluteString == "https://maham-prod.s3.eu-west-2.amazonaws.com/document/p.jpg")
        #expect(details.vehicles.map(\.vehicleNo) == ["AB1", "-"])
        #expect(details.vehicles[0].image?.url?.absoluteString == "https://maham-prod.s3.eu-west-2.amazonaws.com/document/car.jpg")
        #expect(details.vehicles[1].image == nil)
        #expect(details.passCode == "https://maham.solutions/en/visitor-pass/VS-231114-ABC123")
    }

    @Test("an older record without civil ID or passport pictures shows its single uploaded document")
    func olderDocument() async {
        let harness = await VisitorHarness(.guard)
        var visitor = VisitorSample.visitor(civilImages: [])
        visitor.documentPaths = ["document/old.jpg"]

        let details = harness.details(visitor).details

        #expect(details.documents.map(\.kind) == [.uploaded])
        #expect(details.documents[0].titleKeys == [.uploadedDocument])
    }
}

@Suite("Visitors: the vehicle number in a photo")
struct VehiclePlateTextTests {
    private func line(_ text: String, left: Double, top: Double, width: Double = 40, height: Double = 20) -> RecognizedTextLine {
        RecognizedTextLine(text: text, left: left, top: top, width: width, height: height)
    }

    @Test("two rows of one plate are joined")
    func stacked() {
        let lines = [line("J2497", left: 12, top: 32, width: 45), line("KA 53", left: 10, top: 10)]
        #expect(VehiclePlateText.bestCandidate(lines) == "KA53J2497")
    }

    @Test("small text is left out, and letters with digits win over letters alone")
    func scoring() {
        let lines = [
            line("INDIA", left: 0, top: 0, width: 20, height: 4),
            line("KUWAIT", left: 100, top: 100, width: 60, height: 20),
            line("12-345 AB", left: 100, top: 200, width: 60, height: 20),
        ]
        #expect(VehiclePlateText.bestCandidate(lines) == "12345AB")
    }

    @Test("nothing of four to thirteen letters or digits is no number")
    func nothing() {
        #expect(VehiclePlateText.bestCandidate([]) == nil)
        #expect(VehiclePlateText.bestCandidate([line("AB1", left: 0, top: 0)]) == nil)
        #expect(VehiclePlateText.bestCandidate([line("ABCDEFGHIJ12345", left: 0, top: 0)]) == nil)
        #expect(VehiclePlateText.bestCandidate([line("٣٤٥٦ - !", left: 0, top: 0)]) == nil)
    }
}
