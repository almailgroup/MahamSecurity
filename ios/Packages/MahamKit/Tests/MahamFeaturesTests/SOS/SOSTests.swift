import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("SOS: raising an alert")
@MainActor
struct SOSAlertModelTests {
    @Test("a press counts down, finds the place and sends it with the note")
    func sends() async throws {
        let harness = await SOSHarness(.guard)
        let model = harness.alertModel()
        model.note = "Intruder at gate 2"

        await model.press()

        #expect(await eventually { harness.sos.sent.get().count == 1 && model.phase == .idle })
        let draft = try #require(harness.sos.sent.get().first)
        #expect(draft.position == SOSPosition(latitude: AttendanceSample.atSite.latitude, longitude: AttendanceSample.atSite.longitude))
        #expect(draft.fullAddress == AttendanceSample.fullAddress)
        #expect(draft.street == "Gulf Road")
        #expect(draft.city == "Kuwait City")
        #expect(draft.state == "Al Asimah")
        #expect(draft.country == "Kuwait")
        #expect(draft.zipCode == "15000")
        #expect(draft.message == "Intruder at gate 2")
        #expect(harness.menu.successText == .key(.sosAlertDesc))
    }

    @Test("on the SOS screen \"sent\" stays in place of the button until the screen is left")
    func sentInPlace() async throws {
        let harness = await SOSHarness(.guard)
        let model = harness.alertModel()
        harness.navigation.push(.sos)

        await model.press()

        #expect(await eventually { model.phase == .sent })
        #expect(harness.sos.sent.get().count == 1)
        // The screen says it; no banner on top of it.
        #expect(harness.menu.messages.current == nil)
        #expect(model.isBusy == false)

        // The camera of the photo picker or a sheet covers it: still sent.
        model.disappear()
        #expect(model.phase == .sent)

        harness.navigation.pop()
        model.disappear()
        #expect(model.phase == .idle)
    }

    @Test("another press after \"sent\" raises another alert")
    func pressAfterSent() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let model = harness.alertModel()
        harness.navigation.push(.sos)
        await model.press()
        #expect(await eventually { model.phase == .sent })

        await model.press()

