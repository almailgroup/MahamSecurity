import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Push notifications")
struct PushNotificationsTests {
    private let leave = PushSample.payload(["notificationType": "4", "leaveId": "leave-1"])

    // MARK: Permission

    @Test("permission is asked for once, at launch, before anything is known about the session")
    func permission() async {
        let harness = PushHarness.launching(as: .guard)

        await harness.push.start()
        await harness.push.start()

        #expect(harness.authorization.requests == 1)
        #expect(harness.session.state == .launching)
    }

    // MARK: Arriving while open

    @Test("a notification that arrives while the app is open is shown with its own sound")
    func shown() async {
        let harness = await PushHarness.signedIn(as: .guard)

        #expect(harness.push.received(leave) == .general(title: "New leave request", body: "Sara applied"))
        let sos = PushSample.payload(["notificationType": "1", "sosId": "sos-1"], title: "EMERGENCY!", body: "Help")
        #expect(harness.push.received(sos) == .emergency(title: "EMERGENCY!", body: "Help"))
        #expect(harness.push.received(PushSample.payload(["notificationType": "4"], title: nil)) == .none)
    }

    @Test("a notification about something waiting for the user refreshes the badges; an SOS does not")
    func pendingCounts() async {
        let harness = await PushHarness.signedIn(as: .company)
        harness.dashboard.outcome.set(.success(DashboardSummary([.pendingLeaveRequests: 3])))

        _ = harness.push.received(PushSample.payload(["notificationType": "1"], title: "EMERGENCY!"))
        _ = harness.push.received(PushSample.payload(["notificationType": "47"]))
        await Task.yield()
        #expect(harness.dashboard.calls.get() == 0)

        _ = harness.push.received(leave)

        #expect(await eventually { harness.counts.summary?[.pendingLeaveRequests] == 3 })
        #expect(harness.dashboard.calls.get() == 1)
    }

    @Test("an approved profile update fetches the profile again")
    func profileApproved() async {
        let harness = await PushHarness.signedIn(as: .guard)
        let before = harness.base.users.calls.get().profiles

        _ = harness.push.received(PushSample.payload(["notificationType": "20"]))

        #expect(await eventually { harness.base.users.calls.get().profiles == before + 1 })
    }

    @Test("nothing is refreshed without a session")
    func signedOutArrival() async {
        let harness = await PushHarness.signedOut()

        #expect(harness.push.received(leave) == .general(title: "New leave request", body: "Sara applied"))
        _ = harness.push.received(PushSample.payload(["notificationType": "20"]))
        await Task.yield()

        #expect(harness.dashboard.calls.get() == 0)
        #expect(harness.base.users.calls.get().profiles == 0)
    }

    // MARK: Taps

    @Test("a tap opens the screen on top of the notification list, on Home, and connects the socket")
    func tapWhileSignedIn() async {
        let harness = await PushHarness.signedIn(as: .guard)
        harness.navigation.select(.setting)
        harness.navigation.push(.language)

        await harness.push.opened(leave)

        #expect(harness.navigation.selection == .home)
        #expect(harness.homePath == [.notifications, .leaveDetails(id: "leave-1")])
        #expect(harness.navigation.path(for: .setting) == [.language])
        #expect(harness.socket.authorizations == ["access-1"])
        #expect(harness.notifications.actions.isEmpty)
    }

    @Test("a tap that launched the app is opened once the stored session has been read")
    func tapAtLaunch() async {
        let harness = PushHarness.launching(as: .company)

        await harness.push.opened(PushSample.payload(["notificationType": "2", "taskId": "task-1"]))
        #expect(harness.homePath.isEmpty)

        await harness.session.restore()

        #expect(await eventually { harness.homePath == [.notifications, .taskDetails(id: "task-1")] })
        #expect(harness.navigation.selection == .home)
    }

    @Test("a tap that launched the app is dropped when nobody is signed in, also after a later sign-in")
    func tapAtLaunchSignedOut() async throws {
        let harness = PushHarness(base: SessionHarness(
            signIn: StubAuthRepository.accepted(Sample.user(.guard)),
            profile: [.success(Sample.user(.guard))]
        ))

        await harness.push.opened(leave)
        await harness.session.restore()
        #expect(harness.session.state == .signedOut)

        try await harness.session.signIn(Sample.credentials)
        await Task.yield()
        await Task.yield()

        #expect(harness.session.state == .signedIn)
        #expect(harness.homePath.isEmpty)
    }

    @Test("a tap without a session opens nothing")
    func tapSignedOut() async {
        let harness = await PushHarness.signedOut()

        await harness.push.opened(leave)

        #expect(harness.homePath.isEmpty)
        #expect(harness.socket.authorizations.isEmpty)
    }

