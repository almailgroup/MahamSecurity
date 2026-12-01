import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Attendance: from Home's button to the scanner")
struct AttendanceStartTests {
    @Test("a guard needs a profile picture to check in, and nothing else is asked first")
    func profilePictureNeeded() async {
        let harness = await AttendanceHarness(as: .guard, image: nil)
        harness.location.status = .notAsked

        await harness.flow.start()

        #expect(harness.errorText == .key(.pleaseUploadProfileImageFirstToCheckIn))
        #expect(harness.flow.confirmation == nil)
        #expect(harness.location.permissionRequests == 0)
    }

    @Test("a site supervisor checks in without a picture, and a guard checks out without one")
    func pictureNotAlwaysNeeded() async {
        let supervisor = await AttendanceHarness(as: .siteSupervisor, image: nil)
        await supervisor.flow.start()
        #expect(supervisor.flow.confirmation == .checkIn)

        let guardHarness = await AttendanceHarness(as: .guard, image: nil, attendance: AttendanceSample.open(since: 600))
        await guardHarness.flow.start()
        #expect(guardHarness.flow.confirmation == .checkOut)
        #expect(guardHarness.errorText == nil)
    }

    @Test("without a running schedule there is nothing to punch")
    func scheduleNeeded() async {
        let harness = await AttendanceHarness(as: .guard, schedule: nil)

        await harness.flow.start()

        #expect(harness.errorText == .key(.youDoNotHaveAnActiveScheduleAtTheMoment))
        #expect(harness.flow.confirmation == nil)
    }

    @Test("location switched off for the device is said before any permission is asked")
    func servicesOff() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.isEnabled = false
        harness.location.status = .notAsked

        await harness.flow.start()

        #expect(harness.errorText == .key(.pleaseEnableLocationServicesInSettings))
        #expect(harness.location.permissionRequests == 0)
        #expect(harness.flow.confirmation == nil)
    }

    @Test("a user who was never asked is asked, and a yes leads to the question")
    func permissionAsked() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.status = .notAsked
        harness.location.answer = .granted

        await harness.flow.start()

        #expect(harness.location.permissionRequests == 1)
        #expect(harness.flow.confirmation == .checkIn)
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
        #expect(harness.flow.confirmation == nil)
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

    @Test("the question can be confirmed only once the place is known")
    func confirmWaitsForPlace() async {
        let harness = await AttendanceHarness(as: .guard)
        let gate = Gate()
        harness.location.gate = gate

        await harness.flow.start()
        #expect(harness.flow.confirmation == .checkIn)
        #expect(harness.flow.canConfirm == false)
        harness.flow.confirm()
        #expect(harness.pushed.isEmpty)

        await gate.open()
        #expect(await eventually { harness.flow.canConfirm })
        #expect(harness.flow.place == PunchLocation(
            longitude: AttendanceSample.atSite.longitude,
            latitude: AttendanceSample.atSite.latitude,
            fullAddress: AttendanceSample.fullAddress,
            street: "Gulf Road",
            city: "Kuwait City",
            state: "Al Asimah",
            country: "Kuwait",
            zipCode: "15000"
        ))
        #expect(harness.addresses.asked.get() == [AttendanceSample.atSite])

        harness.flow.confirm()
        #expect(harness.pushed == [.attendanceScan])
        #expect(harness.flow.confirmation == nil)
    }

    @Test("the question names the punch: check in, or check out while a visit is open")
    func questionTexts() async {
        #expect(AttendanceFlow.Action.checkIn.title == .checkin)
        #expect(AttendanceFlow.Action.checkIn.question == .areYouSureWantToCheckin)
        #expect(AttendanceFlow.Action.checkOut.title == .checkout)
        #expect(AttendanceFlow.Action.checkOut.question == .areYouSureWantToCheckout)

        let harness = await AttendanceHarness(as: .siteSupervisor, attendance: AttendanceSample.open(since: 3_600))
        #expect(harness.flow.action == .checkOut)
    }

    @Test("a device that cannot be found closes the question with a message")
    func noPosition() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.location.precise = nil

        await harness.flow.start()

        #expect(await eventually { harness.flow.confirmation == nil })
        #expect(harness.errorText == .key(.locationUnavailable))
        #expect(harness.flow.place == nil)
        #expect(harness.pushed.isEmpty)
    }

    @Test("a position without an address does the same")
    func noAddress() async {
        let harness = await AttendanceHarness(as: .guard)
        harness.addresses.answer.set(nil)

        await harness.flow.start()

        #expect(await eventually { harness.flow.confirmation == nil })
        #expect(harness.errorText == .key(.locationUnavailable))
        #expect(harness.flow.canConfirm == false)
    }

    @Test("cancelling the question stops there, and every new attempt looks the place up again")
    func cancel() async {
        let harness = await AttendanceHarness(as: .guard)
        await harness.flow.start()
        #expect(await eventually { harness.flow.canConfirm })

        harness.flow.cancelConfirmation()
        #expect(harness.flow.confirmation == nil)
        harness.flow.confirm()
        #expect(harness.pushed.isEmpty)

        let gate = Gate()
        harness.location.gate = gate
        await harness.flow.start()
        #expect(harness.flow.place == nil)
        #expect(harness.flow.canConfirm == false)
        await gate.open()
        #expect(await eventually { harness.flow.canConfirm })
    }

    @Test("the button does nothing for an account that does not punch, or while the question is open")
    func ignored() async {
        let company = await AttendanceHarness(as: .company)
        await company.flow.start()
        #expect(company.flow.confirmation == nil)
        #expect(company.location.asks.isEmpty)

        let harness = await AttendanceHarness(as: .guard)
        await harness.flow.start()
        let asks = harness.location.asks.count
        await harness.flow.start()
        #expect(harness.location.asks.count == asks)
    }

    @Test("signing out puts the flow back to its start")
    func signOut() async throws {
        let harness = await AttendanceHarness(as: .guard)
        await harness.flow.start()
        #expect(await eventually { harness.flow.canConfirm })

        try await harness.home.session.signOut()

        #expect(harness.flow.confirmation == nil)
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
