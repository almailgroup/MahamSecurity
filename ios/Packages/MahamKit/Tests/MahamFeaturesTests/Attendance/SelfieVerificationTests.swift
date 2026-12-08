import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

extension AttendanceHarness {
    func verificationModel(_ arguments: SelfieVerificationArguments?) -> SelfieVerificationModel {
        SelfieVerificationModel(
            arguments: arguments,
            session: home.session,
            navigation: home.menu.navigation,
            messages: home.menu.messages,
            home: home.home,
            attendances: home.attendance,
            uploads: uploads,
            location: location,
            cameraAccess: cameraAccess,
            camera: selfieCamera,
            settings: settings
        )
    }

    /// A notification tap: the screen is pushed on the current tab and appears.
    func openVerification(_ arguments: SelfieVerificationArguments?) async -> SelfieVerificationModel {
        home.menu.navigation.push(.selfieVerification(arguments))
        let model = verificationModel(arguments)
        await model.start()
        return model
    }

    var selfieRequests: [SelfieVerificationRequest] { home.attendance.selfieRequests.get() }
}

@MainActor
@Suite("Attendance: the selfie a notification asks for")
struct SelfieVerificationTests {
    private static let reminder = SelfieVerificationArguments(attendanceID: "visit-9", selfieReminderID: "reminder-1")
    private static let warning = SelfieVerificationArguments(
        attendanceID: "visit-9",
        selfieReminderID: "reminder-1",
        isWarning: true
    )
    private static let alert = SelfieVerificationArguments(attendanceID: "visit-9")
    private static let storedPhoto = "attendance-selfie/1_abc.jpg"
    private static let here = GeoPoint(
        longitude: AttendanceSample.atSite.longitude,
        latitude: AttendanceSample.atSite.latitude
    )

    private func takePhoto(_ model: SelfieVerificationModel) async {
        await model.selfie.openCamera()
        await model.selfie.capture()
    }

    // MARK: What is sent

    @Test("a guard answering a reminder stores the selfie and sends it with where they stand, then goes back")
    func reminderWithPhoto() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        #expect(harness.pushed == [.selfieVerification(Self.reminder)])
        #expect(model.offersUnableNow)
        #expect(model.requiresReason == false)
        #expect(model.showsWarningNote == false)
        #expect(model.introduction == .selfieDescription)
        await takePhoto(model)

        await model.submit()