        #expect(await eventually { harness.sos.sent.get().count == 2 && model.phase == .sent })
    }

    @Test("the countdown says the seconds left, one by one, and a cancel clears them")
    func secondsLeft() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let gates = (0..<5).map { _ in Gate() }
        let sleeps = Locked(0)
        let time = harness.time
        let timekeeper = Timekeeper(now: { time.now }, sleep: { _ in
            let index = sleeps.update { count -> Int in
                count += 1
                return count - 1
            }
            await gates[min(index, gates.count - 1)].pass()
        })
        let model = harness.alertModel(timekeeper: timekeeper)
        harness.navigation.push(.sos)

        await model.press()
        #expect(model.secondsLeft == 5)

        for (index, expected) in [4, 3, 2, 1].enumerated() {
            await gates[index].open()
            #expect(await eventually { model.secondsLeft == expected })
        }
        await gates[4].open()
        #expect(await eventually { model.phase == .sent })
        #expect(model.secondsLeft == nil)

        await model.press()
        #expect(model.secondsLeft == 5)
        model.cancel()
        #expect(model.secondsLeft == nil)
        #expect(model.phase == .idle)
    }

    @Test("the alert waits five seconds and can be called off meanwhile")
    func cancel() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let gate = Gate()
        let model = harness.alertModel(timekeeper: harness.held(by: gate))

        await model.press()
        #expect(model.phase == .countingDown)
        #expect(model.canCancel)
        #expect(await eventually { await gate.hasArrival })

        model.cancel()
        await gate.open()

        #expect(model.phase == .idle)
        try await Task.sleep(for: .milliseconds(50))
        #expect(harness.sos.sent.get().isEmpty)
        #expect(harness.menu.messages.current == nil)
    }

    @Test("from the third alert in five minutes a note is required; the window outlives the model")
    func noteWindow() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let model = harness.alertModel()

        await model.press()
        #expect(await eventually { harness.sos.sent.get().count == 1 && model.phase == .idle })
        #expect(!model.isNoteRequired)
        await model.press()
        #expect(await eventually { harness.sos.sent.get().count == 2 && model.phase == .idle })
        #expect(model.isNoteRequired)

        // A new launch reads the stored window.
        let relaunched = harness.alertModel()
        #expect(relaunched.isNoteRequired)
        await relaunched.press()
        #expect(harness.menu.errorText == .key(.pleaseEnterEmergencyNote))
        #expect(relaunched.phase == .idle)

        relaunched.note = "Fire"
        await relaunched.press()
        #expect(await eventually { harness.sos.sent.get().count == 3 && relaunched.phase == .idle })

        // Five minutes after the first press the count starts again.
        harness.time.advance(by: SOSAlertModel.windowLength)
        #expect(!relaunched.isNoteRequired)
    }

    @Test("a refused location permission shows the way to Settings instead of counting down")
    func permissionRefused() async throws {
        let harness = await SOSHarness(.guard)
        harness.location.status = .refused
        let model = harness.alertModel()

        await model.press()

        #expect(model.phase == .idle)
        #expect(model.permissionAlert == PermissionAlert(subject: .location, isPermanent: true))
        model.openSettings()
        #expect(harness.settings.opened == 1)
        #expect(model.permissionAlert == nil)
    }

    @Test("the screen asks for the location permission when it was never asked")
    func appearAsks() async throws {
        let harness = await SOSHarness(.guard)
        harness.location.status = .notAsked
        harness.location.answer = .granted
        let model = harness.alertModel()

        await model.appear()

        #expect(harness.location.permissionRequests == 1)
        #expect(model.permissionAlert == nil)
        #expect(harness.shakes.starts == 1)
    }

    @Test("location switched off for the device is said before anything starts")
    func servicesOff() async throws {
        let harness = await SOSHarness(.guard)
        harness.location.isEnabled = false
        let model = harness.alertModel()

        await model.press()

        #expect(model.phase == .idle)
        #expect(harness.menu.errorText == .key(.pleaseEnableLocationServicesInSettings))
        #expect(harness.menu.messages.current?.actionTitle == .openSettingsButtonLabel)
        harness.menu.messages.performAction()
        #expect(harness.settings.opened == 1)
    }

    @Test("no position cancels the alert with a message")
    func noPosition() async throws {
        let harness = await SOSHarness(.guard)
        harness.location.precise = nil
        let model = harness.alertModel()

        await model.press()

        #expect(await eventually { model.phase == .idle && harness.menu.errorText != nil })
        #expect(harness.menu.errorText == .key(.locationUnavailable))
        #expect(harness.sos.sent.get().isEmpty)
    }

    @Test("a refused alert shows the server's message and does not count")
    func refused() async throws {
        let harness = await SOSHarness(.guard)
        harness.sos.sendOutcome.set(.failure(.http(HTTPFailure(status: 422, message: "Address is required"))))
        let model = harness.alertModel()

        await model.press()

        #expect(await eventually { model.phase == .idle && harness.menu.errorText != nil })
        #expect(harness.menu.errorText == .verbatim("Address is required"))
        await model.press()
        #expect(await eventually { harness.sos.sent.get().count == 2 && model.phase == .idle })
        #expect(!model.isNoteRequired)
    }

    @Test("the note is checked as it is typed")
    func noteError() async throws {
        let harness = await SOSHarness(.guard)
        let model = harness.alertModel()
        #expect(model.noteError == nil)

        model.note = "a"
        #expect(model.noteError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.note = ""
        #expect(model.noteError == .key(.errorExtraInputRequired))
        model.note = "ok"
        #expect(model.noteError == nil)
    }

    @Test("company accounts cannot raise alerts")
    func companyCannotSend() async throws {
        let harness = await SOSHarness(.company)
        let model = harness.alertModel()

        await model.press()

        #expect(!model.isSender)
        #expect(model.phase == .idle)
    }

    @Test("a site supervisor may always open the screen; a guard only while checked in")
    func entryRule() {
        #expect(SOSAlertModel.mayOpen(accountType: .siteSupervisor, isCheckedIn: false))
        #expect(SOSAlertModel.mayOpen(accountType: .guard, isCheckedIn: true))
        #expect(!SOSAlertModel.mayOpen(accountType: .guard, isCheckedIn: false))
        #expect(!SOSAlertModel.mayOpen(accountType: .company, isCheckedIn: true))
    }

    @Test("sign-out stops the shake and forgets the note")
    func signOut() async throws {
        let harness = await SOSHarness(.guard)
        let model = harness.alertModel()
        await model.appear()
        model.note = "Help"

        try await harness.session.signOut()

        #expect(harness.shakes.stops == 1)
        #expect(model.note.isEmpty)
    }
}

