import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Attendance: from Home's button to the scanner")
struct AttendanceStartTests {
    private static let foundPlace = PunchLocation(
        longitude: AttendanceSample.atSite.longitude,
        latitude: AttendanceSample.atSite.latitude,
        fullAddress: AttendanceSample.fullAddress,
        street: "Gulf Road",
        city: "Kuwait City",
        state: "Al Asimah",
        country: "Kuwait",
        zipCode: "15000"
    )

    @Test("Home's button opens the scanner at once: no question, and the place is found meanwhile")
    func noQuestion() async {
        let harness = await AttendanceHarness(as: .guard)
        let gate = Gate()
        harness.location.gate = gate

        await harness.flow.start()

        #expect(harness.pushed == [.attendanceScan])
        #expect(harness.flow.place == nil)
        #expect(harness.flow.blocker == nil)
        #expect(harness.flow.isStarting == false)
        #expect(harness.punches.isEmpty)

        await gate.open()
        #expect(await eventually { harness.flow.place != nil })
        #expect(harness.flow.place == Self.foundPlace)
        #expect(harness.addresses.asked.get() == [AttendanceSample.atSite])
        #expect(harness.pushed == [.attendanceScan])
    }

    @Test("a guard needs a profile picture to check in: the card says so with Edit Profile, and nothing else is asked")
    func profilePictureNeeded() async {
        let harness = await AttendanceHarness(as: .guard, image: nil)
        harness.location.status = .notAsked

        await harness.flow.start()

        #expect(harness.flow.blocker == .noProfilePhoto)
        #expect(harness.flow.blocker?.message == .pleaseUploadProfileImageFirstToCheckIn)
        #expect(harness.flow.blocker?.nextStep == .editProfile)
        #expect(harness.flow.blocker?.nextStep?.title == .editProfile)
        #expect(harness.errorText == nil)
        #expect(harness.pushed.isEmpty)
        #expect(harness.location.permissionRequests == 0)

        harness.flow.takeNextStep()
        #expect(harness.pushed == [.editProfile])
        #expect(harness.flow.blocker == nil)
    }

    @Test("a site supervisor checks in without a picture, and a guard checks out without one")
    func pictureNotAlwaysNeeded() async {
        let supervisor = await AttendanceHarness(as: .siteSupervisor, image: nil)
        await supervisor.flow.start()
        #expect(supervisor.pushed == [.attendanceScan])
        #expect(supervisor.flow.action == .checkIn)

        let guardHarness = await AttendanceHarness(as: .guard, image: nil, attendance: AttendanceSample.open(since: 600))
        await guardHarness.flow.start()
        #expect(guardHarness.pushed == [.attendanceScan])
        #expect(guardHarness.flow.action == .checkOut)
        #expect(guardHarness.flow.blocker == nil)
    }

    @Test("without a running schedule there is nothing to punch, and no way on")
    func scheduleNeeded() async {
        let harness = await AttendanceHarness(as: .guard, schedule: nil)

        await harness.flow.start()

        #expect(harness.flow.blocker == .noSchedule)
        #expect(harness.flow.blocker?.message == .youDoNotHaveAnActiveScheduleAtTheMoment)
        #expect(harness.flow.blocker?.nextStep == nil)
        #expect(harness.pushed.isEmpty)
        harness.flow.takeNextStep()
        #expect(harness.flow.blocker == .noSchedule)
    }

