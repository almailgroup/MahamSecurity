import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Realtime session")
struct RealtimeSessionTests {
    @Test("connecting sends the access token as it is")
    func connect() async {
        let harness = await HomeHarness.signedIn(as: .guard)

        await harness.realtime.connect()

        #expect(harness.socket.authorizations == ["access-1"])
        #expect(harness.socket.handledEvents.isSuperset(of: [
            "forceLogout", "notificationCount", "notification", "roleUpdated",
        ]))
    }

    @Test("nothing is connected without a session")
    func signedOut() async throws {
        let harness = await HomeHarness.signedIn(as: .guard)
        try await harness.session.signOut()

        await harness.realtime.connect()

        #expect(harness.socket.authorizations.isEmpty)
    }

    @Test("the unread count follows the server and is cleared with the session")
    func unreadCount() async throws {
        let harness = await HomeHarness.signedIn(as: .company)

        #expect(harness.home.unreadBadge == nil)
        harness.socket.deliver("notificationCount", ["count": 7])
        #expect(harness.unread.count == 7)
        #expect(harness.home.unreadBadge == "7")
        harness.socket.deliver("notificationCount", ["count": 120])
        #expect(harness.home.unreadBadge == "99+")
        harness.socket.deliver("notificationCount", ["total": 3])
        #expect(harness.unread.count == 120)

        try await harness.session.signOut()

        #expect(harness.unread.count == 0)
        #expect(harness.socket.disconnects == 1)
    }

    @Test("a forced logout with a payload ends the session; one without is ignored")
    func forceLogout() async {
        let harness = await HomeHarness.signedIn(as: .guard)

        harness.socket.deliver("forceLogout", .null)
        await Task.yield()
        #expect(harness.session.state == .signedIn)

        harness.socket.deliver("forceLogout", ["reason": "password_changed"])

        #expect(await eventually { harness.session.state == .signedOut })
    }

    @Test("a changed role fetches a staff member's permissions again, and nobody else's")
    func roleUpdated() async {
        let staff = await HomeHarness.signedIn(as: .companyRole, permissions: [.companyDashboard])
        let before = staff.menu.users.calls.get().permissions
        staff.socket.deliver("roleUpdated", [:])
        #expect(await eventually { staff.menu.users.calls.get().permissions == before + 1 })

        let owner = await HomeHarness.signedIn(as: .company)
        let ownerBefore = owner.menu.users.calls.get().permissions
        owner.socket.deliver("roleUpdated", [:])
        await Task.yield()
        #expect(owner.menu.users.calls.get().permissions == ownerBefore)
    }

    @Test("a new notification about something that waits for the user refreshes the badges")
    func pendingCounts() async {
        let harness = await HomeHarness.signedIn(as: .company)
        harness.menu.dashboard.outcome.set(.success(DashboardSummary([.pendingLeaveRequests: 2])))

        // An SOS changes no badge; neither does an update to an old notification.
        harness.socket.deliver("notification", ["type": "new", "data": ["notificationType": 1]])
        harness.socket.deliver("notification", ["type": "read", "data": ["notificationType": 4]])
        await Task.yield()
        #expect(harness.menu.dashboard.calls.get() == 0)

        harness.socket.deliver("notification", ["type": "new", "data": ["notificationType": 4]])
        #expect(await eventually { harness.menu.dashboard.calls.get() == 1 })

        harness.socket.deliver("notification", ["type": "new", "data": ["data": ["notificationType": "30"]]])
        #expect(await eventually { harness.menu.dashboard.calls.get() == 2 })
        #expect(harness.menu.counts.summary?[.pendingLeaveRequests] == 2)
    }

    @Test("the kinds that change badges are the Flutter app's")
    func kindsThatChangeBadges() {
        let changing = NotificationKind.allCases.filter(\.changesPendingCounts)
        #expect(changing.count == 50)
        let quiet: [NotificationKind] = [
            .sosNotification, .schedulingCreated, .sosRespond, .taskReminder, .announcementCreated,
            .sendNotification, .policyPosted, .chatMessage, .localDownload, .deliveryAssigned,
        ]
        #expect(quiet.allSatisfy { !$0.changesPendingCounts })
    }
}
