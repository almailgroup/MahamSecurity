import Foundation
import MahamCore
@testable import MahamFeatures

final class StubPenaltyRepository: PenaltyRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case approve(id: String, amount: Double)
        case reject(id: String, reason: String)
        case revoke(id: String, reason: String, attendance: PenaltyRevokeAttendance?)
        case toggleOption(String)
    }

    let queries = Locked<[PenaltyQuery]>([])
    let pages = Locked<[Int: Result<PenaltyPage, APIError>]>([:])
    /// When set, answers every list call by its query and limit instead of `pages`.
    let answer = Locked<(@Sendable (PenaltyQuery, Int) throws -> PenaltyPage)?>(nil)
    let counts = Locked<[Workforce: Int]>([.employees: 3, .siteSupervisors: 1])
    let countRequests = Locked<[Workforce]>([])
    let detailOutcome = Locked<Result<Penalty, APIError>>(.success(PenaltySample.penalty(status: .approved)))
    let detailRequests = Locked<[String]>([])
    let exports = Locked<[PenaltyQuery]>([])
    let created = Locked<[PenaltyDraft]>([])
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let optionQueries = Locked<[PenaltyOptionQuery]>([])
    let optionPages = Locked<[Int: Result<PenaltyOptionPage, APIError>]>([:])
    let activeOptions = Locked<Result<[PenaltyOption], APIError>>(.success(PenaltySample.options))
    let savedOptions = Locked<[PenaltyOptionDraft]>([])
    let siteSearches = Locked<[String?]>([])
    let sites = Locked<Result<[SiteOption], APIError>>(.success(RecordSample.sites))
    let peopleRequests = Locked<[String]>([])
    let people = Locked<Result<[PenaltyPerson], APIError>>(.success([PenaltyPerson(id: "g-1", name: "Sara", email: "s@x.com")]))

    func penalties(_ query: PenaltyQuery, page: Int, limit: Int) async throws -> PenaltyPage {
        queries.update { $0.append(query) }
        if let answer = answer.get() {
            return try answer(query, limit)
        }
        return try pages.get()[page]?.get() ?? PenaltyPage()
    }

    func pendingCount(workforce: Workforce) async throws -> Int {
        countRequests.update { $0.append(workforce) }
        guard let count = counts.get()[workforce] else { throw APIError.noConnection }
        return count
    }

    func penalty(id: String) async throws -> Penalty {
        detailRequests.update { $0.append(id) }
        return try detailOutcome.get().get()
    }

    func exportPenalties(_ query: PenaltyQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append(query) }
        return Data("file".utf8)
    }

    func createPenalty(_ draft: PenaltyDraft) async throws {
        created.update { $0.append(draft) }
        try callOutcome.get().get()
    }

    func approvePenalty(id: String, amount: Double) async throws {
        calls.update { $0.append(.approve(id: id, amount: amount)) }
        try callOutcome.get().get()
    }

    func rejectPenalty(id: String, reason: String) async throws {
        calls.update { $0.append(.reject(id: id, reason: reason)) }
        try callOutcome.get().get()
    }

    func revokePenalty(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws {
        calls.update { $0.append(.revoke(id: id, reason: reason, attendance: attendance)) }
        try callOutcome.get().get()
    }

    func penaltyOptions(_ query: PenaltyOptionQuery, page: Int, limit: Int) async throws -> PenaltyOptionPage {
        optionQueries.update { $0.append(query) }
        return try optionPages.get()[page]?.get() ?? PenaltyOptionPage()
    }

    func activePenaltyOptions() async throws -> [PenaltyOption] {
        try activeOptions.get().get()
    }

    func savePenaltyOption(_ draft: PenaltyOptionDraft) async throws {
        savedOptions.update { $0.append(draft) }
        try callOutcome.get().get()
    }

    func togglePenaltyOptionStatus(id: String) async throws {
        calls.update { $0.append(.toggleOption(id)) }
        try callOutcome.get().get()
    }

    func activeSites(search: String?) async throws -> [SiteOption] {
        siteSearches.update { $0.append(search) }
        return try sites.get().get()
    }

    func activePeople(workforce: Workforce, siteID: String?, search: String?, checksPermission: Bool) async throws -> [PenaltyPerson] {
        peopleRequests.update { $0.append("\(workforce.rawValue)|\(siteID ?? "-")|\(search ?? "-")|\(checksPermission)") }
        return try people.get().get()
    }
}

