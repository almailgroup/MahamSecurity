import Foundation
import MahamCore
@testable import MahamFeatures

final class StubComplaintRepository: ComplaintRepository, @unchecked Sendable {
    struct ListRequest: Sendable, Equatable {
        let query: ComplaintListQuery
        let page: Int
    }

    let listRequests = Locked<[ListRequest]>([])
    let pages = Locked<[Int: Result<ComplaintPage, APIError>]>([:])
    let detailRequests = Locked<[String]>([])
    let detailOutcome = Locked<Result<Complaint, APIError>>(.success(ComplaintSample.complaint()))
    let added = Locked<[ComplaintDraft]>([])
    let updated = Locked<[ComplaintDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let deleted = Locked<[String]>([])
    let deleteOutcome = Locked<Result<Void, APIError>>(.success(()))
    let replies = Locked<[ComplaintReplyDraft]>([])
    let approvals = Locked<[ComplaintAssignment]>([])
    let reassignments = Locked<[ComplaintAssignment]>([])
    let assignOutcome = Locked<Result<Void, APIError>>(.success(()))
    let siteOptionRequests = Locked<[String]>([])
    let siteOptions = Locked<Result<ComplaintSiteOptions, APIError>>(.success(ComplaintSiteOptions()))
    let roleCalls = Locked(0)
    let rolesOutcome = Locked<Result<[AssignableRole], APIError>>(.success(ComplaintSample.roles))
    let memberRequests = Locked<[String]>([])
    let membersOutcome = Locked<Result<[RoleMember], APIError>>(.success(ComplaintSample.members))
    let exports = Locked<[ComplaintListQuery]>([])

    func complaints(_ query: ComplaintListQuery, page: Int, limit: Int) async throws -> ComplaintPage {
        listRequests.update { $0.append(ListRequest(query: query, page: page)) }
        return try pages.get()[page]?.get() ?? ComplaintPage()
    }

    func exportComplaints(_ query: ComplaintListQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append(query) }
        return Data("file".utf8)
    }

    func complaint(id: String) async throws -> Complaint {
        detailRequests.update { $0.append(id) }
        return try detailOutcome.get().get()
    }

    func addComplaint(_ draft: ComplaintDraft) async throws {
        added.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateComplaint(_ draft: ComplaintDraft) async throws {
        updated.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deleteComplaint(id: String) async throws {
        deleted.update { $0.append(id) }
        try deleteOutcome.get().get()
    }

    func reply(_ draft: ComplaintReplyDraft) async throws {
        replies.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func approve(_ assignment: ComplaintAssignment) async throws {
        approvals.update { $0.append(assignment) }
        try assignOutcome.get().get()
    }

    func reassign(_ assignment: ComplaintAssignment) async throws {
        reassignments.update { $0.append(assignment) }
        try assignOutcome.get().get()
    }

    func siteOptions(complaintID: String) async throws -> ComplaintSiteOptions {
        siteOptionRequests.update { $0.append(complaintID) }
        return try siteOptions.get().get()
    }

    func roles() async throws -> [AssignableRole] {
        roleCalls.update { $0 += 1 }
        return try rolesOutcome.get().get()
    }

    func members(roleID: String) async throws -> [RoleMember] {
        memberRequests.update { $0.append(roleID) }
        return try membersOutcome.get().get()
    }
}

enum ComplaintSample {
    static let roles = [
        AssignableRole(id: "r-1", roleName: "Supervisors"),
        AssignableRole(id: "r-2", roleName: "Clerks", hasComplaintPermission: false),
    ]

    static let members = [
        RoleMember(id: "u-1", name: "Ali", email: "ali@x.com"),
        RoleMember(id: "u-2", name: "Omar"),
    ]

    static func complaint(
        _ id: String = "c-1",
        kind: ComplaintKind? = .employee,
        status: ComplaintStatus? = .pending,
        review: ComplaintReviewStatus? = .pendingReview,
        priority: Int? = 3,
        role: String? = "Supervisors",
        roleID: String? = "r-1",
        canApprove: Bool = false,
        reply: String? = nil,
        documents: [TaskDocument] = [],
        replyDocuments: [TaskDocument] = []
    ) -> Complaint {
        Complaint(
            id: id,
            kind: kind,
            subject: "Broken gate",
            description: "The gate is broken",
            priority: priority,
            status: status,
            reviewStatus: review,
            reply: reply,
            createdAt: HomeSample.date("2023-11-14T06:30:00Z"),
            assignToRoleID: roleID,
            assignToRole: role.map { ComplaintAssignee(roleName: $0) },
            user: ComplaintPerson(id: "g-1", name: "Sara", email: "sara@x.com", mobile: "+965 5551", profileImage: "profile/s.jpg"),
            documents: documents,
            replyDocuments: replyDocuments,
            canApprove: canApprove
        )
    }

    static func document(_ id: String, path: String = "document/a.jpg") -> TaskDocument {
        TaskDocument(id: id, name: "a.jpg", fileURL: path, fileType: "image/jpeg", fileSize: 10)
    }

    static func photo(_ name: String = "IMG_1.jpg") -> PickedFile {
        PickedFile(fileName: name, contentType: "image/jpeg", data: Data([0xFF, 0xD8, 0x01, 0x02]))
    }
}

/// A signed-in session with the complaint models and what they talk to.
@MainActor
struct ComplaintHarness {
    let menu: MenuHarness
    let complaints = StubComplaintRepository()
    let directory = StubDirectoryRepository()
    let uploads = StubUploadRepository()
    let files = StubExportFileStore()
    let changes = ComplaintChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list(_ arguments: ComplaintListArguments? = nil, initialSite: SiteOption? = nil) -> ComplaintListModel {
        ComplaintListModel(
            arguments: arguments,
            initialSite: initialSite,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            complaints: complaints,
            directory: directory,
            counts: menu.counts,
            changes: changes,
            configuration: nil,
            files: files,
            timekeeper: time.running
        )
    }

    func categories() -> ComplaintCategoriesModel {
        ComplaintCategoriesModel(session: session, navigation: navigation, counts: menu.counts)
    }

    func details(id: String = "c-1", initial: Complaint? = nil) -> ComplaintDetailsModel {
        ComplaintDetailsModel(
            complaintID: id,
            initial: initial,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            complaints: complaints,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ complaint: Complaint? = nil) -> ComplaintFormModel {
        ComplaintFormModel(
            complaint: complaint,
            navigation: navigation,
            messages: menu.messages,
            complaints: complaints,
            uploads: uploads,
            changes: changes
        )
    }

    func reply(_ complaint: Complaint) -> ComplaintReplyModel {
        ComplaintReplyModel(
            complaint: complaint,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            complaints: complaints,
            uploads: uploads,
            counts: menu.counts,
            changes: changes
        )
    }

    func assign(_ complaint: Complaint, isReassignment: Bool = false) -> ComplaintAssignModel {
        ComplaintAssignModel(complaint: complaint, isReassignment: isReassignment, messages: menu.messages, complaints: complaints)
    }
}
