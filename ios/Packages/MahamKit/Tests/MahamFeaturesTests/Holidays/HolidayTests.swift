import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubHolidayRepository: HolidayRepository, @unchecked Sendable {
    struct Added: Sendable, Equatable {
        let title: String
        let day: String
    }

    let pages = Locked<[Int: Result<HolidayPage, APIError>]>([:])
    let reads = Locked<[Int]>([])
    let added = Locked<[Added]>([])
    let deleted = Locked<[String]>([])
    let writeOutcome = Locked<Result<Void, APIError>>(.success(()))

    func holidays(page: Int, limit: Int) async throws -> HolidayPage {
        reads.update { $0.append(page) }
        return try pages.get()[page]?.get() ?? HolidayPage()
    }

    func addHoliday(title: String, day: String) async throws {
        added.update { $0.append(Added(title: title, day: day)) }
        try writeOutcome.get().get()
    }

    func deleteHoliday(id: String) async throws {
        deleted.update { $0.append(id) }
        try writeOutcome.get().get()
    }
}

enum HolidaySample {
    /// 10:00 on 20 January 2026 in Kuwait.
    static let now = ISO8601DateFormatter().date(from: "2026-01-20T07:00:00Z")!

    /// Midnight in Kuwait, as the server stores a holiday.
    static func holiday(_ id: String, day: String, title: String = "National Day") -> Holiday {
        Holiday(id: id, title: title, date: ISO8601DateFormatter().date(from: "\(day)T00:00:00+03:00"))
    }

    static func user(_ accountType: AccountType) -> User {
        var user = HomeSample.user(accountType)
        user.attendanceTimezone = "Asia/Kuwait"
        return user
    }
}

@MainActor
struct HolidayHarness {
    let menu: MenuHarness
    let holidays = StubHolidayRepository()
    let changes = HolidayChangeLog()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HolidaySample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list() -> HolidayListModel {
        HolidayListModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            holidays: holidays,
            changes: changes,
            now: { HolidaySample.now }
        )
    }

    func form(taken: Set<String> = []) -> HolidayFormModel {
        HolidayFormModel(
            arguments: HolidayFormArguments(takenDays: taken),
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            holidays: holidays,
            changes: changes,
            now: { HolidaySample.now }
        )
    }
}

@MainActor
@Suite("Holidays: the list")
struct HolidayListTests {
    @Test("the owner may change holidays; staff need the view key to see and both keys to change")
    func access() async {
        let owner = await HolidayHarness(.company).list()
        #expect(owner.canView && owner.canAdd && owner.canDelete)

        let viewer = await HolidayHarness(.companyRole, permissions: [.holidaySettingView]).list()
        #expect(viewer.canView && !viewer.canAdd && !viewer.canDelete)

        let editor = await HolidayHarness(.companyRole, permissions: [.holidaySettingView, .holidaySettingUpdate]).list()
        #expect(editor.canAdd && editor.canDelete)

        let blind = await HolidayHarness(.companyRole, permissions: [.holidaySettingUpdate]).list()
        #expect(!blind.canView && !blind.canAdd)

        let guardModel = await HolidayHarness(.guard).list()
        #expect(!guardModel.canView)
    }

    @Test("a card shows the company's day: month, day, date and weekday in the app's language")
    func card() async {
        let harness = await HolidayHarness(.company)
        let model = harness.list()
        let card = model.card(for: HolidaySample.holiday("h-1", day: "2026-02-25"), languageCode: "en")
        #expect(card.month == "Feb" && card.dayOfMonth == "25" && card.date == "2026-02-25" && card.weekday == "Wednesday")
        #expect(card.canDelete && card.title == "National Day")

        let arabic = model.card(for: HolidaySample.holiday("h-1", day: "2026-02-25"), languageCode: "ar")
        #expect(arabic.date == "2026-02-25" && arabic.dayOfMonth == "25")
        #expect(arabic.weekday != "Wednesday")

        let viewer = await HolidayHarness(.companyRole, permissions: [.holidaySettingView]).list()
        #expect(!viewer.card(for: HolidaySample.holiday("h-1", day: "2026-02-25"), languageCode: "en").canDelete)
    }

