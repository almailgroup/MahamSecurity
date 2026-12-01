import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Notification list")
struct NotificationsModelTests {
    private static func notification(
        _ id: String,
        _ kind: NotificationKind = .sendNotification,
        hoursAgo: Double? = 0,
        isRead: Bool = false
    ) -> AppNotification {
        AppNotification(
            id: id,
            kind: kind,
            isRead: isRead,
            createdAt: hoursAgo.map { HomeSample.now.addingTimeInterval(-$0 * 3600) }
        )
    }

    private func loaded(
        _ notifications: [AppNotification],
        total: Int? = nil,
        as accountType: AccountType = .guard
    ) async -> (HomeHarness, NotificationsModel) {
        let harness = await HomeHarness.signedIn(as: accountType)
        harness.notifications.pages.set([
            1: .success(NotificationPage(notifications: notifications, total: total ?? notifications.count)),
        ])
        let model = harness.notificationsModel()
        await model.list.loadIfNeeded()
        return (harness, model)
    }

    @Test("the list is loaded ten at a time and more as the end is reached")
    func paging() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        let first = (1...10).map { Self.notification("n-\($0)") }
        let second = [Self.notification("n-11")]
        harness.notifications.pages.set([
            1: .success(NotificationPage(notifications: first, total: 11)),
            2: .success(NotificationPage(notifications: second, total: 11)),
        ])
        let model = harness.notificationsModel()
        #expect(model.showsMenu == false)

        await model.list.loadIfNeeded()
        #expect(model.list.items.count == 10)
        #expect(model.list.hasMore)
        #expect(model.showsMenu)