@Suite("SOS: the shake")
@MainActor
struct SOSShakeTests {
    @Test("two firm shakes, more than half a second apart and within two seconds, raise an alert")
    func detector() {
        var detector = ShakeDetector()
        let start = Date(timeIntervalSince1970: 0)
        let readings: [(Double, TimeInterval)] = [
            (9.8, 0), (16, 0),
            // Too soon: the same shake.
            (16, 0.3),
            (16, 0.8),
            // After a pause of more than two seconds the count starts again.
            (20, 5), (20, 7.5), (20, 8.5),
        ]
        var results: [Bool] = []
        for (magnitude, offset) in readings {
            results.append(detector.register(magnitude: magnitude, at: start.addingTimeInterval(offset)))
        }

        #expect(results == [false, false, false, true, false, false, true])
    }

    @Test("a shake brings up the SOS screen and starts the countdown")
    func shakeOpensScreen() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let gate = Gate()
        let model = harness.alertModel(timekeeper: harness.held(by: gate))
        await model.appear()

        await model.shaken()

        #expect(harness.pushed == [.sos])
        #expect(model.phase == .countingDown)
        model.cancel()
        await gate.open()
    }

    @Test("a shake on the SOS screen does not open it again")
    func shakeOnScreen() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let gate = Gate()
        let model = harness.alertModel(timekeeper: harness.held(by: gate))
        harness.navigation.push(.sos)

        await model.shaken()

        #expect(harness.pushed == [.sos])
        model.cancel()
        await gate.open()
    }

    @Test("a guard who is not checked in is told so")
    func shakeNotCheckedIn() async throws {
        let harness = await SOSHarness(.guard)
        harness.checkedIn.set(false)
        let model = harness.alertModel()

        await model.shaken()

        #expect(harness.pushed.isEmpty)
        #expect(harness.menu.errorText == .key(.sosAlertMessage))

        // The message carries the way to check in.
        #expect(harness.menu.messages.current?.actionTitle == .attendanceCheckIn)
        harness.menu.messages.performAction()
        #expect(harness.checkIns.get() == 1)
        #expect(harness.menu.messages.current == nil)
    }

    @Test("readings reach the detector once the screen was visited")
    func readings() async throws {
        let harness = await SOSHarness(.siteSupervisor)
        let model = harness.alertModel()
        await model.appear()

        harness.shakes.read(16)
        harness.time.advance(by: 1)
        harness.shakes.read(16)

        // The shake brought the screen up, so "sent" shows there.
        #expect(await eventually { harness.sos.sent.get().count == 1 && model.phase == .sent })
        #expect(harness.pushed == [.sos])
    }
}

@Suite("SOS: the history")
@MainActor
struct SOSHistoryTests {
    @Test("staff need sos_list; everyone else sees the history")
    func access() async throws {
        for (type, permissions, allowed) in [
            (AccountType.guard, [PermissionKey](), true),
            (.siteSupervisor, [], true),
            (.company, [], true),
            (.companyRole, [], false),
            (.companyRole, [.sosList], true),
        ] {
            let harness = await SOSHarness(type, permissions: permissions)
            #expect(harness.history().canView == allowed)
        }
    }

    @Test("rows are grouped under Today, Yesterday and the date, in the company's time")
    func sections() async throws {
        let harness = await SOSHarness(.guard)
        harness.sos.pages.set([1: .success(SOSHistoryPage(alerts: [
            // 15 November, 00:30 in Kuwait: today.
            SOSSample.alert("sos-1", createdAt: "2023-11-14T21:30:00Z"),
            // 14 November, 22:05 in Kuwait: yesterday.
            SOSSample.alert("sos-2", message: "  ", createdAt: "2023-11-14T19:05:00Z", address: nil),
            SOSSample.alert("sos-3", createdAt: "2023-11-01T08:00:00Z", sender: PersonSummary(id: harness.session.user?.id)),
        ], total: 3))])
        let model = harness.history()

        await model.start()
        let sections = model.sections(languageCode: "en")

        #expect(sections.map(\.title) == [.key(.today), .key(.yesterday), .verbatim("01 Nov 2023")])
        let first = try #require(sections.first?.rows.first)
        #expect(first.sender?.name == "Ali hassan")
        #expect(first.sender?.accountType == LKey("securityEmployee"))
        #expect(first.sender?.employeeType == "Bodyguard")
        #expect(first.time == "12:30 AM")
        #expect(first.location == "Gulf Road, Kuwait City")
        let second = try #require(sections[1].rows.first)
        #expect(second.message == nil)
        #expect(second.location == "29.37630, 47.97760")
        // The viewer's own alert names nobody.
        #expect(sections[2].rows.first?.sender == nil)

        let entries = model.entries(languageCode: "en")
        #expect(entries["sos-1"]?.heading == .key(.today))
        #expect(entries["sos-2"]?.heading == .key(.yesterday))
        #expect(entries.count == 3)
    }

