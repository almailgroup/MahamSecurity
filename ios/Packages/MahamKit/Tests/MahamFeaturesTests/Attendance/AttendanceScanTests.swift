import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Attendance: the QR scanner")
struct AttendanceScanTests {
    // MARK: Camera

    @Test("the camera is asked for on first use and then started")
    func cameraAsked() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.cameraAccess.current = .notAsked
        let model = harness.scanModel()
        #expect(model.phase == .starting)

        await model.appear()

        #expect(harness.cameraAccess.requests == 1)
        #expect(harness.scanner.starts == 1)
        #expect(model.phase == .scanning)
        #expect(model.showsCamera)
        #expect(model.showsTorchButton)
    }

    @Test("without the camera permission the scanner says so and offers Settings")
    func cameraRefused() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.cameraAccess.current = .refused
        let model = harness.scanModel()

        await model.appear()

        #expect(model.phase == .cameraRefused)
        #expect(harness.cameraAccess.requests == 0)
        #expect(harness.scanner.starts == 0)
        #expect(model.showsCamera == false)
        #expect(model.showsTorchButton == false)

        model.openSettings()
        #expect(harness.settings.opened == 1)
    }

    @Test("a device without a usable camera is told apart from a refused permission")
    func cameraBroken() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.scanner.isBroken = true
        let model = harness.scanModel()

        await model.appear()

        #expect(model.phase == .cameraUnavailable)
    }

    @Test("the light switches only while scanning, and goes off with the camera")
    func torch() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = harness.scanModel()

        model.toggleTorch()
        #expect(harness.scanner.torch.isEmpty)

        await model.appear()
        model.toggleTorch()
        #expect(model.isTorchOn)
        model.toggleTorch()
        #expect(harness.scanner.torch == [true, false])

        model.toggleTorch()
        model.disappear()
        #expect(model.isTorchOn == false)
        #expect(harness.scanner.stops == 1)
    }

    // MARK: A guard

    @Test("a guard's scan closes the scanner and opens the selfie screen; nothing is sent yet")
    func guardScan() async {
        let harness = await AttendanceHarness(as: .guard)
        _ = await harness.openScanner()
        #expect(harness.pushed == [.attendanceScan])

        harness.scanner.see("  \(AttendanceSample.code)\n")

        #expect(harness.scanner.pauses == 1)
        #expect(harness.pushed == [.attendanceSelfie])
        #expect(harness.flow.hasPendingScan)
        #expect(harness.punches.isEmpty)
        #expect(harness.errorText == nil)
    }

    @Test("a blank code is not a code, and only the first code counts")
    func oneCode() async {
        let harness = await AttendanceHarness(as: .guard)
        _ = await harness.openScanner()

        harness.scanner.see("   ")
        #expect(harness.scanner.pauses == 0)
        #expect(harness.pushed == [.attendanceScan])

        harness.scanner.see("any text at all")
        harness.scanner.see("another")
        #expect(harness.scanner.pauses == 1)
        #expect(harness.pushed == [.attendanceSelfie])
    }

    @Test("a guard who checked in less than two minutes ago is sent back to Home with a message")
    func guardScansTooSoon() async {
        let harness = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 119))
        _ = await harness.openScanner()

        harness.scanner.see(AttendanceSample.code)

        #expect(harness.pushed.isEmpty)
        #expect(harness.errorText == .key(.youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain))
        #expect(harness.flow.hasPendingScan == false)
    }

    @Test("two minutes after the check-in the guard may scan to check out")
    func guardScansLater() async {
        let harness = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 120))
        _ = await harness.openScanner()

        harness.scanner.see(AttendanceSample.code)

        #expect(harness.pushed == [.attendanceSelfie])
    }

    // MARK: A site supervisor

    @Test("a site supervisor's check-in is sent at once, without a selfie, from where the device is now")
    func supervisorCheckIn() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, image: nil)
        let model = await harness.openScanner()
        let loadsBefore = harness.home.attendance.requests.get().count
        let scheduleLoadsBefore = harness.home.scheduling.runningCalls.get()
        let gate = Gate()
        harness.home.attendance.punchGate.set(gate)

        harness.scanner.see(AttendanceSample.code)
        #expect(await eventually { await gate.hasArrival })
        #expect(model.phase == .verifying)
        #expect(model.showsCamera)
        #expect(model.showsTorchButton == false)
        #expect(harness.flow.isSubmitting)
        await gate.open()

        #expect(await eventually { harness.pushed.isEmpty })
        #expect(harness.punches == [AttendancePunch(
            target: .checkIn(schedulingID: "sched-1"),
            deviceInfo: "iPhoneiPhone",
            location: PunchLocation(
                longitude: AttendanceSample.atSite.longitude,
                latitude: AttendanceSample.atSite.latitude,
                fullAddress: AttendanceSample.fullAddress,
                street: "Gulf Road",
                city: "Kuwait City",
                state: "Al Asimah",
                country: "Kuwait",
                zipCode: "15000"
            ),
            qrKey: AttendanceSample.code,
            imagePath: nil,
            latitude: AttendanceSample.atSite.latitude,
            longitude: AttendanceSample.atSite.longitude
        )])
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.successText == .key(.qrScanSuccess))
        #expect(await eventually { harness.flow.isSubmitting == false })
        #expect(await eventually { harness.home.attendance.requests.get().count == loadsBefore + 1 })
        #expect(harness.home.scheduling.runningCalls.get() == scheduleLoadsBefore + 1)
    }

    @Test("a site supervisor's check-out ends the open visit, even right after the check-in")
    func supervisorCheckOut() async {
        let harness = await AttendanceHarness(
            as: .siteSupervisor,
            attendance: AttendanceSample.open(since: 30, id: "visit-7")
        )
        _ = await harness.openScanner()

        harness.scanner.see(AttendanceSample.code)

        #expect(await eventually { harness.pushed.isEmpty })
        #expect(harness.punches.first?.target == .checkOut(attendanceID: "visit-7"))
        #expect(harness.successText == .key(.attendanceRecorded))
    }

    @Test("the position is taken again at the scan; when it cannot be, the confirmed place is sent")
    func supervisorPosition() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        _ = await harness.openScanner()
        let confirmed = harness.flow.place

        // The device moved, and the address of the new position cannot be found.
        harness.location.precise = AttendanceSample.away
        harness.addresses.answer.set(nil)
        harness.home.attendance.punchOutcome.set(.failure(AttendanceSample.refusal(400, "You are not in site location.")))
        harness.scanner.see(AttendanceSample.code)
        #expect(await eventually { harness.punches.count == 1 })
        var expected = confirmed
        expected?.latitude = AttendanceSample.away.latitude
        expected?.longitude = AttendanceSample.away.longitude
        #expect(harness.punches[0].location == expected)
        #expect(harness.punches[0].latitude == AttendanceSample.away.latitude)
        #expect(await eventually { harness.flow.isSubmitting == false })

        // No position at all: the last one found is sent.
        harness.location.precise = nil
        #expect(await harness.flow.supervisorScanned(AttendanceSample.code) == .refused(.verbatim("You are not in site location.")))
        #expect(harness.punches.count == 2)
        #expect(harness.punches[1].location == expected)
    }

    @Test("a refusal fills the scanner until Try again starts the camera again")
    func supervisorRefused() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        let model = await harness.openScanner()
        harness.home.attendance.punchOutcome.set(
            .failure(AttendanceSample.refusal(400, "This QR code belongs to a different site."))
        )

        harness.scanner.see(AttendanceSample.code)

        #expect(await eventually { model.phase == .refused(.verbatim("This QR code belongs to a different site.")) })
        #expect(harness.pushed == [.attendanceScan])
        #expect(harness.scanner.stops == 1)
        #expect(model.showsCamera == false)
        #expect(model.showsTorchButton == false)
        #expect(harness.home.menu.messages.current == nil)

        harness.home.attendance.punchOutcome.set(.success(PunchReceipt(attendanceID: "visit-new")))
        await model.retry()
        #expect(model.phase == .scanning)
        #expect(harness.scanner.starts == 2)

        harness.scanner.see(AttendanceSample.code)
        #expect(await eventually { harness.pushed.isEmpty })
        #expect(harness.punches.count == 2)
    }

    @Test("each kind of failure has its sentence on the scanner")
    func refusalTexts() {
        #expect(AttendanceFlow.refusalText(.noConnection) == .key(.internetErrorDescription))
        #expect(AttendanceFlow.refusalText(.timeout) == .key(.timeoutErrorMessage))
        #expect(AttendanceFlow.refusalText(.http(HTTPFailure(status: 500))) == .key(.serverErrorDescription))
        #expect(AttendanceFlow.refusalText(.http(HTTPFailure(status: 409, message: "Another request is already in progress.")))
            == .verbatim("Another request is already in progress."))
        let form = HTTPFailure(
            status: 422,
            message: "Validation failed",
            fieldErrors: ["zipcode": "Zip code is too short. ", "street": "Street is too long."]
        )
        #expect(AttendanceFlow.refusalText(.http(form)) == .verbatim("Street is too long.\nZip code is too short."))
    }

    @Test("a site supervisor may not check in again within two minutes of the last check-in")
    func supervisorChecksInTooSoon() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, attendance: AttendanceSample.open(since: 60))
        // The visit that began a minute ago has ended since.
        harness.home.attendance.outcome.set(.success(AttendanceSample.closed(since: 60)))
        await harness.home.home.appear()
        #expect(harness.home.home.isCheckedIn == false)
        let model = await harness.openScanner()

        harness.scanner.see(AttendanceSample.code)

        #expect(await eventually {
            model.phase == .refused(.key(.youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain))
        })
        #expect(harness.punches.isEmpty)
    }

    @Test("a site supervisor whose device cannot be found at all is told to check location")
    func supervisorWithoutPosition() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        harness.location.status = .refused

        let outcome = await harness.flow.supervisorScanned(AttendanceSample.code)

        #expect(outcome == .refused(.key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings)))
        #expect(harness.punches.isEmpty)
        #expect(harness.flow.isSubmitting == false)
    }

    @Test("when the session ends during the punch the scanner shows no refusal")
    func supervisorInterrupted() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        let model = await harness.openScanner()
        harness.home.attendance.punchOutcome.set(.failure(.cancelled))

        harness.scanner.see(AttendanceSample.code)

        #expect(await eventually { harness.scanner.starts == 2 })
        #expect(await eventually { model.phase == .scanning })
        #expect(harness.home.menu.messages.current == nil)
    }

    @Test("leaving the scanner switches the camera off, and a late answer changes nothing")
    func leaving() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        let model = await harness.openScanner()
        let gate = Gate()
        harness.home.attendance.punchGate.set(gate)
        harness.home.attendance.punchOutcome.set(.failure(AttendanceSample.refusal(400, "Scheduling not found.")))
        harness.scanner.see(AttendanceSample.code)
        #expect(await eventually { await gate.hasArrival })

        model.disappear()
        await gate.open()
        _ = await eventually { harness.flow.isSubmitting == false }

        #expect(harness.scanner.stops == 1)
        #expect(model.phase == .verifying)
    }
}