    @Test("within two minutes of the last check-in the card says to wait, whatever the next punch is")
    func scannedTooSoon() async {
        let checkOut = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 119))
        await checkOut.flow.start()
        #expect(checkOut.flow.blocker == .scannedTooSoon)
        #expect(checkOut.flow.blocker?.message == .youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain)
        #expect(checkOut.pushed.isEmpty)
        #expect(checkOut.location.asks.isEmpty)

        // Checked in and straight out again: the next check-in waits too.
        let checkIn = await AttendanceHarness(as: .siteSupervisor, attendance: AttendanceSample.open(since: 60))
        checkIn.home.attendance.outcome.set(.success(AttendanceSample.closed(since: 60)))
        await checkIn.home.home.reloadAttendance()
        await checkIn.flow.start()
        #expect(checkIn.flow.action == .checkIn)
        #expect(checkIn.flow.blocker == .scannedTooSoon)

        let later = await AttendanceHarness(as: .guard, attendance: AttendanceSample.open(since: 120))
        await later.flow.start()
        #expect(later.flow.blocker == nil)
        #expect(later.pushed == [.attendanceScan])
    }

    @Test("location switched off for the device is said on the card with Open Settings, before any permission is asked")
    func servicesOff() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.isEnabled = false
        harness.location.status = .notAsked

        await harness.flow.start()

        #expect(harness.flow.blocker == .locationOff)
        #expect(harness.flow.blocker?.message == .pleaseEnableLocationServicesInSettings)
        #expect(harness.flow.blocker?.nextStep?.title == .openSettingsButtonLabel)
        #expect(harness.location.permissionRequests == 0)
        #expect(harness.pushed.isEmpty)

        harness.flow.takeNextStep()
        #expect(harness.settings.opened == 1)
        #expect(harness.flow.blocker == nil)
    }

    @Test("a new tap checks again: a blocker that is gone no longer shows")
    func blockerCleared() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.isEnabled = false
        await harness.flow.start()
        #expect(harness.flow.blocker == .locationOff)

        harness.location.isEnabled = true
        await harness.flow.start()
        #expect(harness.flow.blocker == nil)
        #expect(harness.pushed == [.attendanceScan])
    }

    @Test("a user who was never asked is asked, and a yes opens the scanner")
    func permissionAsked() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.status = .notAsked
        harness.location.answer = .granted

        await harness.flow.start()

        #expect(harness.location.permissionRequests == 1)
        #expect(harness.pushed == [.attendanceScan])
        #expect(harness.flow.permissionAlert == nil)
        #expect(harness.flow.isStarting == false)
    }

    @Test("a no to the system's question is answered with the way to Settings")
    func permissionRefusedNow() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.status = .notAsked
        harness.location.answer = .refused

        await harness.flow.start()

        let alert = harness.flow.permissionAlert
        #expect(alert == PermissionAlert(subject: .location, isPermanent: true))
        #expect(alert?.title == .permissionDeniedModalTitle)
        #expect(alert?.message == .permissionPermanentlyDeniedDescription)
        #expect(alert?.permissionName == .location)
        #expect(alert?.actionTitle == .openSettingsButtonLabel)
        #expect(harness.pushed.isEmpty)
    }

    @Test("a question that was left unanswered reads as denied, not as disabled for good")
    func permissionUnanswered() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.status = .notAsked
        harness.location.answer = .notAsked

        await harness.flow.start()

        #expect(harness.flow.permissionAlert == PermissionAlert(subject: .location, isPermanent: false))
        #expect(harness.flow.permissionAlert?.message == .permissionDeniedDescription)
    }

    @Test("a permission refused earlier is not asked again; the alert opens Settings")
    func permissionRefusedEarlier() async {
        let harness = await AttendanceHarness(as: .siteSupervisor)
        harness.location.status = .refused

        await harness.flow.start()
        #expect(harness.location.permissionRequests == 0)
        #expect(harness.flow.permissionAlert?.isPermanent == true)

        harness.flow.openSettings()
        #expect(harness.settings.opened == 1)
        #expect(harness.flow.permissionAlert == nil)

        await harness.flow.start()
        harness.flow.dismissPermissionAlert()
        #expect(harness.flow.permissionAlert == nil)
        #expect(harness.settings.opened == 1)
    }

    @Test("the buttons name the punch in the attendance words, and so does the message after it")
    func actionTexts() async {
        #expect(AttendanceFlow.Action.checkIn.title == .attendanceCheckIn)
        #expect(AttendanceFlow.Action.checkIn.doneMessage == .attendanceCheckedIn)
        #expect(AttendanceFlow.Action.checkOut.title == .attendanceCheckOut)
        #expect(AttendanceFlow.Action.checkOut.doneMessage == .attendanceCheckedOut)

        let harness = await AttendanceHarness(as: .siteSupervisor, attendance: AttendanceSample.open(since: 3_600))
        #expect(harness.flow.action == .checkOut)
    }

    @Test("a device that cannot be found brings the user back from the scanner to the card")
    func noPosition() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.precise = nil

        await harness.flow.start()

        #expect(await eventually { harness.flow.blocker == .locationUnavailable })
        #expect(harness.flow.blocker?.message == .locationUnavailable)
        #expect(harness.flow.place == nil)
        #expect(harness.pushed.isEmpty)
        #expect(harness.errorText == nil)
    }

    @Test("a position outside the site brings the user back to the card before the photo")
    func outsideSite() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.precise = AttendanceSample.away

        await harness.flow.start()

        #expect(await eventually { harness.flow.blocker == .outsideSite })
        #expect(harness.flow.blocker?.message == .youAreOutsideTheAllowedSiteLocationRadiusForSelfie)
        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
        #expect(harness.uploads.requests.get().isEmpty)
    }

    @Test("a position found on the selfie screen that is outside the site also ends the attempt")
    func outsideSiteAfterScan() async {
        let harness = await AttendanceHarness(as: .guard)
        let gate = Gate()
        harness.location.gate = gate
        harness.location.precise = AttendanceSample.away
        await harness.flow.start()
        let scan = harness.scanModel()
        await scan.appear()
        harness.scanner.see(AttendanceSample.code)
        scan.disappear()
        #expect(harness.pushed == [.attendanceSelfie])

        await gate.open()

        #expect(await eventually { harness.flow.blocker == .outsideSite })
        #expect(harness.pushed.isEmpty)
        #expect(harness.flow.hasPendingScan == false)
    }

    @Test("a position without an address is still enough to go on")
    func noAddress() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.addresses.answer.set(nil)

        await harness.flow.start()

        #expect(await eventually { harness.flow.place != nil })
        #expect(harness.flow.place?.fullAddress == "")
        #expect(harness.flow.blocker == nil)
        #expect(harness.pushed == [.attendanceScan])
    }

    @Test("leaving the scanner without a code stops looking for the device; every new attempt looks again")
    func leaveScanner() async {
        let harness = await AttendanceHarness(as: .guard)
        let gate = Gate()
        harness.location.gate = gate
        await harness.flow.start()
        let scan = harness.scanModel()
        await scan.appear()

        harness.home.menu.navigation.pop()
        scan.disappear()
        await gate.open()
        try? await Task.sleep(for: .milliseconds(50))
        #expect(harness.flow.place == nil)
        #expect(harness.flow.blocker == nil)

        let next = Gate()
        harness.location.gate = next
        await harness.flow.start()
        #expect(harness.flow.place == nil)
        await next.open()
        #expect(await eventually { harness.flow.place != nil })
    }

    @Test("the button does nothing for an account that does not punch, or while the scanner is open")
    func ignored() async {
        let company = await AttendanceHarness(as: .company)
        await company.flow.start()
        #expect(company.pushed.isEmpty)
        #expect(company.location.asks.isEmpty)

        let harness = await AttendanceHarness(as: .guard)
        await harness.flow.start()
        #expect(await eventually { harness.flow.place != nil })
        let asks = harness.location.asks.count
        await harness.flow.start()
        #expect(harness.location.asks.count == asks)
        #expect(harness.pushed == [.attendanceScan])
    }

    @Test("signing out puts the flow back to its start")
    func signOut() async throws {
        let harness = await AttendanceHarness(as: .guard, schedule: nil)
        await harness.flow.start()
        #expect(harness.flow.blocker == .noSchedule)

        try await harness.home.session.signOut()

        #expect(harness.flow.blocker == nil)
        #expect(harness.flow.place == nil)
    }
}

