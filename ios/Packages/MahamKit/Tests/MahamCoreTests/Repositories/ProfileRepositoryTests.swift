import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("The user's own profile: repository")
struct ProfileRepositoryTests {
    private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
        let (client, transport, _) = try Fixture.client(tokens: RepositoryFixture.tokens, handler: RepositoryFixture.server(routes))
        return (client, transport)
    }

    @Test("a save sends only the fields that are set, under the server's names")
    func save() async throws {
        let (client, transport) = try makeClient([
            "/api/user/update-personal-profile": try Fixture.encrypted(#"{"message":"ok"}"#),
            "/api/profile-update-requests": try Fixture.encrypted(#"{"message":"ok"}"#),
        ])
        let repository = LiveProfileRepository(client: client)
        var own = ProfileFields()
        own.name = "Sara"
        own.email = "sara@example.com"
        own.emailToken = "tok-e"
        var request = ProfileFields()
        request.civilID = "123456789012"
        request.civilIDExpiryDate = "2030-01-01"
        request.nationalityID = "n-1"
        request.experience = 4

        try await repository.updateOwnProfile(own)
        try await repository.requestProfileChange(request)

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["PUT", "POST"])
        #expect(try Fixture.decryptedBody(of: requests[0]) == .object([
            "name": "Sara", "email": "sara@example.com", "emailToken": "tok-e",
        ]))
        #expect(try Fixture.decryptedBody(of: requests[1]) == .object([
            "civilId": "123456789012", "civilIdExpiryDate": "2030-01-01", "nationalityId": "n-1", "experience": 4,
        ]))
        #expect(ProfileFields().isEmpty)
        #expect(!request.isEmpty)
    }

    @Test("the steps of a credential change send their codes and tokens and return the next token")
    func credentialSteps() async throws {
        let (client, transport) = try makeClient([
            "/api/user/send-otp-old-cred": try Fixture.encrypted(#"{"data":{"token":"t-1"}}"#),
            "/api/user/auth/verify-otp": try Fixture.encrypted(#"{"data":{"token":"t-2"}}"#),
            "/api/user/auth/resend-otp": try Fixture.encrypted(#"{"data":{"token":"t-3"}}"#),
            "/api/user/change-credential": try Fixture.encrypted(#"{"data":{"token":"t-4"}}"#),
        ])
        let repository = LiveProfileRepository(client: client)

        #expect(try await repository.sendCodeToCurrentCredential(.mobile) == "t-1")
        #expect(try await repository.verifyCredentialCode("1234", token: "t-1", step: .current, kind: .mobile) == "t-2")
        #expect(try await repository.resendCredentialCode(token: "t-2", kind: .mobile) == "t-3")
        #expect(try await repository.submitNewCredential("+965 55512345", kind: .mobile, token: "t-3") == "t-4")

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            .object(["type": 1]),
            .object(["otp": "1234", "token": "t-1", "verifyType": 2, "type": 1]),
            .object(["preToken": "t-2", "type": 1]),
            .object(["type": 1, "token": "t-3", "mobile": "+965 55512345"]),
        ])
    }

    @Test("a code check never sends loginUserType, for either step and either credential")
    func verifyWithoutLoginUserType() async throws {
        let (client, transport) = try makeClient([
            "/api/user/auth/verify-otp": try Fixture.encrypted(#"{"data":{"token":"t-2"}}"#),
        ])
        let repository = LiveProfileRepository(client: client)

        _ = try await repository.verifyCredentialCode("1234", token: "t-1", step: .current, kind: .email)
        _ = try await repository.verifyCredentialCode("5678", token: "t-2", step: .new, kind: .mobile)

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            .object(["otp": "1234", "token": "t-1", "verifyType": 2, "type": 2]),
            .object(["otp": "5678", "token": "t-2", "verifyType": 3, "type": 1]),
        ])
        for body in bodies {
            guard case .object(let fields) = body else {
                Issue.record("The body is not an object")
                continue
            }
            #expect(fields["loginUserType"] == nil)
        }
    }

    @Test("an answer without a token is refused, and the countries keep their nationality")
    func tokensAndCountries() async throws {
        let (client, _) = try makeClient([
            "/api/user/send-otp-old-cred": try Fixture.encrypted(#"{"data":{}}"#),
            "/api/countries/list-countries": try Fixture.encrypted(
                #"{"data":[{"_id":"c-1","name":"Kuwait","nationality":"Kuwaiti","phonecode":965},{"name":"No id"}]}"#
            ),
        ])
        let repository = LiveProfileRepository(client: client)

        await #expect(throws: APIError.self) {
            _ = try await repository.sendCodeToCurrentCredential(.email)
        }
        #expect(try await repository.nationalities() == [NationalityOption(id: "c-1", name: "Kuwait", nationality: "Kuwaiti")])
    }
}