        await model.list.rowAppeared(first[9])
        #expect(model.list.items.count == 11)
        #expect(model.list.hasMore == false)
        #expect(harness.notifications.calls.get() == [.list(page: 1, limit: 10), .list(page: 2, limit: 10)])
    }

    @Test("a failed first load shows the error state and retry loads the list")
    func loadFailure() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.notifications.pages.set([1: .failure(.noConnection)])
        let model = harness.notificationsModel()

        await model.list.loadIfNeeded()
        #expect(model.list.phase == .failed(APIError.noConnection.summary))

        harness.notifications.pages.set([1: .success(NotificationPage(notifications: [], total: 0))])
        await model.list.reload()
        #expect(model.list.isEmpty)
    }

    @Test("notifications are grouped by their age in the company's days, in the list's order")
    func groups() async {
        // It is 01:13 on the 15th in Kuwait: two hours ago was yesterday there.
        let (_, model) = await loaded([
            Self.notification("now", hoursAgo: 0.5),
            Self.notification("yesterday", hoursAgo: 2),
            Self.notification("week", hoursAgo: 24 * 6),
            Self.notification("also-yesterday", hoursAgo: 20),
            Self.notification("month", hoursAgo: 24 * 20),
            Self.notification("old", hoursAgo: 24 * 45),
            Self.notification("undated", hoursAgo: nil),
        ])

        #expect(model.groups.map(\.label) == [.today, .yesterday, .lastSevenDays, .lastThirtyDays, .older])
        #expect(model.groups.map { $0.notifications.map(\.id) } == [
            ["now"], ["yesterday", "also-yesterday"], ["week"], ["month"], ["old", "undated"],
        ])
    }

    @Test("each notification shows how long ago it arrived")
    func age() async {
        let (_, model) = await loaded([])

        #expect(model.age(of: Self.notification("a", hoursAgo: 0)) == .key(.justNow))
        #expect(model.age(of: Self.notification("b", hoursAgo: 5)) == .verbatim("5h"))
        #expect(model.age(of: Self.notification("c", hoursAgo: 72)) == .verbatim("3d"))
        #expect(model.age(of: Self.notification("d", hoursAgo: nil)) == nil)
    }

    @Test("tapping an unread notification opens what it is about and marks it read")
    func openUnread() async {
        var leave = Self.notification("n-1", .leaveApplied)
        leave.leave = .init(id: "leave-1")
        let (harness, model) = await loaded([leave, Self.notification("n-2")])

        await model.open(leave)

        #expect(harness.pushed == [.leaveDetails(id: "leave-1")])
        #expect(harness.notifications.actions == [.markRead("n-1")])
        #expect(model.list.items.map(\.isRead) == [true, false])
    }

    @Test("a read notification is opened without telling the server again")
    func openRead() async {
        let read = Self.notification("n-1", .peerVerificationAssigned, isRead: true)
        let (harness, model) = await loaded([read])

        await model.open(read)

        #expect(harness.pushed == [.peerVerifications])
        #expect(harness.notifications.actions.isEmpty)
    }

    @Test("a notification that leads nowhere is only marked read")
    func openInforming() async {
        let broadcast = Self.notification("n-1", .sendNotification)
        let (harness, model) = await loaded([broadcast])

        await model.open(broadcast)

        #expect(harness.pushed.isEmpty)
        #expect(harness.notifications.actions == [.markRead("n-1")])
        #expect(model.list.items[0].isRead)
    }

    @Test("a chat message leaves the list for the chat on Home")
    func openChat() async {
        let chat = Self.notification("n-1", .chatMessage)
        let (harness, model) = await loaded([chat])
        harness.menu.navigation.push(.notifications)

        await model.open(chat)

        #expect(harness.menu.navigation.selection == .home)
        #expect(harness.pushed == [.chat])
    }

    @Test("when marking fails the notification stays unread and the reason is shown")
    func markReadFailure() async {
        let unread = Self.notification("n-1")
        let (harness, model) = await loaded([unread])
        harness.notifications.failure.set(.http(HTTPFailure(status: 404, message: "Notification not found")))

        await model.markRead(unread)

        #expect(model.list.items[0].isRead == false)
        #expect(harness.menu.errorText == .verbatim("Notification not found"))
    }

    @Test("a second tap while the first is being sent does not send it again")
    func markReadOnce() async {
        let unread = Self.notification("n-1")
        let (harness, model) = await loaded([unread])
        let gate = Gate()
        harness.notifications.gate.set(gate)

        let first = Task { await model.markRead(unread) }
        #expect(await eventually { await gate.hasArrival })
        await model.markRead(unread)
        await gate.open()
        await first.value

        #expect(harness.notifications.actions == [.markRead("n-1")])
    }

    @Test("read all marks every loaded notification and says so")
    func markAllRead() async {
        let (harness, model) = await loaded([
            Self.notification("n-1"), Self.notification("n-2", isRead: true), Self.notification("n-3"),
        ])

        await model.markAllRead()

        #expect(harness.notifications.actions == [.markAllRead])
        #expect(model.list.items.map(\.isRead) == [true, true, true])
        #expect(harness.menu.successText == .key(.allNotificationReadSuccessfully))
        #expect(model.isWorking == false)
    }

    @Test("when read all fails nothing changes and the reason is shown")
    func markAllReadFailure() async {
        let (harness, model) = await loaded([Self.notification("n-1")])
        harness.notifications.failure.set(.timeout)

        await model.markAllRead()

        #expect(model.list.items[0].isRead == false)
        #expect(harness.menu.errorText == .key(.timeoutErrorMessage))
        #expect(harness.menu.successText == nil)
    }

    @Test("deleting one notification removes its row and says so")
    func deleteOne() async {
        let (harness, model) = await loaded([Self.notification("n-1"), Self.notification("n-2")])

        await model.delete(model.list.items[0])

        #expect(harness.notifications.actions == [.delete("n-1")])
        #expect(model.list.items.map(\.id) == ["n-2"])
        #expect(harness.menu.successText == .key(.notificationDeleteSuccessfully))
    }

    @Test("a refused deletion keeps the row")
    func deleteFailure() async {
        let (harness, model) = await loaded([Self.notification("n-1")])
        harness.notifications.failure.set(.noConnection)

        await model.delete(model.list.items[0])

        #expect(model.list.items.count == 1)
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
    }

    @Test("delete all empties the list without fetching it again, and the menu goes away")
    func deleteAll() async {
        let (harness, model) = await loaded((1...10).map { Self.notification("n-\($0)") }, total: 25)
        #expect(model.list.hasMore)

        await model.deleteAll()

        #expect(harness.notifications.actions == [.deleteAll])
        #expect(harness.notifications.calls.get().count == 2)
        #expect(model.list.isEmpty)
        #expect(model.list.hasMore == false)
        #expect(model.showsMenu == false)
        #expect(harness.menu.successText == .key(.allNotificationDeleteSuccessfully))
    }

    @Test("the screen is blocked while an action is on its way, and a second one is not started")
    func working() async {
        let (harness, model) = await loaded([Self.notification("n-1")])
        let gate = Gate()
        harness.notifications.gate.set(gate)

        let deletion = Task { await model.deleteAll() }
        #expect(await eventually { model.isWorking })
        await model.markAllRead()
        await gate.open()
        await deletion.value

        #expect(harness.notifications.actions == [.deleteAll])
        #expect(model.isWorking == false)
    }

    @Test("a long message, or one of several lines, is offered shortened")
    func longMessages() {
        #expect(NotificationsModel.isLong("Short") == false)
        #expect(NotificationsModel.isLong(String(repeating: "a", count: 90)) == false)
        #expect(NotificationsModel.isLong(String(repeating: "a", count: 91)))
        #expect(NotificationsModel.isLong("Two\nlines"))
    }

    @Test("the list's texts are written for the signed-in user")
    func textWriter() async {
        var leave = Self.notification("n-1", .leaveAppliedOnBehalf)
        let (harness, model) = await loaded([], as: .guard)
        leave.leave = .init(userID: harness.session.user?.id)
        let text = model.text(languageCode: "en") { key, _ in key.rawValue }

        #expect(text.title(of: leave) == "leaveAssigned")
    }
}