@MainActor
@Suite("Attendance: finding the device")
struct DeviceLocatorTests {
    @Test("a precise position is asked for first, for fifteen seconds")
    func precise() async throws {
        let location = FakeLocation()
        let position = try await DeviceLocator(service: location).locate()

        #expect(position == AttendanceSample.atSite)
        #expect(location.asks == [.init(precision: .high, timeout: .seconds(15))])
        #expect(location.lastKnownAsks == 0)
    }

    @Test("then a rougher one for eight seconds, then whatever the device knew last")
    func fallbacks() async throws {
        let location = FakeLocation()
        location.precise = nil
        location.rough = AttendanceSample.away
        #expect(try await DeviceLocator(service: location).locate() == AttendanceSample.away)
        #expect(location.asks == [
            .init(precision: .high, timeout: .seconds(15)),
            .init(precision: .medium, timeout: .seconds(8)),
        ])

        location.rough = nil
        location.lastKnown = AttendanceSample.atSite
        #expect(try await DeviceLocator(service: location).locate() == AttendanceSample.atSite)

        location.lastKnown = nil
        #expect(try await DeviceLocator(service: location).locate() == nil)
    }

    @Test("without the permission, or with location switched off, no position is asked for")
    func refusals() async {
        let refused = FakeLocation()
        refused.status = .notAsked
        refused.answer = .refused
        await #expect(throws: LocationRefusal.permissionRefused) {
            try await DeviceLocator(service: refused).locate()
        }
        #expect(refused.permissionRequests == 1)
        #expect(refused.asks.isEmpty)

        let off = FakeLocation()
        off.isEnabled = false
        await #expect(throws: LocationRefusal.servicesDisabled) {
            try await DeviceLocator(service: off).locate()
        }
        #expect(off.asks.isEmpty)
    }

    @Test("distances are measured along the earth's surface")
    func distance() {
        let site = DevicePosition(latitude: AttendanceSample.site.latitude, longitude: AttendanceSample.site.longitude)
        let near = AttendanceSample.atSite.distance(to: site)
        let far = AttendanceSample.away.distance(to: site)

        #expect(near > 40 && near < 60)
        #expect(far > 2_900 && far < 3_100)
        #expect(site.distance(to: site) == 0)
        // One degree of longitude on the equator of the library's sphere.
        let degree = DevicePosition(latitude: 0, longitude: 0).distance(to: DevicePosition(latitude: 0, longitude: 1))
        #expect(abs(degree - 111_319.49) < 0.5)
    }

    @Test("an address in one line holds the parts that are known, in the Flutter app's order")
    func addressLine() {
        #expect(AttendanceSample.address.fullAddress == AttendanceSample.fullAddress)
        #expect(PlaceAddress(name: "Gate 2", locality: "Hawally", country: "Kuwait").fullAddress == "Gate 2, Hawally, Kuwait")
        #expect(PlaceAddress().fullAddress == "")
    }
}