    @Test("add opens the form with the days already listed; a save loads the list again")
    func add() async {
        let harness = await HolidayHarness(.company)
        harness.holidays.pages.set([1: .success(HolidayPage(holidays: [
            HolidaySample.holiday("h-1", day: "2026-02-25"),
            HolidaySample.holiday("h-2", day: "2026-02-26"),
        ], total: 2))])
        let model = harness.list()
        await model.start()

        model.add()
        #expect(harness.menu.pushed == [.holidayForm(HolidayFormArguments(takenDays: ["2026-02-25", "2026-02-26"]))])

        await model.reappeared()
        #expect(harness.holidays.reads.get() == [1])
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.holidays.reads.get() == [1, 1])
    }

    @Test("delete removes the row and says so; a failure keeps it")
    func delete() async {
        let harness = await HolidayHarness(.company)
        harness.holidays.pages.set([1: .success(HolidayPage(holidays: [
            HolidaySample.holiday("h-1", day: "2026-02-25"),
            HolidaySample.holiday("h-2", day: "2026-02-26"),
        ]))])
        let model = harness.list()
        await model.start()
        #expect(model.deleteQuestion.isDestructive && model.deleteQuestion.message == .key(.deleteDesc))

        await model.delete(HolidaySample.holiday("h-1", day: "2026-02-25"))
        #expect(harness.holidays.deleted.get() == ["h-1"])
        #expect(model.list.items.map(\.id) == ["h-2"])
        #expect(harness.menu.successText == .key(.holidayDeletedSuccessfully))

        harness.holidays.writeOutcome.set(.failure(.noConnection))
        await model.delete(HolidaySample.holiday("h-2", day: "2026-02-26"))
        #expect(model.list.items.map(\.id) == ["h-2"])
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
    }
}

@MainActor
@Suite("Holidays: the form")
struct HolidayFormTests {
    @Test("the day runs from the company's tomorrow; a listed day is refused")
    func day() async {
        let harness = await HolidayHarness(.company)
        let model = harness.form(taken: ["2026-02-25"])
        let clock = model.clock
        #expect(clock.dayText(model.dayRange.lowerBound) == "2026-01-21")
        #expect(clock.dayText(model.dayRange.upperBound) == "2100-01-01")

        model.setDay(ISO8601DateFormatter().date(from: "2026-01-01T12:00:00Z"))
        #expect(model.day.map(clock.dayText) == "2026-01-21")

        model.setDay(ISO8601DateFormatter().date(from: "2026-02-25T15:00:00+03:00"))
        #expect(model.isDayTaken && model.dayError == .key(.holidayDayTaken))
        model.setDay(ISO8601DateFormatter().date(from: "2026-02-26T15:00:00+03:00"))
        #expect(model.dayError == nil)
    }

    @Test("the title keeps letters and spaces, up to fifty, and needs two characters and a letter")
    func title() async {
        let harness = await HolidayHarness(.company)
        let model = harness.form()
        #expect(model.titleError == nil)

        model.title = "Eid 2026!"
        #expect(model.title == "Eid ")
        model.title = "عيد الفطر"
        #expect(model.title == "عيد الفطر" && model.titleError == nil)
        model.title = String(repeating: "a", count: 60)
        #expect(model.title.count == 50)
        model.title = "E"
        #expect(model.titleError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.title = "  "
        #expect(model.titleError == .key(.minimumMinlengthCharactersRequired, ["2"]))
    }

    @Test("a valid day and title are sent trimmed, the list is told and the form closes")
    func save() async {
        let harness = await HolidayHarness(.company)
        let model = harness.form(taken: ["2026-02-25"])
        #expect(!model.canSave)

        model.title = " National Day "
        #expect(!model.canSave)
        model.setDay(ISO8601DateFormatter().date(from: "2026-02-25T15:00:00+03:00"))
        #expect(!model.canSave)
        model.setDay(ISO8601DateFormatter().date(from: "2026-02-26T01:00:00+03:00"))
        #expect(model.canSave)

        await model.save()

        #expect(harness.holidays.added.get() == [.init(title: "National Day", day: "2026-02-26")])
        #expect(harness.menu.successText == .key(.holidaySuccess))
        #expect(harness.changes.revision == 1)
    }

    @Test("Continue on an empty form asks for the day and the title and sends nothing")
    func continueShowsWhatIsMissing() async {
        let harness = await HolidayHarness(.company)
        let model = harness.form()
        #expect(model.isSaveAvailable)
        #expect(model.dayError == nil)
        #expect(model.titleError == nil)

        await model.save()

        #expect(model.dayError == .key(.pleaseSelectDate))
        #expect(model.titleError == .key(.errorExtraInputRequired))
        #expect(model.check.firstInvalidField == .day)
        #expect(harness.holidays.added.get().isEmpty)
    }

    @Test("a refused save stays on the form; staff need both keys")
    func failureAndAccess() async {
        let harness = await HolidayHarness(.company)
        harness.holidays.writeOutcome.set(.failure(.noConnection))
        let model = harness.form()
        model.title = "National Day"
        model.setDay(ISO8601DateFormatter().date(from: "2026-02-26T01:00:00+03:00"))
        await model.save()
        #expect(harness.changes.revision == 0)
        #expect(harness.menu.errorText == .key(.internetErrorDescription))

        let viewer = await HolidayHarness(.companyRole, permissions: [.holidaySettingView]).form()
        #expect(!viewer.canUse)
    }
}