        let upload = harness.uploads.requests.get()
        #expect(upload.count == 1)
        #expect(upload.first?.data == AttendanceSample.photo)
        #expect(upload.first?.folder == "attendance-selfie")
        #expect(upload.first?.contentType == "image/jpeg")
        #expect(harness.selfieRequests == [SelfieVerificationRequest(
            target: .reminder(id: "reminder-1"),
            imagePath: Self.storedPhoto,
            position: Self.here
        )])
        #expect(harness.successText == .key(.selfieVerificationSubmittedSuccessfully))
        #expect(harness.pushed.isEmpty)
        #expect(model.isSubmitting == false)
        #expect(harness.punches.isEmpty)
    }

    @Test("an attendance alert confirms the visit it names")
    func alert() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.alert)
        #expect(model.offersUnableNow == false)
        await takePhoto(model)

        await model.submit()

        #expect(harness.selfieRequests == [SelfieVerificationRequest(
            target: .attendance(id: "visit-9"),
            imagePath: Self.storedPhoto,
            position: Self.here
        )])
        #expect(harness.successText == .key(.selfieVerificationSubmittedSuccessfully))
        #expect(harness.pushed.isEmpty)
    }

    @Test("a notification that names nothing confirms the visit open now")
    func openVisit() async {
        let harness = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 600, id: "visit-open"))
        let model = await harness.openVerification(nil)
        await takePhoto(model)

        await model.submit()

        #expect(harness.selfieRequests.map(\.target) == [.attendance(id: "visit-open")])
    }

    @Test("with no visit to confirm nothing is stored or sent, and the screen says why")
    func noVisit() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(nil)
        await takePhoto(model)

        await model.submit()

        #expect(harness.errorText == .key(.selfieVerificationNotCheckedIn))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.selfieRequests.isEmpty)
        #expect(harness.pushed == [.selfieVerification(nil)])
    }

    @Test("a site supervisor's selfie confirms the visit, also from a reminder, which only guards may answer")
    func supervisor() async {
        let harness = await AttendanceHarness(as: .siteSupervisor, image: nil)
        let model = await harness.openVerification(Self.warning)
        #expect(model.mayOpen)
        #expect(model.requiresReason == false)
        #expect(model.offersUnableNow == false)
        #expect(model.showsWarningNote == false)
        #expect(model.showsReasonField == false)
        await takePhoto(model)

        await model.submit()

        #expect(harness.selfieRequests == [SelfieVerificationRequest(
            target: .attendance(id: "visit-9"),
            imagePath: Self.storedPhoto,
            position: Self.here
        )])
        #expect(harness.successText == .key(.selfieVerificationSubmittedSuccessfully))
        #expect(harness.pushed.isEmpty)
    }

    @Test("a site supervisor without ids confirms the open visit")
    func supervisorOpenVisit() async {
        let harness = await AttendanceHarness(
            as: .siteSupervisor,
            image: nil,
            attendance: AttendanceSample.open(since: 600, id: "visit-open")
        )
        let model = await harness.openVerification(nil)
        await takePhoto(model)

        await model.submit()

        #expect(harness.selfieRequests.map(\.target) == [.attendance(id: "visit-open")])
    }

    @Test("without a photo, and without a reason in its place, nothing is sent")
    func photoNeeded() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        model.reason = "A reason nobody asked for"

        await model.submit()

        #expect(harness.errorText == .key(.pleaseCaptureYourSelfieFirst))
        #expect(model.reasonError == nil)
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.selfieRequests.isEmpty)
    }

    // MARK: The reason

    @Test("the warning says the attendance is at risk and wants a reason of 5 to 2000 characters")
    func warning() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.warning)
        // A red note on the screen, not a dialog to close first.
        #expect(model.showsWarningNote)
        #expect(model.requiresReason)
        #expect(model.showsReasonField)
        #expect(model.showsPhotoArea)
        #expect(model.offersUnableNow == false)
        #expect(model.introduction == .selfieReminderAttendanceAtRisk)
        await takePhoto(model)
        #expect(model.reasonError == nil)

        await model.submit()
        #expect(model.reasonError == .selfieReminderReasonRequired)
        #expect(model.check.firstInvalidField == .reason)

        model.reason = "  abcd  "
        await model.submit()
        #expect(model.reasonError == .selfieReminderReasonRequired)

        model.reason = String(repeating: "a", count: 2001)
        await model.submit()
        #expect(model.reasonError == .selfieReminderReasonMaxLength)
        #expect(harness.selfieRequests.isEmpty)
        #expect(harness.uploads.requests.get().isEmpty)

        model.reason = "  Battery was flat  "
        #expect(model.reasonError == nil)
        await model.submit()

        #expect(harness.selfieRequests == [SelfieVerificationRequest(
            target: .reminder(id: "reminder-1"),
            imagePath: Self.storedPhoto,
            position: Self.here,
            reason: "Battery was flat"
        )])
        #expect(harness.successText == .key(.selfieVerificationSubmittedSuccessfully))
        #expect(harness.pushed.isEmpty)
    }

    @Test("the warning may be answered with the reason alone, without asking where the guard is")
    func warningReasonOnly() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.warning)
        model.reason = "Phone camera is broken"

        await model.submit()

        #expect(harness.selfieRequests == [SelfieVerificationRequest(
            target: .reminder(id: "reminder-1"),
            reason: "Phone camera is broken"
        )])
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.location.asks.isEmpty)
        #expect(harness.successText == .key(.selfieReminderReasonSubmitted))
        #expect(harness.pushed.isEmpty)
    }

    @Test("\"Unable to upload selfie right now\" puts a reason in the photo's place")
    func unableNow() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        await takePhoto(model)
        model.setUnableNow(true)
        #expect(model.isUnableNow)
        #expect(model.showsReasonField)
        #expect(model.showsPhotoArea == false)

        model.reason = "abcd"
        await model.submit()
        #expect(model.reasonError == .selfieReminderReasonRequired)
        #expect(harness.selfieRequests.isEmpty)

        model.reason = "abcde"
        await model.submit()

        #expect(harness.selfieRequests == [SelfieVerificationRequest(target: .reminder(id: "reminder-1"), reason: "abcde")])
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.location.asks.isEmpty)
        #expect(harness.successText == .key(.selfieReminderReasonSubmitted))
        #expect(harness.pushed.isEmpty)
    }

    @Test("unticking the box brings the photo back, and an alert offers no box at all")
    func unableNowOff() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        model.setUnableNow(true)
        model.setUnableNow(false)
        #expect(model.showsPhotoArea)
        #expect(model.showsReasonField == false)

        let alert = await harness.openVerification(Self.alert)
        alert.setUnableNow(true)
        #expect(alert.isUnableNow == false)
    }

    @Test("the reason is counted after trimming, in UTF-16 units as Dart counts")
    func reasonRule() {
        #expect(SelfieVerificationModel.reasonFailure("") == .selfieReminderReasonRequired)
        #expect(SelfieVerificationModel.reasonFailure("   abcd \n") == .selfieReminderReasonRequired)
        #expect(SelfieVerificationModel.reasonFailure("abcde") == nil)
        #expect(SelfieVerificationModel.reasonFailure(String(repeating: "a", count: 2000)) == nil)
        #expect(SelfieVerificationModel.reasonFailure(String(repeating: "a", count: 2001)) == .selfieReminderReasonMaxLength)
        // Each of these faces is two UTF-16 units: 1001 of them are 2002 units.
        #expect(SelfieVerificationModel.reasonFailure(String(repeating: "😀", count: 1001)) == .selfieReminderReasonMaxLength)
    }

    @Test("what a selfie is for: the reminder, else the named visit, else the open one")
    func targetRule() {
        #expect(SelfieVerificationModel.target(reminderID: "r", attendanceID: "a", openVisitID: "o") == .reminder(id: "r"))
        #expect(SelfieVerificationModel.target(reminderID: nil, attendanceID: "a", openVisitID: "o") == .attendance(id: "a"))
        #expect(SelfieVerificationModel.target(reminderID: nil, attendanceID: "  ", openVisitID: "o") == .attendance(id: "o"))
        #expect(SelfieVerificationModel.target(reminderID: nil, attendanceID: nil, openVisitID: nil) == nil)
    }

    // MARK: When it goes wrong

    @Test("outside the site's radius the selfie is not even stored")
    func outsideRadius() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        await takePhoto(model)
        harness.location.precise = AttendanceSample.away

        await model.submit()

        #expect(harness.errorText == .key(.youAreOutsideTheAllowedSiteLocationRadiusForSelfie))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.selfieRequests.isEmpty)
        #expect(harness.pushed == [.selfieVerification(Self.reminder)])
        #expect(model.selfie.photo != nil)
    }

    @Test("a refused location permission stops the selfie with a message")
    func locationRefused() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.alert)
        await takePhoto(model)
        harness.location.status = .refused

        await model.submit()

        #expect(harness.errorText == .key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.selfieRequests.isEmpty)
        #expect(model.isSubmitting == false)

        // The message carries the way out.
        #expect(harness.home.menu.messages.current?.actionTitle == .openSettingsButtonLabel)
        harness.home.menu.messages.performAction()
        #expect(harness.settings.opened == 1)
        #expect(harness.home.menu.messages.current == nil)
    }

    @Test("without a position fix the selfie is not stored or sent, and the location message is shown")
    func noPosition() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        await takePhoto(model)
        harness.location.precise = nil
        harness.location.rough = nil
        harness.location.lastKnown = nil

        await model.submit()

        #expect(harness.errorText == .key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.selfieRequests.isEmpty)
        #expect(harness.pushed == [.selfieVerification(Self.reminder)])
        #expect(!model.isSubmitting)
        #expect(model.selfie.photo != nil)
    }

    @Test("a selfie that cannot be stored is reported, and nothing is sent")
    func uploadFails() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.alert)
        await takePhoto(model)
        harness.uploads.outcome.set(.failure(.noConnection))

        await model.submit()

        #expect(harness.errorText == .key(.unableToSubmitSelfiePleaseRetry))
        #expect(harness.selfieRequests.isEmpty)
        #expect(harness.pushed == [.selfieVerification(Self.alert)])
    }

    @Test("a refusal by the server is shown in its own words, and the guard can try again")
    func serverRefuses() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        await takePhoto(model)
        let message = "Selfie reminder upload window has expired"
        harness.home.attendance.selfieOutcome.set(.failure(AttendanceSample.refusal(400, message)))

        await model.submit()

        #expect(harness.errorText == .verbatim(message))
        #expect(harness.pushed == [.selfieVerification(Self.reminder)])
        #expect(model.isSubmitting == false)
        #expect(model.selfie.photo != nil)

        harness.home.attendance.selfieOutcome.set(.success(()))
        await model.submit()
        #expect(harness.selfieRequests.count == 2)
        #expect(harness.pushed.isEmpty)
    }

    @Test("while the selfie is on its way nothing can be sent twice or changed")
    func oneAtATime() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        await takePhoto(model)
        let gate = Gate()
        harness.home.attendance.selfieGate.set(gate)

        let first = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSubmitting)
        await model.submit()
        model.selfie.removePhoto()
        model.setUnableNow(true)
        await model.selfie.openCamera()
        #expect(model.selfie.photo != nil)
        #expect(model.isUnableNow == false)
        #expect(model.selfie.isCameraOpen == false)

        await gate.open()
        await first.value
        #expect(harness.selfieRequests.count == 1)
        #expect(harness.uploads.requests.get().count == 1)
    }

    @Test("the screen goes back only if it is still on top when the answer comes")
    func staysWhenCovered() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.alert)
        await takePhoto(model)
        harness.home.menu.navigation.push(.notifications)

        await model.submit()

        #expect(harness.successText == .key(.selfieVerificationSubmittedSuccessfully))
        #expect(harness.pushed == [.selfieVerification(Self.alert), .notifications])
    }

    // MARK: Who and the camera

    @Test("only guards and site supervisors take this selfie", arguments: [AccountType.company, .companyRole])
    func others(accountType: AccountType) async {
        let harness = await AttendanceHarness(as: accountType)
        let model = await harness.openVerification(Self.alert)
        #expect(model.mayOpen == false)
        #expect(harness.selfieCamera.starts == 0)

        await model.submit()

        #expect(harness.selfieRequests.isEmpty)
        #expect(harness.uploads.requests.get().isEmpty)
    }

    @Test("the camera opens by itself where the photo is the screen's job, once")
    func cameraOpensByItself() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.reminder)
        #expect(model.opensCameraByItself)
        #expect(model.selfie.isCameraOpen)
        #expect(harness.selfieCamera.starts == 1)

        await model.selfie.capture()
        await model.start()
        #expect(model.selfie.isCameraOpen == false)
        #expect(harness.selfieCamera.starts == 1)
    }

    @Test("a warning asks for the reason first, so its camera waits for a tap")
    func warningCameraWaits() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.warning)
        #expect(model.opensCameraByItself == false)
        #expect(model.selfie.isCameraOpen == false)
        #expect(harness.selfieCamera.starts == 0)
    }

    @Test("the camera goes off when the screen is left, not while the camera view covers it")
    func leaving() async {
        let harness = await AttendanceHarness(as: .guard)
        let model = await harness.openVerification(Self.alert)
        await model.selfie.openCamera()
        #expect(model.selfie.isCameraOpen)

        model.disappear()
        #expect(model.selfie.isCameraOpen)

        harness.home.menu.navigation.pop()
        model.disappear()
        #expect(model.selfie.isCameraOpen == false)
        #expect(harness.selfieCamera.stops == 1)
    }

    // MARK: Home

    @Test("Home opens the selfie screen by itself after a scan, for guards and site supervisors alike", arguments: [
        AccountType.guard, .siteSupervisor,
    ])
    func homeOpensSelfie(accountType: AccountType) async {
        // A guard needs a profile picture to check in; a site supervisor does not.
        let harness = await AttendanceHarness(as: accountType, image: accountType == .guard ? "profile/me.jpg" : nil)
        _ = await harness.openScanner()
        #expect(harness.pushed == [.attendanceScan])

        harness.scanner.see(AttendanceSample.code)

        #expect(harness.pushed == [.attendanceSelfie])
        #expect(harness.flow.hasPendingScan)
    }
}
