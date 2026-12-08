import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("The selfie a notification asks for: the requests")
struct SelfieVerificationRequestTests {
    private static let here = GeoPoint(longitude: 47.9776, latitude: 29.3763)

    @Test("a selfie for a visit names the visit, the stored photo and where it was taken")
    func attendanceBody() {
        let request = SelfieVerificationRequest(
            target: .attendance(id: "665f1c2ab7e4a1d2c3b4a597"),
            imagePath: "attendance-selfie/1_abc.jpg",
            position: Self.here,
            reason: "Not sent for a visit"
        )

        #expect(request.path == "/attendance/selfie-verification")
        #expect(request.body == [
            "attendanceId": "665f1c2ab7e4a1d2c3b4a597",
            "selfieImage": "attendance-selfie/1_abc.jpg",
            "latitude": 29.3763,
            "longitude": 47.9776,
        ])
    }

    @Test("an answer to a reminder sends the photo and the position, longitude first")
    func reminderBody() {
        let request = SelfieVerificationRequest(
            target: .reminder(id: "665f1c2ab7e4a1d2c3b4a598"),
            imagePath: " attendance-selfie/2_def.jpg ",
            position: Self.here
        )

        #expect(request.path == "/selfie-reminders/upload")
        #expect(request.body == [
            "selfieReminderId": "665f1c2ab7e4a1d2c3b4a598",
            "selfieImage": "attendance-selfie/2_def.jpg",
            "coordinates": [47.9776, 29.3763],
        ])
    }

    @Test("a warning answered with a photo and a reason sends both, the reason trimmed")
    func reminderWithReason() {
        let request = SelfieVerificationRequest(
            target: .reminder(id: "r-1"),
            imagePath: "attendance-selfie/2_def.jpg",
            position: Self.here,
            reason: "  Battery was flat \n"
        )

        #expect(request.body["reason"] == "Battery was flat")
        #expect(request.body["selfieImage"] == "attendance-selfie/2_def.jpg")
    }

    @Test("a reason alone leaves out the photo and the position, which the server does not read then")
    func reasonOnly() {
        let request = SelfieVerificationRequest(target: .reminder(id: "r-1"), imagePath: "  ", reason: "Camera broken")

        #expect(request.body == [
            "selfieReminderId": "r-1",
            "reason": "Camera broken",
        ])
    }

    @Test("the selfie is one encrypted POST to the path of its target", arguments: [
        SelfieVerificationRequest.Target.attendance(id: "a-1"), .reminder(id: "r-1"),
    ])
    func send(target: SelfieVerificationRequest.Target) async throws {
        let request = SelfieVerificationRequest(target: target, imagePath: "attendance-selfie/1_abc.jpg", position: Self.here)
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/attendance/selfie-verification": try Fixture.encrypted(#"{"message":"Selfie verification uploaded successfully."}"#),
                "/api/selfie-reminders/upload": try Fixture.encrypted(#"{"message":"Selfie uploaded."}"#),
            ])
        )

        try await LiveAttendanceRepository(client: client).verifySelfie(request)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(sent.url?.path == "/api" + request.path)
        #expect(sent.bearer == "access-1")
        #expect(try Fixture.decryptedBody(of: sent) == request.body)
    }

    @Test("a refusal comes back with the server's sentence")
    func refusal() async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/selfie-reminders/upload": Fixture.plain(#"{"error":"Selfie reminder has expired."}"#, status: 400),
            ])
        )
        let request = SelfieVerificationRequest(target: .reminder(id: "r-1"), reason: "Camera broken")

        await #expect(throws: APIError.http(HTTPFailure(status: 400, message: "Selfie reminder has expired."))) {
            try await LiveAttendanceRepository(client: client).verifySelfie(request)
        }
    }
}

@Suite("Legal pages: every language at once")
struct LegalTranslationsTests {
    @Test("the editor reads the page without a language and gets all four")
    func translations() async throws {
        let body = """
        {"message":"CMS retrieved.","data":{
          "en":{"description":"<p>Our terms</p>"},
          "ar":{"description":"<p>شروطنا</p>"},
          "hi":{"description":""},
          "ur":{"description":null}}}
        """
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/cms/get-cms": try Fixture.encrypted(body)])
        )

        let translations = try await LiveLegalRepository(client: client).translations(.termsAndConditions)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == "/api/cms/get-cms")
        #expect(request.url?.query == "type=2")
        #expect(translations.descriptions == ["en": "<p>Our terms</p>", "ar": "<p>شروطنا</p>"])
        #expect(translations.description(for: "ar") == "<p>شروطنا</p>")
        #expect(translations.description(for: "hi") == "")
        #expect(translations.description(for: "ur") == "")
    }

    @Test("a page never written comes back with nothing in any language", arguments: [
        #"{"data":{}}"#, #"{"data":null}"#, #"{"data":"none"}"#,
    ])
    func neverWritten(body: String) async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/cms/get-cms": try Fixture.encrypted(body)])
        )

        let translations = try await LiveLegalRepository(client: client).translations(.privacyPolicy)

        #expect(translations.descriptions.isEmpty)
    }

    @Test("Save sends the type and the four languages in one encrypted POST")
    func save() async throws {
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/cms/add-cms": try Fixture.encrypted(#"{"message":"CMS saved successfully."}"#),
            ])
        )
        let descriptions = [
            "en": "<p>Our terms</p>",
            "ar": "<p>شروطنا</p>",
            "hi": "<p>हमारी शर्तें</p>",
            "ur": "<p>ہماری شرائط</p>",
        ]

        try await LiveLegalRepository(client: client).save(.endUserLicense, descriptions: descriptions)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == "/api/cms/add-cms")
        #expect(try Fixture.decryptedBody(of: request) == [
            "type": 3,
            "descriptions": [
                "en": "<p>Our terms</p>",
                "ar": "<p>شروطنا</p>",
                "hi": "<p>हमारी शर्तें</p>",
                "ur": "<p>ہماری شرائط</p>",
            ],
        ])
    }

    @Test("a site supervisor's save is refused with the server's message")
    func refused() async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/cms/add-cms": Fixture.plain(#"{"error":"No access to this module."}"#, status: 406),
            ])
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 406, message: "No access to this module."))) {
            try await LiveLegalRepository(client: client).save(.privacyPolicy, descriptions: ["en": "<p>x</p>"])
        }
    }
}
