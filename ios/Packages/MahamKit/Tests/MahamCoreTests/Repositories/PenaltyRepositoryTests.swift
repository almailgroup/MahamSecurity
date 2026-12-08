import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LivePenaltyRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LivePenaltyRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `penaltyController.getPenalties`: a penalty with its people, site and option populated,
/// a stored point and a picture; one named by ids only; a row without id.
private let penaltyRows = """
{"data":[
 {"_id":"p-1","guardId":{"_id":"g-1","name":"Sara","email":"sara@x.com","mobile":"+96550000000","profileImage":"user/sara.jpg"},
  "guardName":"Sara","siteManagementId":{"_id":"s-1","name":"Tower A","email":"a@x.com"},"siteName":"Tower A",
  "createdBy":{"_id":"u-1","name":"Omar"},"createdByName":"Omar","actionByName":null,
  "sitePenaltyAmount":12.5,"companyPenaltyAmount":"10","status":2,"comments":"Late again",
  "penaltyOptionId":{"_id":"o-1","title":{"en":"Late","ar":"تأخير"},"amount":5},
  "isDayFinalAttendanceAction":true,"hasPreviousDayFinalAction":false,"previousDayFinalRejectionActionType":3,"previousDayFinalPenaltyAmount":2,
  "createdAt":"2023-11-14T06:30:00.000Z","date":"2023-11-13T21:00:00.000Z",
  "location":{"type":"Point","coordinates":[47.9776,29.3763]},
  "attachments":[{"name":"proof.jpg","path":"image/proof.jpg","size":20,"type":"image/jpeg"}]},
 {"_id":"p-2","guardId":"g-2","siteManagementId":"s-2","status":null,"latitude":"29.1","longitude":"48.2"},
 {"comments":"No id"}
],"meta":{"total":3,"page":1,"limit":10}}
"""