enum PenaltySample {
    static let options = [
        PenaltyOption(id: "o-1", title: LocalizedText(["en": "Late", "ar": "تأخير"]), amount: 5, isActive: 1),
        PenaltyOption(id: "o-2", title: LocalizedText(["en": "Others"]), isActive: 1, isDefault: true),
    ]

    static func penalty(
        _ id: String = "p-1",
        status: PenaltyStatus? = .pending,
        amount: Double? = 12.5,
        companyAmount: Double? = nil,
        isDayFinal: Bool? = nil,
        hasPrevious: Bool? = nil
    ) -> Penalty {
        Penalty(
            id: id,
            person: PenaltyPerson(id: "g-1", name: "Sara", email: "s@x.com", mobile: "+96550000000"),
            site: PenaltyPerson(id: "s-1", name: "Tower A"),
            createdByName: "Omar",
            amount: amount,
            companyAmount: companyAmount,
            status: status?.rawValue,
            comments: "Late again",
            option: options[0],
            isDayFinalAttendanceAction: isDayFinal,
            hasPreviousDayFinalAction: hasPrevious,
            createdAt: HomeSample.date("2023-11-14T06:30:00Z"),
            date: HomeSample.date("2023-11-13T21:00:00Z"),
            latitude: 29.3763,
            longitude: 47.9776
        )
    }
}

/// A signed-in session with the penalty models and what they talk to.
@MainActor
struct PenaltyHarness {
    let menu: MenuHarness
    let penalties = StubPenaltyRepository()
    let uploads = StubUploadRepository()
    let changes = PenaltyChangeLog()
    let optionChanges = PenaltyOptionChangeLog()
    let files = StubExportFileStore()
    let time = TestTime()
    let location = FakeLocation()
    let addresses = FakeAddresses()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list() -> PenaltyListModel {
        PenaltyListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            penalties: penalties,
            counts: menu.counts,
            changes: changes,
            files: files,
            timekeeper: time.running
        )
    }

    func details(_ penalty: Penalty = PenaltySample.penalty()) -> PenaltyDetailsModel {
        PenaltyDetailsModel(
            penalty: penalty,
            session: session,
            messages: menu.messages,
            penalties: penalties,
            addresses: addresses,
            counts: menu.counts,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ workforce: Workforce = .employees) -> PenaltyFormModel {
        PenaltyFormModel(
            workforce: workforce,
            session: session,
            messages: menu.messages,
            penalties: penalties,
            uploads: uploads,
            location: location,
            addresses: addresses,
            counts: menu.counts,
            timekeeper: time.running
        )
    }

    func picker(_ kind: PenaltyPickerModel.Kind) -> PenaltyPickerModel {
        PenaltyPickerModel(kind: kind, selectedID: nil, penalties: penalties, timekeeper: time.running)
    }

    func options() -> PenaltyOptionListModel {
        PenaltyOptionListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            penalties: penalties,
            changes: optionChanges,
            timekeeper: time.running
        )
    }

    func optionForm(_ option: PenaltyOption? = nil, readOnly: Bool = false) -> PenaltyOptionFormModel {
        PenaltyOptionFormModel(
            arguments: PenaltyOptionFormArguments(option: option, isReadOnly: readOnly),
            session: session,
            navigation: navigation,
            messages: menu.messages,
            penalties: penalties,
            changes: optionChanges
        )
    }
}
