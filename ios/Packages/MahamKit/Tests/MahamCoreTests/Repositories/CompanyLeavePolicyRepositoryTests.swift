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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveCompanyLeavePolicyRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveCompanyLeavePolicyRepository(client: client), transport)
}

private let base = "/api/company-leave-policy"

@Suite("Company leave policies: what is sent and read")
struct CompanyLeavePolicyRepositoryTests {
    @Test("the list asks for a page with the trimmed search and the year, and reads each policy")
    func policies() async throws {
        let (repository, transport) = try makeRepository([
            "\(base)/company-get-leave-policies": try Fixture.encrypted(
                #"""
                {"data":[
                  {"_id":"p-1","policyName":"Staff 2026","leaveYearType":2,"applicableFor":3,"financialYearStart":"2026-04-01T00:00:00.000Z","totalLeaves":"30",
                   "leaveTypes":[{"_id":"t-1","leaveName":"Sick","leaveCode":"SL","leaveType":1,"status":1,"numberOfDaysPerYear":12}]},
                  {"_id":"p-2","policyName":"Older","leaveYearType":"calendar"},
                  {"policyName":"No id"}
                ],"meta":{"total":3,"page":2,"limit":10}}
                """#
            ),
        ])

        let page = try await repository.policies(CompanyLeavePolicyQuery(search: "  staff ", yearType: .financial), page: 2, limit: 10)

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(try transport.onlyRequest().queryItems == ["page": "2", "limit": "10", "search": "staff", "leaveYearType": "2"])
        #expect(page.total == 3)
        #expect(page.policies.map(\.id) == ["p-1", "p-2"])
        let first = page.policies[0]
        #expect(first.policyName == "Staff 2026" && first.yearType == .financial && first.audience == .both)
        #expect(first.financialYearStart == Date(timeIntervalSince1970: 1_775_001_600))
        #expect(first.totalDays == 30)
        #expect(first.leaveTypes.map(\.name) == ["Sick"])
        let older = page.policies[1]
        #expect(older.yearType == .calendar && older.audience == .employee && older.financialYearStart == nil)
    }

    @Test("an empty search and no year leave both out")
    func plainList() async throws {
        let (repository, transport) = try makeRepository([
            "\(base)/company-get-leave-policies": try Fixture.encrypted(#"{"data":[],"meta":{"total":0}}"#),
        ])

        _ = try await repository.policies(CompanyLeavePolicyQuery(search: "   "), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10"])
    }

    @Test("a policy's types read the pay, status, days and notice rules")
    func leaveTypes() async throws {
        let (repository, transport) = try makeRepository([
            "\(base)/company-get-leave-types": try Fixture.encrypted(
                #"""
                {"data":[
                  {"_id":"t-1","leaveName":"Annual","leaveCode":"AL","leaveType":1,"status":1,"eligibleAfterDays":90,"numberOfDaysPerYear":21,"carryForwardDays":5,
                   "medicalDocumentRequired":false,"advanceNoticeRequired":true,"advanceNoticeDays":[{"leaveDays":3,"applyBeforeDays":7},{"leaveDays":1.5,"applyBeforeDays":"2"}]},
                  {"_id":"t-2","leaveName":"Unpaid","leaveType":0,"status":0,"daysPerYear":"10","medicalDocumentRequired":"true"}
                ]}
                """#
            ),
        ])

        let types = try await repository.leaveTypes(policyID: "p-1")

        #expect(try transport.onlyRequest().queryItems == ["policyId": "p-1"])
        #expect(types.count == 2)
        let annual = types[0]
        #expect(annual.isPaid && annual.isActive && annual.code == "AL")
        #expect(annual.eligibleAfterDays == 90 && annual.daysPerYear == 21 && annual.carryForwardDays == 5)
        #expect(annual.advanceNoticeRequired && !annual.medicalDocumentRequired)
        #expect(annual.noticeRules == [LeaveNoticeRule(leaveDays: 3, applyBeforeDays: 7), LeaveNoticeRule(leaveDays: 1.5, applyBeforeDays: 2)])
        let unpaid = types[1]
        #expect(!unpaid.isPaid && !unpaid.isActive && unpaid.daysPerYear == 10 && unpaid.medicalDocumentRequired)
    }

    @Test("a year may be added when none exists for the audience, or when the server refuses the question")
    func yearCheck() async throws {
        let (free, freeTransport) = try makeRepository([
            "\(base)/company-check-leave-year-type": try Fixture.encrypted(#"{"data":{"exists":false}}"#),
        ])
        #expect(await free.canAddPolicy(yearType: .anniversary, audience: .site))
        #expect(try freeTransport.onlyRequest().queryItems == ["leaveYearType": "3", "applicableFor": "2"])

        let (taken, _) = try makeRepository([
            "\(base)/company-check-leave-year-type": try Fixture.encrypted(#"{"data":{"exists":true,"existingApplicableFor":3}}"#),
        ])
        #expect(await !taken.canAddPolicy(yearType: .calendar, audience: .employee))

        let (refused, _) = try makeRepository([
            "\(base)/company-check-leave-year-type": Fixture.plain(#"{"message":"Invalid year."}"#, status: 400),
        ])
        #expect(await refused.canAddPolicy(yearType: .calendar, audience: .employee))

        let (broken, _) = try makeRepository([:])
        #expect(await !broken.canAddPolicy(yearType: .calendar, audience: .employee))
    }

    @Test("adding a policy posts its year, audience, first day and types without ids")
    func addPolicy() async throws {
        let (repository, transport) = try makeRepository([
            "\(base)/company-add-leave-policy": try Fixture.encrypted(#"{"message":"Saved.","data":null}"#),
        ])

        try await repository.addPolicy(CompanyLeavePolicyDraft(
            policyName: "Staff 2026",
            yearType: .financial,
            audience: .both,
            financialYearStart: "2026-04-01T00:00:00.000",
            leaveTypes: [CompanyLeaveTypeDraft(
                name: "Annual", code: "AL", isPaid: true, eligibleAfterDays: 90, daysPerYear: 21, carryForwardDays: 5,
                medicalDocumentRequired: false, advanceNoticeRequired: true,
                noticeRules: [LeaveNoticeRule(leaveDays: 3, applyBeforeDays: 7), LeaveNoticeRule(leaveDays: 1.5, applyBeforeDays: 2)]
            )]
        ))
        try await repository.addPolicy(CompanyLeavePolicyDraft(policyName: "Plain", yearType: .calendar, audience: .employee, leaveTypes: []))

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "POST"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "policyName": "Staff 2026",
            "leaveYearType": 2,
            "applicableFor": 3,
            "financialYearStart": "2026-04-01T00:00:00.000",
            "leaveTypes": [[
                "leaveName": "Annual", "leaveCode": "AL", "leaveType": 1, "eligibleAfterDays": 90,
                "numberOfDaysPerYear": 21, "carryForwardDays": 5, "medicalDocumentRequired": false,
                "advanceNoticeRequired": true,
                "advanceNoticeDays": [["leaveDays": 3, "applyBeforeDays": 7], ["leaveDays": 1.5, "applyBeforeDays": 2]],
            ]],
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "policyName": "Plain", "leaveYearType": 1, "applicableFor": 1, "leaveTypes": [],
        ])
    }

    @Test("a type is added to its policy, saved with its id, and switched by id")
    func typeChanges() async throws {
        let (repository, transport) = try makeRepository([
            "\(base)/company-add-leave-type": try Fixture.encrypted(#"{"message":"Added.","data":null}"#),
            "\(base)/company-update-leave-type": try Fixture.encrypted(#"{"message":"Updated.","data":null}"#),
            "\(base)/company-update-leave-type-status": try Fixture.encrypted(#"{"message":"Updated.","data":null}"#),
        ])
        let draft = CompanyLeaveTypeDraft(
            name: "Unpaid", code: "UL", isPaid: false, eligibleAfterDays: 0, daysPerYear: 10, carryForwardDays: 0,
            medicalDocumentRequired: false, advanceNoticeRequired: false, noticeRules: []
        )
        var stored = draft
        stored.id = "t-2"

        try await repository.addLeaveType(draft, policyID: "p-1")
        try await repository.updateLeaveType(stored, id: "t-2")
        try await repository.toggleLeaveTypeStatus(id: "t-2")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "PUT", "PATCH"])
        #expect(sent.map(\.queryItems) == [["policyId": "p-1"], ["leaveTypeId": "t-2"], ["leaveTypeId": "t-2"]])
        let unpaid: JSONValue = [
            "leaveName": "Unpaid", "leaveCode": "UL", "leaveType": 0, "eligibleAfterDays": 0,
            "numberOfDaysPerYear": 10, "carryForwardDays": 0, "medicalDocumentRequired": false,
            "advanceNoticeRequired": false, "advanceNoticeDays": [],
        ]
        #expect(try Fixture.decryptedBody(of: sent[0]) == unpaid)
        guard case .object(var withID) = unpaid else { return }
        withID["_id"] = "t-2"
        #expect(try Fixture.decryptedBody(of: sent[1]) == .object(withID))
    }
}
