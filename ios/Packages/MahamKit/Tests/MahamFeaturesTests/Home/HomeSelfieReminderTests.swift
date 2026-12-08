import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Home: the selfie reminder card")
struct HomeSelfieReminderTests {
    private let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { HomeSample.now })

    private static func reminder(
        _ id: String = "n-1",
        _ kind: NotificationKind = .attendanceAlert,
        hoursAgo: Double = 1,
        isRead: Bool = false,
        reminderID: String? = "reminder-1"
    ) -> AppNotification {
        var notification = AppNotification(
            id: id,
            kind: kind,
            isRead: isRead,
            createdAt: HomeSample.now.addingTimeInterval(-hoursAgo * 3600)
        )
        notification.attendanceID = "visit-9"
        notification.selfieReminderID = reminderID
        return notification
    }

    private static func page(_ notifications: [AppNotification]) -> [Int: Result<NotificationPage, APIError>] {
        [1: .success(NotificationPage(notifications: notifications, total: notifications.count))]
    }

    @Test("an unread reminder of today shows on Home, for guards and site supervisors", arguments: [
        AccountType.guard, .siteSupervisor,
    ])
    func shows(accountType: AccountType) async {
        let harness = await HomeHarness.signedIn(as: accountType)
        harness.notifications.pages.set(Self.page([
            Self.reminder("other", .sendNotification),
            Self.reminder("n-1"),
        ]))

        await harness.home.appear()

        #expect(harness.home.selfieReminder?.id == "n-1")
        #expect(harness.notifications.calls.get().contains(.list(page: 1, limit: PagedList<AppNotification>.defaultPageSize)))
    }

    @Test("a reminder that was read, arrived yesterday or is not a reminder shows no card")
    func rule() {
        // HomeSample.now is 01:13 in Kuwait: three hours earlier was yesterday there.
        #expect(HomeModel.pendingSelfieReminder(in: [Self.reminder(isRead: true)], viewer: .guard, clock: clock) == nil)
        #expect(HomeModel.pendingSelfieReminder(in: [Self.reminder(hoursAgo: 3)], viewer: .guard, clock: clock) == nil)
        #expect(HomeModel.pendingSelfieReminder(in: [Self.reminder("n-2", .sendNotification)], viewer: .guard, clock: clock) == nil)
        // Only guards and site supervisors answer a reminder.
        #expect(HomeModel.pendingSelfieReminder(in: [Self.reminder()], viewer: .company, clock: clock) == nil)

        let warning = Self.reminder("w-1", .selfieReminderWarning)
        #expect(HomeModel.pendingSelfieReminder(in: [warning], viewer: .guard, clock: clock)?.id == "w-1")
    }

    @Test("\"Capture Selfie\" opens the reminder as its notification does and marks it read")
    func opens() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.notifications.pages.set(Self.page([Self.reminder("w-1", .selfieReminderWarning)]))
        await harness.home.appear()

        await harness.home.openSelfieReminder()

        #expect(harness.pushed == [.selfieVerification(SelfieVerificationArguments(
            attendanceID: "visit-9",
            selfieReminderID: "reminder-1",
            isWarning: true
        ))])
        #expect(harness.notifications.actions == [.markRead("w-1")])
        #expect(harness.home.selfieReminder == nil)
    }

    @Test("a failed read of the notifications is not shown: the bell still leads to the reminder")
    func failureIsSilent() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.notifications.pages.set([1: .failure(.noConnection)])

        await harness.home.appear()

        #expect(harness.home.selfieReminder == nil)
        #expect(harness.menu.messages.current == nil)
    }

    @Test("a company's Home does not read the notifications for the card")
    func companyDoesNotAsk() async {
        let harness = await HomeHarness.signedIn(as: .company)

        await harness.home.appear()

        #expect(harness.notifications.calls.get().isEmpty)
        #expect(harness.home.selfieReminder == nil)
    }

    @Test("sign-out forgets the card")
    func signOut() async throws {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.notifications.pages.set(Self.page([Self.reminder()]))
        await harness.home.appear()
        #expect(harness.home.selfieReminder != nil)

        try await harness.menu.session.signOut()

        #expect(harness.home.selfieReminder == nil)
    }
}