@Suite("Penalties: what is sent and read")
struct PenaltyRepositoryTests {
    @Test("the list sends the filters and reads each penalty leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(penaltyRows)])
        let query = PenaltyQuery(
            status: .approved,
            search: "sara",
            fromDate: "2023-11-01",
            toDate: "2023-11-30",
            siteID: "s-1",
            siteSupervisorID: "ss-1",
            workforce: .employees
        )

        let page = try await repository.penalties(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "status": "2", "search": "sara", "fromDate": "2023-11-01", "toDate": "2023-11-30",
            "siteId": "s-1", "siteSupervisorId": "ss-1", "assigneeUserType": "5",
        ])
        #expect(page.total == 3)
        #expect(page.penalties.map(\.id) == ["p-1", "p-2"])
        let first = page.penalties[0]
        #expect(first.person == PenaltyPerson(id: "g-1", name: "Sara", email: "sara@x.com", mobile: "+96550000000", profileImage: "user/sara.jpg"))
        #expect(first.displayPersonName == "Sara")
        #expect(first.displaySiteName == "Tower A")
        #expect(first.displayCreatedBy == "Omar")
        #expect(first.amount == 12.5)
        #expect(first.companyAmount == 10)
        #expect(first.isApproved)
        #expect(first.option?.id == "o-1")
        #expect(first.option?.displayName(languageCode: "ar") == "تأخير")
        #expect(first.isDayFinalAttendanceAction == true)
        #expect(first.hasPreviousDayFinalAction == false)
        #expect(first.previousDayFinalRejectionActionType == 3)
        #expect(first.latitude == 29.3763)
        #expect(first.longitude == 47.9776)
        #expect(first.attachments == [TaskDocument(name: "proof.jpg", fileURL: "image/proof.jpg")])
        let second = page.penalties[1]
        #expect(second.person?.id == "g-2")
        #expect(second.displayPersonName == "\u{2014}")
        #expect(second.isPending)
        #expect(second.latitude == 29.1)
        #expect(second.longitude == 48.2)
    }

    @Test("a guard's list sends no workforce")
    func guardList() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.penalties(PenaltyQuery(), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10"])
    }

    @Test("several statuses go as a comma list of words, with the source")
    func statusesAndSource() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(#"{"data":[]}"#)])
        let query = PenaltyQuery(
            status: .rejected,
            statuses: [.pending, .approved],
            source: .selfie,
            fromDate: "2026-02-01",
            toDate: "2026-02-28",
            workforce: .employees
        )

        _ = try await repository.penalties(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "status": "PENDING,APPROVED", "source": "selfie",
            "fromDate": "2026-02-01", "toDate": "2026-02-28", "assigneeUserType": "5",
        ])
    }

    @Test("a tab's count asks for one standard pending penalty and reads the total")
    func pendingCount() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(#"{"data":[],"meta":{"total":7}}"#)])

        let count = try await repository.pendingCount(workforce: .siteSupervisors)

        #expect(count == 7)
        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "1", "status": "PENDING", "source": "standard", "assigneeUserType": "8",
        ])
    }

    @Test("the export sends the format and the filters without paging")
    func export() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties/export": Fixture.plain("xlsx-bytes")])

        let data = try await repository.exportPenalties(PenaltyQuery(status: .pending, workforce: .siteSupervisors), format: .excel)

        #expect(data == Data("xlsx-bytes".utf8))
        #expect(try transport.onlyRequest().queryItems == ["exportType": "1", "status": "1", "assigneeUserType": "8"])
    }

    @Test("a new penalty sends the person, the kind, the site, the day, the place and the pictures")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(ok)])
        let draft = PenaltyDraft(
            personID: "ss-1",
            workforce: .siteSupervisors,
            siteID: "s-1",
            optionID: "o-1",
            amount: 5,
            comments: "Left the post",
            date: "2023-11-14",
            latitude: 29.5,
            longitude: 47.5,
            attachments: [PenaltyAttachment(path: "image/a.jpg", name: "a.jpg", size: 10, type: "image/jpeg")]
        )

        try await repository.createPenalty(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "guardId": "ss-1",
            "comments": "Left the post",
            "penaltyAmount": 5,
            "penaltyOptionId": "o-1",
            "date": "2023-11-14",
            "assigneeUserType": 8,
            "siteId": "s-1",
            "latitude": 29.5,
            "longitude": 47.5,
            "attachments": [["path": "image/a.jpg", "name": "a.jpg", "size": 10, "type": "image/jpeg"]],
        ])
    }

    @Test("the owner's penalty goes without a place, and without pictures when there are none")
    func createWithoutPlace() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(ok)])

        try await repository.createPenalty(PenaltyDraft(
            personID: "g-1", workforce: .employees, siteID: "s-1", optionID: "o-1", amount: 7.25, comments: "Sleeping", date: "2023-11-14"
        ))

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "guardId": "g-1", "comments": "Sleeping", "penaltyAmount": 7.25, "penaltyOptionId": "o-1",
            "date": "2023-11-14", "assigneeUserType": 5, "siteId": "s-1",
        ])
    }

    @Test("approve, reject and revoke send the decision to the penalty's own paths")
    func review() async throws {
        let (repository, transport) = try makeRepository([
            "/api/penalties/p-1/review": try Fixture.encrypted(ok),
            "/api/penalties/p-1/revoke": try Fixture.encrypted(ok),
        ])

        try await repository.approvePenalty(id: "p-1", amount: 10)
        try await repository.rejectPenalty(id: "p-1", reason: "Wrong person")
        try await repository.revokePenalty(id: "p-1", reason: "Mistake", attendance: .keepPrevious)
        try await repository.revokePenalty(id: "p-1", reason: "Mistake", attendance: nil)

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["PATCH", "PATCH", "PATCH", "PATCH"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["status": 2, "companyPenaltyAmount": 10])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["status": 3, "rejectReason": "Wrong person"])
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["revokeReason": "Mistake", "attendanceAction": "keep_previous"])
        #expect(try Fixture.decryptedBody(of: sent[3]) == ["revokeReason": "Mistake"])
    }

    @Test("one penalty is read from its own path with the preview of the day's earlier action")
    func detail() async throws {
        let one = #"{"data":{"_id":"p-1","status":4,"revokeReason":"Mistake","actionByName":"Owner","actionAt":"2023-11-15T06:30:00.000Z","hasPreviousDayFinalAction":true,"previousDayFinalActionLabel":"Half Day"}}"#
        let (repository, _) = try makeRepository(["/api/penalties/p-1": try Fixture.encrypted(one)])

        let penalty = try await repository.penalty(id: "p-1")

        #expect(penalty.isRevoked)
        #expect(penalty.actionByName == "Owner")
        #expect(penalty.actionAt != nil)
        #expect(penalty.previousDayFinalActionLabel == "Half Day")
    }

    @Test("the options: the catalogue, the active ones, a new one, a change and the switch")
    func options() async throws {
        let (repository, transport) = try makeRepository([
            "/api/penalty-options": try Fixture.encrypted(#"{"data":[{"_id":"o-1","title":{"en":"Others"},"isActive":1,"isDefault":true}],"meta":{"total":1}}"#),
            "/api/penalty-options/active": try Fixture.encrypted(#"{"data":[{"_id":"o-2","title":{"en":"Late"},"amount":5}]}"#),
            "/api/penalty-options/status": try Fixture.encrypted(ok),
        ])

        let page = try await repository.penaltyOptions(PenaltyOptionQuery(search: "oth", activeStatus: 1), page: 1, limit: 10)
        let active = try await repository.activePenaltyOptions()
        try await repository.savePenaltyOption(PenaltyOptionDraft(titles: ["en": "Late", "ar": "تأخير", "hi": "देर", "ur": "تاخیر"]))
        try await repository.savePenaltyOption(PenaltyOptionDraft(id: "o-2", titles: ["en": "Late"], amount: 2.5))
        try await repository.togglePenaltyOptionStatus(id: "o-2")

        #expect(page.options.first?.isLocked == true)
        #expect(active.first?.formattedAmount == "5.00")
        let sent = transport.requests
        #expect(sent[0].queryItems == ["page": "1", "limit": "10", "search": "oth", "isActive": "1"])
        #expect(sent[1].queryItems == ["isPermission": "true"])
        #expect(sent[2].httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent[2]) == [
            "title": ["en": "Late", "ar": "تأخير", "hi": "देर", "ur": "تاخیر"], "amount": nil,
        ])
        #expect(sent[3].httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent[3]) == ["_id": "o-2", "title": ["en": "Late"], "amount": 2.5])
        #expect(sent[4].httpMethod == "PATCH")
        #expect(sent[4].queryItems == ["optionId": "o-2"])
    }

    @Test("an option is locked when it is a default or named Others in any language")
    func locked() {
        #expect(PenaltyOption(id: "o", isDefault: true).isLocked)
        #expect(PenaltyOption(id: "o", title: LocalizedText(["ar": "أخرى"])).isLocked)
        #expect(PenaltyOption(id: "o", name: " OTHERS ").isLocked)
        #expect(!PenaltyOption(id: "o", title: LocalizedText(["en": "Other duties"])).isLocked)
        #expect(PenaltyOption(id: "o", title: LocalizedText(["hi": "देर"])).storedTitle(languageCode: "en") == "")
    }

    @Test("the pickers ask for active sites and people, narrowed by site and search")
    func pickers() async throws {
        let (repository, transport) = try makeRepository([
            "/api/site/site-list": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower A"}]}"#),
            "/api/gaurd/guard-list": try Fixture.encrypted(#"{"data":[{"_id":"g-1","name":"Sara","email":"s@x.com"},{"name":"No id"}]}"#),
            "/api/site-supervisor/list": try Fixture.encrypted(#"{"data":[{"_id":"ss-1","name":"Omar"}]}"#),
        ])

        _ = try await repository.activeSites(search: "tow")
        let guards = try await repository.activePeople(workforce: .employees, siteID: "s-1", search: "sa", checksPermission: true)
        let supervisors = try await repository.activePeople(workforce: .siteSupervisors, siteID: "s-1", search: nil, checksPermission: true)
        _ = try await repository.activePeople(workforce: .siteSupervisors, siteID: nil, search: "om", checksPermission: false)

        #expect(guards.map(\.label) == ["Sara (s@x.com)"])
        #expect(supervisors.map(\.id) == ["ss-1"])
        let sent = transport.requests
        #expect(sent[0].queryItems == ["isPermission": "true", "isActive": "1", "search": "tow"])
        #expect(sent[1].queryItems == ["isPermission": "true", "isActive": "1", "siteId": "s-1", "search": "sa"])
        #expect(sent[2].queryItems == ["page": "0", "limit": "0", "isActive": "1", "isPermission": "true", "siteId": "s-1"])
        #expect(sent[3].queryItems == ["page": "0", "limit": "0", "isActive": "1", "search": "om"])
    }
}
