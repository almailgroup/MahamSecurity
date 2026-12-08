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

    @Test("a guard who checked in less than two minutes ago is told on Home's card; the scanner does not open")
    func guardScansTooSoon() async {
        let harness = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 119))

        await harness.flow.start()

        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.blocker == .scannedTooSoon)
        #expect(harness.errorText == nil)
        #expect(harness.flow.hasPendingScan == false)
    }

    @Test("two minutes after the check-in the guard may scan to check out")
    func guardScansLater() async {
        let harness = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 120))
        _ = await harness.openScanner()

        harness.scanner.see(AttendanceSample.code)

        #expect(harness.pushed == [.attendanceSelfie])
    }

    @Test("a code read while the scanner is being taken off screen is dropped")
    func codeAfterLeaving() async {
        let harness = await AttendanceHarness(as: .guard)
        _ = await harness.openScanner()
        harness.home.menu.navigation.pop()

        harness.scanner.see(AttendanceSample.code)

        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
    }

    // MARK: A site supervisor

    @Test("a site supervisor's scan also closes the scanner and opens the selfie screen; nothing is sent yet")
    func supervisorScan() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, image: nil)
        let model = await harness.openScanner()

        harness.scanner.see(AttendanceSample.code)

        #expect(harness.scanner.pauses == 1)
        #expect(harness.pushed == [.attendanceSelfie])
        #expect(harness.flow.hasPendingScan)
        #expect(harness.punches.isEmpty)
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(model.phase == .scanning)
    }

    @Test("a site supervisor's check-in stores the selfie and sends it with the code, as a guard's does")
    func supervisorCheckIn() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, image: nil)
        let model = await harness.openSelfie()
        let confirmed = harness.flow.place
        let loadsBefore = harness.home.attendance.requests.get().count
        await model.openCamera()
        await model.capture()

        await model.submit()

        let upload = harness.uploads.requests.get()
        #expect(upload.count == 1)
        #expect(upload.first?.data == AttendanceSample.photo)
        #expect(upload.first?.contentType == "image/jpeg")
        #expect(upload.first?.folder == "attendance-selfie")
        #expect(upload.first?.fileName.hasPrefix("CAP_") == true)
        #expect(harness.punches == [AttendancePunch(
            target: .checkIn(schedulingID: "sched-1"),
            deviceInfo: "iPhoneiPhone",
            location: confirmed ?? PunchLocation(longitude: 0, latitude: 0),
            qrKey: AttendanceSample.code,
            imagePath: "attendance-selfie/1_abc.jpg",
            latitude: AttendanceSample.atSite.latitude,
            longitude: AttendanceSample.atSite.longitude
        )])
        #expect(harness.punches.first?.body["checkInImage"] == .string("attendance-selfie/1_abc.jpg"))
        #expect(harness.successText == .key(.attendanceCheckedIn))
        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
        #expect(harness.home.attendance.requests.get().count == loadsBefore + 1)
    }

    @Test("a site supervisor's check-out sends the selfie as the check-out image of the open visit")
    func supervisorCheckOut() async {
        let harness = await AttendanceHarness(
            as: .siteSupervisor,
            attendance: AttendanceSample.open(since: 3_600, id: "visit-7")
        )
        let model = await harness.openSelfie()
        await model.openCamera()
        await model.capture()

        await model.submit()

        #expect(harness.punches.first?.target == .checkOut(attendanceID: "visit-7"))
        #expect(harness.punches.first?.body["checkOutImage"] == .string("attendance-selfie/1_abc.jpg"))
        #expect(harness.punches.first?.body["checkInImage"] == nil)
        #expect(harness.successText == .key(.attendanceCheckedOut))
    }

    @Test("a site supervisor has the same fifteen minutes for the selfie")
    func supervisorTimeLimit() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, timeRuns: true)
        _ = await harness.openSelfie()

        #expect(await eventually {
            harness.errorText == .key(.selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance)
        })
        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
    }

    @Test("a site supervisor may not scan again within two minutes of the last check-in")
    func supervisorScansTooSoon() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, attendance: AttendanceSample.open(since: 60))

        await harness.flow.start()

        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.blocker == .scannedTooSoon)
        #expect(harness.flow.hasPendingScan == false)
        #expect(harness.punches.isEmpty)
    }

    @Test("leaving the scanner switches the camera off")
    func leaving() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        let model = await harness.openScanner()

        model.disappear()

        #expect(harness.scanner.stops == 1)
        harness.scanner.see(AttendanceSample.code)
        #expect(harness.flow.hasPendingScan == false)
    }
}
