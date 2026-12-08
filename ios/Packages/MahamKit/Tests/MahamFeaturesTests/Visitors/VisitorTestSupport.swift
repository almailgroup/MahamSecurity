import Foundation
import MahamCore
@testable import MahamFeatures

final class StubVisitorRepository: VisitorRepository, @unchecked Sendable {
    struct ListRequest: Sendable, Equatable {
        let query: VisitorQuery
        let page: Int
    }

    let listRequests = Locked<[ListRequest]>([])
    let pages = Locked<[Int: Result<VisitorPage, APIError>]>([:])
    let added = Locked<[VisitorRequest]>([])
    let updated = Locked<[VisitorRequest]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    /// Every one-tap check-out.
    let checkOuts = Locked<[VisitorCheckOutRequest]>([])
    let deleted = Locked<[String]>([])
    let deleteOutcome = Locked<Result<Void, APIError>>(.success(()))
    /// `id|location` of every scan.
    let scans = Locked<[String]>([])
    let scanOutcome = Locked<Result<Visitor, APIError>>(.success(VisitorSample.visitor("v-9")))
    let historyRequests = Locked<[String]>([])
    let historyOutcome = Locked<Result<VisitorScanHistory, APIError>>(.success(VisitorScanHistory()))
    let exports = Locked<[String]>([])

    func visitors(_ query: VisitorQuery, page: Int, limit: Int) async throws -> VisitorPage {
        listRequests.update { $0.append(ListRequest(query: query, page: page)) }
        return try pages.get()[page]?.get() ?? VisitorPage()
    }

    func addVisitor(_ request: VisitorRequest) async throws {
        added.update { $0.append(request) }
        try saveOutcome.get().get()
    }

    func updateVisitor(_ request: VisitorRequest) async throws {
        updated.update { $0.append(request) }
        try saveOutcome.get().get()
    }

    func checkOutVisitor(_ request: VisitorCheckOutRequest) async throws {
        checkOuts.update { $0.append(request) }
        try saveOutcome.get().get()
    }

    func deleteVisitor(id: String) async throws {
        deleted.update { $0.append(id) }
        try deleteOutcome.get().get()
    }

    func scanVisitor(id: String, location: String) async throws -> Visitor {
        scans.update { $0.append("\(id)|\(location)") }
        return try scanOutcome.get().get()
    }

    func scanHistory(visitorID: String) async throws -> VisitorScanHistory {
        historyRequests.update { $0.append(visitorID) }
        return try historyOutcome.get().get()
    }

    func exportVisitors(_ query: VisitorQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append("\(query.siteID ?? "-")|\(query.search ?? "-")|\(format.rawValue)") }
        return Data("file".utf8)
    }
}

/// Answers the plate reader with the lines a test sets.
final class FakeTextRecognizer: TextRecognizer, @unchecked Sendable {
    let lines = Locked<[RecognizedTextLine]>([])
    let reads = Locked(0)

    func lines(in imageData: Data) async -> [RecognizedTextLine] {
        reads.update { $0 += 1 }
        return lines.get()
    }
}

enum VisitorSample {
    static func visitor(
        _ id: String = "v-1",
        name: String? = "Sara Ahmed",
        mobile: String? = "+965 55512345",
        email: String? = nil,
        checkIn: String? = "2023-11-14T06:30:00Z",
        checkOut: String? = nil,
        purpose: VisitPurpose? = .meeting,
        reason: String? = nil,
        civilID: String? = "123456789012",
        passportNumber: String? = nil,
        civilImages: [VisitorFile] = [VisitorFile(fileURL: "document/civil.jpg")],
        passportImages: [VisitorFile] = [],
        vehicles: [VisitorVehicle] = [],
        passID: String? = "VS-231114-ABC123"
    ) -> Visitor {
        Visitor(
            id: id,
            registeredBy: VisitorContact(id: "g-1", name: "Ali", email: "ali@x.com", mobile: "+965 5551"),
            site: VisitorContact(id: "s-1", name: "Tower A"),
            name: name,
            mobile: mobile,
            email: email,
            checkIn: checkIn.map(HomeSample.date),
            checkOut: checkOut.map(HomeSample.date),
            purpose: purpose?.rawValue,
            reason: reason,
            civilID: civilID,
            passportNumber: passportNumber,
            vehicles: vehicles,
            passID: passID,
            civilIDImages: civilImages,
            passportImages: passportImages
        )
    }

    static func photo(_ name: String = "IMG_1.jpg") -> PickedFile {
        PickedFile(fileName: name, contentType: "image/jpeg", data: Data([0xFF, 0xD8, 0x01, 0x02]))
    }

    static func configuration(api: String) -> AppConfiguration {
        AppConfiguration(
            environment: "production",
            apiBaseURL: URL(string: api) ?? URL(fileURLWithPath: "/"),
            socketURL: URL(fileURLWithPath: "/"),
            requestKeys: CipherKeys(key: String(repeating: "a", count: 32), iv: String(repeating: "b", count: 16)),
            responseKeys: CipherKeys(key: String(repeating: "c", count: 32), iv: String(repeating: "d", count: 16)),
            s3Bucket: "maham-prod",
            s3Region: "eu-west-2"
        )
    }
}

/// A signed-in session with the visitor models and what they talk to.
@MainActor
struct VisitorHarness {
    let menu: MenuHarness
    let visitors = StubVisitorRepository()
    let scheduling = StubSchedulingRepository()
    let directory = StubDirectoryRepository()
    let uploads = StubUploadRepository()
    let recognizer = FakeTextRecognizer()
    let files = StubExportFileStore()
    let camera = FakeCameraAccess()
    let scanner = FakeScanner()
    let settings = FakeSettings()
    let changes = VisitorChangeLog()
    let time = TestTime()
    let checkedIn = Locked(true)

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list(initialSite: SiteOption? = nil) -> VisitorListModel {
        let checkedIn = checkedIn
        return VisitorListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            visitors: visitors,
            scheduling: scheduling,
            directory: directory,
            changes: changes,
            isCheckedIn: { checkedIn.get() },
            initialSite: initialSite,
            files: files,
            timekeeper: time.running
        )
    }

    func details(_ visitor: Visitor = VisitorSample.visitor(), configuration: AppConfiguration? = nil) -> VisitorDetailsModel {
        VisitorDetailsModel(
            visitor: visitor,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            visitors: visitors,
            changes: changes,
            configuration: configuration,
            timekeeper: time.running
        )
    }

    func form(_ arguments: VisitorFormArguments) -> VisitorFormModel {
        VisitorFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            visitors: visitors,
            uploads: uploads,
            recognizer: recognizer,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func scan() -> VisitorScanModel {
        VisitorScanModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            visitors: visitors,
            camera: camera,
            scanner: scanner,
            settings: settings,
            changes: changes
        )
    }
}