    @Test("a notification that names itself is marked read before it is opened")
    func markedRead() async {
        let harness = await PushHarness.signedIn(as: .guard)

        await harness.push.opened(PushSample.payload(["notificationType": "4", "notificationId": "n-1", "leaveId": "leave-1"]))

        #expect(harness.notifications.actions == [.markRead("n-1")])
        #expect(harness.homePath == [.notifications, .leaveDetails(id: "leave-1")])
    }

    @Test("the server's _id is what marks it read")
    func markedReadByDocumentID() async {
        let harness = await PushHarness.signedIn(as: .guard)

        await harness.push.opened(PushSample.payload(["notificationType": "4", "_id": "n-7", "leaveId": "leave-1"]))

        #expect(harness.notifications.actions == [.markRead("n-7")])
        #expect(harness.homePath == [.notifications, .leaveDetails(id: "leave-1")])
    }

    @Test("when marking it read fails, the screen still opens and no error is shown")
    func markReadFails() async {
        let harness = await PushHarness.signedIn(as: .guard)
        harness.notifications.failure.set(.noConnection)

        await harness.push.opened(PushSample.payload(["notificationType": "4", "notificationId": "n-1", "leaveId": "leave-1"]))

        #expect(harness.homePath == [.notifications, .leaveDetails(id: "leave-1")])
        #expect(harness.errorText == nil)
    }

    @Test("an unknown type and the download notice open nothing")
    func nothingToOpen() async {
        let harness = await PushHarness.signedIn(as: .guard)

        await harness.push.opened(PushSample.payload(["notificationType": "999"]))
        await harness.push.opened(PushSample.payload(["notificationType": "100", "filePath": "/tmp/report.pdf"]))
        await harness.push.opened(PushSample.payload([:]))

        #expect(harness.homePath.isEmpty)
        #expect(harness.socket.authorizations.isEmpty)
    }

    @Test("an SOS without its alert, and a guard's approval answer, show Home")
    func home() async {
        let harness = await PushHarness.signedIn(as: .guard)
        harness.navigation.push(.notifications)
        harness.navigation.select(.tasks)

        await harness.push.opened(PushSample.payload(["notificationType": "1"], title: "EMERGENCY!"))

        #expect(harness.navigation.selection == .home)
        #expect(harness.homePath.isEmpty)

        harness.navigation.push(.notifications)
        harness.navigation.select(.tasks)
        await harness.push.opened(PushSample.payload(["notificationType": "24"]))
        #expect(harness.navigation.selection == .home)
        #expect(harness.homePath.isEmpty)
    }

    @Test("a notification that only informs leaves the screen as it is")
    func informs() async {
        let harness = await PushHarness.signedIn(as: .company)
        harness.navigation.select(.setting)
        harness.navigation.push(.language)

        await harness.push.opened(PushSample.payload(["notificationType": "24"]))
        await harness.push.opened(PushSample.payload(["notificationType": "31"]))

        #expect(harness.navigation.selection == .setting)
        #expect(harness.navigation.path(for: .setting) == [.language])
    }

    @Test("a reply on a ticket that arrives while the app is open changes the ticket's status on the lists")
    func ticketReply() async {
        let harness = await PushHarness.signedIn(as: .guard)

        _ = harness.push.received(PushSample.payload(["notificationType": "11", "ticketId": "t-1", "status": "2"]))
        _ = harness.push.received(PushSample.payload(["notificationType": "11", "ticketId": "t-2", "status": "x"]))

        #expect(harness.supportTickets.statuses == ["t-1": .responded])
    }

    @Test("a chat message opens the chat directly on Home")
    func chat() async {
        let harness = await PushHarness.signedIn(as: .guard)

        await harness.push.opened(PushSample.payload(["notificationType": "59", "commonId": "c-1"]))

        #expect(harness.navigation.selection == .home)
        #expect(harness.homePath == [.chatConversation(ChatOpenArguments(commonID: "c-1"))])
    }

    @Test("Home is shown for exactly the Flutter app's cases")
    func leadsHome() {
        #expect(PushNotifications.leadsHome(.sosNotification, viewer: .company))
        #expect(PushNotifications.leadsHome(.sosRespond, viewer: .siteSupervisor))
        #expect(PushNotifications.leadsHome(.attendanceApprovalGranted, viewer: .guard))
        #expect(PushNotifications.leadsHome(.attendanceApprovalRejected, viewer: .guard))
        #expect(!PushNotifications.leadsHome(.attendanceApprovalGranted, viewer: .siteSupervisor))
        #expect(!PushNotifications.leadsHome(.manualEntryApproved, viewer: .guard))
        #expect(!PushNotifications.leadsHome(.sendNotification, viewer: .guard))
    }
}
