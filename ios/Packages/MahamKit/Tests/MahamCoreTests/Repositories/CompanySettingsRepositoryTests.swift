import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveCompanySettingsRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveCompanySettingsRepository(client: client), transport)
}

@Suite("Company settings: what is sent and read")
struct CompanySettingsRepositoryTests {
    @Test("the company's settings read the address, the place ids, the time zone and the logo")
    func companySettings() async throws {
        let (repository, transport) = try makeRepository([
            "/api/company/get-company-settings": try Fixture.encrypted(
                #"""
                {"data":{"_id":"cs-1","companyName":"Maham Guards","address":{"fullAddress":"Block 4, Street 12","country":"Kuwait","state":"Hawalli","city":"Salmiya","zipCode":"22001"},"countryId":"c-kw","stateId":"st-1","cityId":{"_id":"ci-1"},"attendanceTimezone":"Asia/Kuwait","logo":"logo/1_a.svg"}}
                """#
            ),
        ])

        let settings = try await repository.companySettings()

        #expect(transport.requests.first?.httpMethod == "GET")
        #expect(settings.companyName == "Maham Guards")
        #expect(settings.address?.fullAddress == "Block 4, Street 12")
        #expect(settings.address?.zipCode == "22001")
        #expect(settings.countryID == "c-kw" && settings.stateID == "st-1" && settings.cityID == "ci-1")
        #expect(settings.attendanceTimezone == "Asia/Kuwait" && settings.logo == "logo/1_a.svg")
    }

    @Test("a company that never saved its settings reads as empty")
    func emptyCompanySettings() async throws {
        let (repository, _) = try makeRepository([
            "/api/company/get-company-settings": try Fixture.encrypted(#"{"message":"Not found.","data":{}}"#),
        ])

        #expect(try await repository.companySettings() == CompanySettings())
    }

    @Test("saving posts the address with its ids, and leaves out a state, city or time zone it lacks")
    func saveCompanySettings() async throws {
        let (repository, transport) = try makeRepository([
            "/api/company/create-company-settings": try Fixture.encrypted(#"{"message":"Saved.","data":null}"#),
        ])

        try await repository.saveCompanySettings(CompanySettingsDraft(
            companyName: "Maham Guards", address: "Block 4", country: "Kuwait", countryID: "c-kw",
            state: "Hawalli", stateID: "st-1", city: "Salmiya", cityID: "ci-1",
            zipCode: "22001", attendanceTimezone: "Asia/Kuwait", logo: "logo/1_a.svg"
        ))
        try await repository.saveCompanySettings(CompanySettingsDraft(
            companyName: "Maham Guards", address: "Main road", country: "India", countryID: "c-in", zipCode: "110001"
        ))

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "POST"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "companyName": "Maham Guards", "address": "Block 4", "country": "Kuwait", "countryId": "c-kw",
            "state": "Hawalli", "stateId": "st-1", "city": "Salmiya", "cityId": "ci-1",
            "zipcode": "22001", "attendanceTimezone": "Asia/Kuwait", "logo": "logo/1_a.svg",
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "companyName": "Maham Guards", "address": "Main road", "country": "India", "countryId": "c-in",
            "zipcode": "110001", "logo": "",
        ])
    }

    @Test("the common settings read numbers sent as text and the two switches")
    func commonSettings() async throws {
        let (repository, _) = try makeRepository([
            "/api/setting/v2/get-setting": try Fixture.encrypted(
                #"""
                {"data":{"_id":"s-1","type":1,"days":"3","applyTo":0,"lateCheckInTime":10,"earlyCheckInTime":"15","earlyCheckOutTime":5,"profileUpdateThreshold":60,"accountDeleteThreshold":2880,"incidentReminderMinutes":15,"guardAssetReturnEnabled":true,"guardLeavePolicyVisible":"false"}}
                """#
            ),
        ])

        let settings = try await repository.commonSettings()

        #expect(settings.days == 3 && settings.lateCheckInTime == 10 && settings.earlyCheckInTime == 15)
        #expect(settings.profileUpdateThreshold == 60 && settings.accountDeleteThreshold == 2880)
        #expect(settings.leaveEscalationThreshold == nil)
        #expect(settings.guardAssetReturnEnabled == true && settings.guardLeavePolicyVisible == false)
    }

    @Test("saving the common settings posts type 1, every number and the switches")
    func saveCommonSettings() async throws {
        let (repository, transport) = try makeRepository([
            "/api/setting/add-update-setting": try Fixture.encrypted(#"{"message":"Saved.","data":null}"#),
        ])

        try await repository.saveCommonSettings(CommonSettingsDraft(
            minutes: ["earlyCheckInTime": 15, "lateCheckInTime": 0],
            days: 2,
            applyTo: 1,
            guardAssetReturnEnabled: true,
            guardLeavePolicyVisible: false
        ))

        let sent = try #require(transport.requests.first)
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "type": 1, "days": 2, "applyTo": 1, "earlyCheckInTime": 15, "lateCheckInTime": 0,
            "guardAssetReturnEnabled": true, "guardLeavePolicyVisible": false,
        ])
    }

    @Test("the selfie settings read the company's numbers and each site's, skipping sites without an id")
    func selfieReminders() async throws {
        let (repository, _) = try makeRepository([
            "/api/setting/selfie-reminder": try Fixture.encrypted(
                #"""
                {"data":{"companyDefaults":{"selfieReminderEnabled":true,"selfieReminderCount":"3","selfieActionTimeoutMinutes":10,"selfieWarningUploadMinutes":null},"siteOverrides":[{"siteId":"site-1","selfieReminderEnabled":false,"selfieReminderCount":1,"selfieActionTimeoutMinutes":5,"selfieWarningUploadMinutes":20,"selfieReminderResendCooldownMinutes":45},{"selfieReminderEnabled":true}]}}
                """#
            ),
        ])

        let configuration = try await repository.selfieReminderConfiguration()

        #expect(configuration.company == SelfieReminderValues(isEnabled: true, reminderCount: 3, actionTimeoutMinutes: 10))
        #expect(configuration.siteOverrides == [
            SelfieReminderSiteOverride(siteID: "site-1", values: SelfieReminderValues(
                isEnabled: false, reminderCount: 1, actionTimeoutMinutes: 5, warningUploadMinutes: 20, resendCooldownMinutes: 45
            )),
        ])
    }

    @Test("saving the selfie settings puts the company's numbers flat and the sites beside them")
    func saveSelfieReminders() async throws {
        let (repository, transport) = try makeRepository([
            "/api/setting/selfie-reminder": try Fixture.encrypted(#"{"message":"Saved.","data":null}"#),
        ])
        let company = SelfieReminderValues(
            isEnabled: true, reminderCount: 2, actionTimeoutMinutes: 10, warningUploadMinutes: 15, resendCooldownMinutes: 30
        )
        let site = SelfieReminderValues(
            isEnabled: false, reminderCount: 1, actionTimeoutMinutes: 3, warningUploadMinutes: 15, resendCooldownMinutes: 30
        )

        try await repository.saveSelfieReminderConfiguration(SelfieReminderConfiguration(
            company: company, siteOverrides: [SelfieReminderSiteOverride(siteID: "site-1", values: site)]
        ))
        try await repository.saveSelfieReminderConfiguration(SelfieReminderConfiguration(company: SelfieReminderValues()))

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["PUT", "PUT"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "selfieReminderEnabled": true, "selfieReminderCount": 2, "selfieActionTimeoutMinutes": 10,
            "selfieWarningUploadMinutes": 15, "selfieReminderResendCooldownMinutes": 30,
            "siteOverrides": [[
                "siteId": "site-1", "selfieReminderEnabled": false, "selfieReminderCount": 1, "selfieActionTimeoutMinutes": 3,
                "selfieWarningUploadMinutes": 15, "selfieReminderResendCooldownMinutes": 30,
            ]],
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["selfieReminderEnabled": false])
    }
}

@Suite("Number fields")
struct NumericInputRuleTests {
    @Test("the number is checked before the length, and text that is not a number fails the minimum")
    func failures() {
        let rule = NumericInputRule(minimum: 30, maximum: 10080)
        #expect(rule.failure(for: "") == .required)
        #expect(rule.failure(for: "29") == .belowMinimum)
        #expect(rule.failure(for: "abc") == .belowMinimum)
        #expect(rule.failure(for: " 45 ") == nil)
        #expect(rule.failure(for: "10081") == .aboveMaximum)
        #expect(rule.failure(for: "10080") == nil)

        let open = NumericInputRule(minimum: 5)
        #expect(open.failure(for: "999999") == nil)
        #expect(NumericInputRule().failure(for: "  ") == .tooShort)
    }

    @Test("a field that is not a number sends zero")
    func number() {
        #expect(NumericInputRule.number(in: " 45 ") == 45)
        #expect(NumericInputRule.number(in: "") == 0)
        #expect(NumericInputRule.number(in: "4x") == 0)
    }
}