    @Test("a position opens in the system's Maps app")
    func mapsLink() {
        let url = SOSPosition(latitude: 29.3763, longitude: 47.9776).mapsURL
        #expect(url?.absoluteString == "https://maps.apple.com/?ll=29.376300,47.977600&q=29.376300,47.977600")
    }

    @Test("the filter sends its days, starts from the year before last and can be cleared")
    func filter() async throws {
        let harness = await SOSHarness(.guard)
        let model = harness.history()
        await model.start()

        var draft = model.makeFilterDraft()
        #expect(draft.clock.dayText(draft.earliestDate) == "2021-01-01")
        #expect(draft.clock.dayText(draft.latestDate) == "2023-11-15")
        draft.setFromDate(LeaveSample.day("2023-11-01"))
        draft.setToDate(LeaveSample.day("2023-11-10"))
        await model.apply(draft)

        #expect(model.isFilterApplied)
        #expect(harness.sos.historyRequests.get().last == "2023-11-01|2023-11-10|1")

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.sos.historyRequests.get().last == "-|-|1")
    }

    @Test("a row opens its alert, and the list is fetched again on return")
    func openAndReturn() async throws {
        let harness = await SOSHarness(.guard)
        harness.sos.pages.set([1: .success(SOSHistoryPage(alerts: [SOSSample.alert("sos-1")], total: 1))])
        let model = harness.history()
        await model.start()
        await model.reappeared()
        #expect(harness.sos.historyRequests.get().count == 1)

        let row = try #require(model.sections(languageCode: "en").first?.rows.first)
        model.open(row)
        await model.reappeared()

        #expect(harness.pushed == [.sosAlertDetails(id: "sos-1")])
        #expect(harness.sos.historyRequests.get().count == 2)
    }

    @Test("the export is offered with rows, sends the days and names the file")
    func export() async throws {
        let harness = await SOSHarness(.company)
        let model = harness.history()
        await model.start()
        #expect(!model.canExport)

        harness.sos.pages.set([1: .success(SOSHistoryPage(alerts: [SOSSample.alert("sos-1")], total: 1))])
        await model.list.reload()
        await model.export(.pdf)

        #expect(harness.sos.exports.get() == ["-|-|2"])
        let saved = try #require(harness.files.saved.get().first)
        #expect(saved.name.hasPrefix("sos-history-"))
        #expect(saved.name.hasSuffix(".pdf"))
        #expect(model.exportedFile != nil)
        #expect(harness.menu.successText == .key(.fileDownloadedSuccessfully))
    }
}

@Suite("SOS: one alert")
@MainActor
struct SOSAlertDetailsTests {
    @Test("the alert is shown with its time, place, sender and answers")
    func load() async throws {
        let harness = await SOSHarness(.company)
        harness.sos.detailOutcome.set(.success(SOSSample.alert("sos-1", replies: [
            SOSReply(id: "r-1", message: "On our way", createdAt: HomeSample.date("2023-11-14T21:40:00Z"),
                     user: PersonSummary(id: "c-1", name: "owner", accountType: .company)),
            SOSReply(id: "r-2", message: " "),
        ])))
        let model = harness.details()

        await model.load()

        #expect(model.phase == .loaded)
        let details = try #require(model.details(languageCode: "en"))
        #expect(details.message == "Intruder at gate 2")
        #expect(details.time == "Nov 14, 2023 \u{2022} 10:05 PM")
        #expect(details.location == "Gulf Road, Kuwait City")
        #expect(details.position == SOSPosition(latitude: 29.3763, longitude: 47.9776))
        #expect(details.sender.name == "Ali hassan")
        #expect(details.replies.map(\.text) == ["On our way", "\u{2014}"])
        #expect(details.replies.first?.person.accountType == LKey("companyManagement"))
        #expect(details.replies.first?.time == "Nov 15, 2023 \u{2022} 12:40 AM")
    }

