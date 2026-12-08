import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Attendance: a guard's selfie and punch")
struct AttendanceSelfieTests {
    // MARK: Taking the photo

    @Test("the camera is asked for on first use, then opened")
    func cameraAsked() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.cameraAccess.current = .notAsked
        let model = harness.selfieModel()

        await model.openCamera()

        #expect(harness.cameraAccess.requests == 1)
        #expect(harness.selfieCamera.starts == 1)
        #expect(model.cameraPhase == .ready)
        #expect(model.isCameraOpen)
        #expect(model.canCapture)
    }

    @Test("without the camera permission the way to Settings is shown instead")
    func cameraRefused() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.cameraAccess.current = .notAsked
        harness.cameraAccess.answer = .refused
        let model = harness.selfieModel()

        await model.openCamera()

        #expect(model.permissionAlert == PermissionAlert(subject: .camera, isPermanent: true))
        #expect(model.permissionAlert?.permissionName == .cameraPermissionLabel)
        #expect(model.isCameraOpen == false)
        #expect(harness.selfieCamera.starts == 0)

        model.openSettings()
        #expect(harness.settings.opened == 1)
        #expect(model.permissionAlert == nil)
    }

    @Test("a camera that cannot start says so until the camera view is closed")
    func cameraBroken() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.selfieCamera.isBroken = true
        let model = harness.selfieModel()

        await model.openCamera()
        #expect(model.cameraPhase == .unavailable)
        #expect(model.canCapture == false)

        model.closeCamera()
        #expect(model.cameraPhase == .closed)
    }

    @Test("the shutter keeps the photo and closes the camera; the photo can be removed")
    func capture() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = harness.selfieModel()
        await model.openCamera()

        await model.capture()

        #expect(model.photo == AttendanceSample.photo)
        #expect(model.cameraPhase == .closed)
        #expect(harness.selfieCamera.stops == 1)

        model.removePhoto()
        #expect(model.photo == nil)
    }

    @Test("a capture that fails closes the camera without a photo")
    func captureFails() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.selfieCamera.photo = nil
        let model = harness.selfieModel()
        await model.openCamera()

        await model.capture()

        #expect(model.photo == nil)
        #expect(model.cameraPhase == .closed)
    }

    @Test("the camera opens by itself the first time the screen appears, and not again after the shot")
    func cameraOpensByItself() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openSelfie()

        await model.appear()
        #expect(model.isCameraOpen)
        #expect(harness.selfieCamera.starts == 1)

        await model.capture()
        #expect(model.photo == AttendanceSample.photo)
        #expect(model.isCameraOpen == false)

        // Back from the camera view: the photo shows with the last button.
        await model.appear()
        #expect(model.isCameraOpen == false)
        #expect(harness.selfieCamera.starts == 1)
    }

    @Test("a closed camera view leaves the empty photo area; a tap on it opens the camera again")
    func cameraClosedByUser() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openSelfie()
        await model.appear()

        model.closeCamera()
        await model.appear()
        #expect(model.isCameraOpen == false)

        await model.openCamera()
        #expect(model.isCameraOpen)
        #expect(harness.selfieCamera.starts == 2)
    }

    @Test("the last button is named after the punch, not Submit Verification")
    func submitTitle() async {
        let checkIn = await AttendanceHarness(as: .guard)
        #expect(await checkIn.openSelfie().submitTitle == .attendanceCheckIn)

        let checkOut = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 600))
        #expect(await checkOut.openSelfie().submitTitle == .attendanceCheckOut)
    }

    @Test("nothing is sent without a photo")
    func photoNeeded() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openSelfie()

        await model.submit()

        #expect(harness.errorText == .key(.pleaseCaptureYourSelfieFirst))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.punches.isEmpty)
    }

    // MARK: The punch

    private func readyToSubmit(
        _ harness: AttendanceHarness,
        code: String = AttendanceSample.code
    ) async -> AttendanceSelfieModel {
        let model = await harness.openSelfie(code: code)
        await model.openCamera()
        await model.capture()
        return model
    }

    @Test("a check-in stores the selfie, then sends the punch with the scanned code and the confirmed place")
    func checkIn() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        let confirmed = harness.flow.place
        let loadsBefore = harness.home.attendance.requests.get().count
        // The guard walked a few metres between the scan and the selfie.
        let now = DevicePosition(latitude: 29.3760, longitude: 47.9775)
        harness.location.precise = now

        await model.submit()

        let upload = harness.uploads.requests.get()
        #expect(upload.count == 1)
        #expect(upload.first?.data == AttendanceSample.photo)
        #expect(upload.first?.contentType == "image/jpeg")
        #expect(upload.first?.folder == "attendance-selfie")
        #expect(upload.first?.fileName.hasPrefix("CAP_") == true)
        #expect(upload.first?.fileName.hasSuffix(".jpg") == true)

        #expect(harness.punches == [AttendancePunch(
            target: .checkIn(schedulingID: "sched-1"),
            deviceInfo: "iPhoneiPhone",
            location: confirmed ?? PunchLocation(longitude: 0, latitude: 0),
            qrKey: AttendanceSample.code,
            imagePath: "attendance-selfie/1_abc.jpg",
            latitude: now.latitude,
            longitude: now.longitude
        )])
        #expect(confirmed?.latitude == AttendanceSample.atSite.latitude)
        #expect(harness.successText == .key(.attendanceCheckedIn))
        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
        #expect(harness.flow.isSubmitting == false)
        #expect(harness.home.attendance.requests.get().count == loadsBefore + 1)
    }

    @Test("a check-out ends the open visit, also one that began before midnight")
    func checkOut() async {
        let harness = await AttendanceHarness(
            as: .guard,
            image: nil,
            attendance: [
                DailyAttendance(id: "today", periods: []),
                DailyAttendance(id: "yesterday", periods: [
                    AttendancePeriod(
                        id: "visit-1",
                        checkIn: HomeSample.now.addingTimeInterval(-30_000),
                        checkOut: HomeSample.now.addingTimeInterval(-20_000)
                    ),
                    AttendancePeriod(id: "visit-night", checkIn: HomeSample.now.addingTimeInterval(-18_000)),
                ]),
            ]
        )
        let model = await readyToSubmit(harness)

        await model.submit()

        #expect(harness.punches.first?.target == .checkOut(attendanceID: "visit-night"))
        #expect(harness.punches.first?.imagePath == "attendance-selfie/1_abc.jpg")
        #expect(harness.successText == .key(.attendanceCheckedOut))
    }

    @Test("while the punch is on its way nothing can be sent twice or changed")
    func oneAtATime() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        let gate = Gate()
        harness.home.attendance.punchGate.set(gate)

        let first = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSubmitting)
        await model.submit()
        model.removePhoto()
        await model.openCamera()
        #expect(model.photo != nil)
        #expect(model.isCameraOpen == false)

        await gate.open()
        await first.value
        #expect(harness.punches.count == 1)
        #expect(harness.uploads.requests.get().count == 1)
    }

    @Test("outside the site's radius the selfie is not even stored")
    func outsideRadius() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        harness.location.precise = AttendanceSample.away

        await model.submit()

        #expect(harness.errorText == .key(.youAreOutsideTheAllowedSiteLocationRadiusForSelfie))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.punches.isEmpty)
        #expect(harness.pushed == [.attendanceSelfie])
        #expect(harness.flow.hasPendingScan)
        #expect(model.photo != nil)
    }

    @Test("the radius is the running schedule's, in kilometres, around the site of today's first assignment")
    func radiusRule() async {
        let near = await AttendanceHarness(as: .guard, schedule: AttendanceSample.running(radius: 0.2))
        #expect(near.flow.isWithinSiteRadius(AttendanceSample.atSite))
        #expect(near.flow.isWithinSiteRadius(AttendanceSample.away) == false)

        let wide = await AttendanceHarness(as: .guard, schedule: AttendanceSample.running(radius: 5))
        #expect(wide.flow.isWithinSiteRadius(AttendanceSample.away))

        // A schedule without a radius allows no distance at all.
        let none = await AttendanceHarness(as: .guard, schedule: AttendanceSample.running(radius: nil))
        #expect(none.flow.isWithinSiteRadius(AttendanceSample.atSite) == false)

        // Without a site position, or without an assignment today, there is nothing to test.
        let unplaced = await AttendanceHarness(as: .guard, shifts: [AttendanceSample.shift(location: nil)])
        #expect(unplaced.flow.isWithinSiteRadius(AttendanceSample.away))
        let unassigned = await AttendanceHarness(as: .guard, shifts: [])
        #expect(unassigned.flow.isWithinSiteRadius(AttendanceSample.away))
    }

    @Test("a location permission taken away meanwhile stops the punch with a message")
    func locationLost() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        harness.location.status = .refused

        await model.submit()

        #expect(harness.errorText == .key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.punches.isEmpty)
        #expect(harness.flow.isSubmitting == false)
    }

    @Test("a device that knows no position counts as standing at zero")
    func noPositionNow() async {
        let harness = await AttendanceHarness(as: .guard, shifts: [AttendanceSample.shift(location: nil)])
        let model = await readyToSubmit(harness)
        harness.location.precise = nil

        await model.submit()

        #expect(harness.punches.count == 1)
        #expect(harness.punches.first?.latitude == 0)
        #expect(harness.punches.first?.longitude == 0)
        #expect(harness.punches.first?.location.latitude == AttendanceSample.atSite.latitude)
    }

    @Test("a selfie that cannot be stored is reported, and no punch is sent")
    func uploadFails() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        harness.uploads.outcome.set(.failure(.noConnection))

        await model.submit()

        #expect(harness.errorText == .key(.unableToSubmitSelfiePleaseRetry))
        #expect(harness.punches.isEmpty)
        #expect(harness.pushed == [.attendanceSelfie])
        #expect(harness.flow.isSubmitting == false)
    }

    @Test("a refusal by the server is shown in its own words, and the guard can try again")
    func serverRefuses() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        let message = "Face verification failed. Check-in image does not match the registered profile."
        harness.home.attendance.punchOutcome.set(.failure(AttendanceSample.refusal(400, message)))

        await model.submit()

        #expect(harness.errorText == .verbatim(message))
        #expect(harness.pushed == [.attendanceSelfie])
        #expect(harness.flow.hasPendingScan)
        #expect(model.isSubmitting == false)

        harness.home.attendance.punchOutcome.set(.success(PunchReceipt(attendanceID: "visit-new")))
        await model.submit()
        #expect(harness.punches.count == 2)
        #expect(harness.punches[1].qrKey == AttendanceSample.code)
        #expect(harness.uploads.requests.get().count == 2)
        #expect(harness.pushed.isEmpty)
    }

    @Test("a failure below the server has the app's own sentence")
    func connectionFails() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)
        harness.home.attendance.punchOutcome.set(.failure(.timeout))

        await model.submit()

        #expect(harness.errorText == .key(.timeoutErrorMessage))
    }

    // MARK: The time limit and leaving

    @Test("fifteen minutes after the scan the selfie screen closes and the scan is void")
    func timeLimit() async {
        let harness = await AttendanceHarness(as: .guard, timeRuns: true)
        _ = await harness.openSelfie()

        #expect(await eventually {
            harness.errorText == .key(.selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance)
        })
        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
        #expect(AttendanceFlow.selfieTimeLimit == .seconds(900))
    }

    @Test("a selfie sent after the time limit is not sent")
    func lateSubmit() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await readyToSubmit(harness)

        harness.home.time.advance(by: 899)
        harness.home.attendance.punchOutcome.set(.failure(.noConnection))
        await model.submit()
        #expect(harness.punches.count == 1)
        #expect(harness.pushed == [.attendanceSelfie])

        harness.home.time.advance(by: 1)
        await model.submit()
        #expect(harness.punches.count == 1)
        #expect(harness.errorText == .key(.selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance))
        #expect(harness.pushed.isEmpty)
    }

    @Test("going back from the selfie screen voids the scan; the camera view covering it does not")
    func leaving() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openSelfie()
        await model.openCamera()

        // The camera view covers the screen.
        model.disappear()
        #expect(harness.flow.hasPendingScan)
        #expect(model.isCameraOpen)

        harness.home.menu.navigation.pop()
        model.disappear()
        #expect(harness.flow.hasPendingScan == false)
        #expect(model.isCameraOpen == false)
    }

    @Test("opening the scanner again starts over")
    func scanAgain() async {
        let harness = await AttendanceHarness(as: .guard)
        _ = await harness.openSelfie(code: "first")
        harness.home.menu.navigation.pop()

        let model = await harness.openSelfie(code: "second")
        await model.openCamera()
        await model.capture()
        await model.submit()

        #expect(harness.punches.map(\.qrKey) == ["second"])
    }
}