    @Test("an alert that cannot be read says so")
    func loadFails() async throws {
        let harness = await SOSHarness(.guard)
        let model = harness.details()

        await model.load()

        #expect(model.phase == .failed(SOSAlertDetailsModel.loadFailure))
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
    }

    @Test("only the company owner may answer")
    func whoMayReply() async throws {
        for (type, allowed) in [(AccountType.company, true), (.companyRole, false), (.siteSupervisor, false), (.guard, false)] {
            let harness = await SOSHarness(type, permissions: [.sosList])
            harness.sos.detailOutcome.set(.success(SOSSample.alert("sos-1")))
            let model = harness.details()
            await model.load()
            #expect(model.canReply == allowed)
        }
    }

    @Test("an answer is sent trimmed and added under the alert in the owner's name")
    func reply() async throws {
        let harness = await SOSHarness(.company)
        harness.sos.detailOutcome.set(.success(SOSSample.alert("sos-1")))
        let model = harness.details()
        await model.load()

        let blank = await model.reply("   ")
        #expect(!blank)
        #expect(harness.sos.replies.get().isEmpty)
        let sent = await model.reply("  On our way ")
        #expect(sent)

        #expect(harness.sos.replies.get() == ["sos-1|On our way"])
        let added = try #require(model.alert?.replies.last)
        #expect(added.message == "On our way")
        #expect(added.user?.name == harness.session.user?.name)
        #expect(added.user?.accountType == .company)
        #expect(harness.menu.successText == .key(.sosAlertDetailsReplySubmitted))
    }

    @Test("a refused answer keeps the list as it was")
    func replyRefused() async throws {
        let harness = await SOSHarness(.company)
        harness.sos.detailOutcome.set(.success(SOSSample.alert("sos-1")))
        harness.sos.replyOutcome.set(.failure(.http(HTTPFailure(status: 422, message: "Message too short"))))
        let model = harness.details()
        await model.load()

        let sent = await model.reply("k")
        #expect(!sent)

        #expect(model.alert?.replies.isEmpty == true)
        #expect(harness.menu.errorText == .verbatim("Message too short"))
    }

    @Test("staff without sos_list do not load the alert")
    func denied() async throws {
        let harness = await SOSHarness(.companyRole)
        let model = harness.details()

        await model.load()

        #expect(!model.canView)
        #expect(harness.sos.detailRequests.get().isEmpty)
    }
}

@Suite("SOS: the menu row")
@MainActor
struct SOSMenuTests {
    @Test("a guard who is not checked in is told so; a checked-in guard and a site supervisor go to the screen")
    func gate() async throws {
        let notCheckedIn = await MenuHarness.signedIn(as: .guard)
        let checkIns = Locked(0)
        let menu = ProfileMenuModel(
            session: notCheckedIn.session,
            navigation: notCheckedIn.navigation,
            counts: notCheckedIn.counts,
            users: notCheckedIn.users,
            messages: notCheckedIn.messages,
            isCheckedIn: { false },
            checkIn: { checkIns.update { $0 += 1 } }
        )
        menu.select(.open(.sos))
        #expect(notCheckedIn.pushed.isEmpty)
        #expect(notCheckedIn.errorText == .key(.sosAlertMessage))
        #expect(notCheckedIn.messages.current?.actionTitle == .attendanceCheckIn)
        notCheckedIn.messages.performAction()
        #expect(checkIns.get() == 1)

        let checkedIn = await MenuHarness.signedIn(as: .guard)
        ProfileMenuModel(
            session: checkedIn.session,
            navigation: checkedIn.navigation,
            counts: checkedIn.counts,
            users: checkedIn.users,
            messages: checkedIn.messages,
            isCheckedIn: { true }
        ).select(.open(.sos))
        #expect(checkedIn.pushed == [.sos])

        let supervisor = await MenuHarness.signedIn(as: .siteSupervisor)
        supervisor.profileMenu().select(.open(.sos))
        #expect(supervisor.pushed == [.sos])
    }
}
