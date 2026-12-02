import Foundation

/// The signed-in user's own profile: saving it, an employee's request to change it, and
/// the steps of changing the email address or mobile number.
public protocol ProfileRepository: Sendable {
    /// `GET /countries/list-countries`: the countries a nationality is chosen from.
    func nationalities() async throws -> [NationalityOption]

    /// `PUT /user/update-personal-profile`.
    func updateOwnProfile(_ fields: ProfileFields) async throws

    /// `POST /profile-update-requests`: an employee's changes, which wait for approval.
    func requestProfileChange(_ fields: ProfileFields) async throws

    /// `POST /user/send-otp-old-cred`: sends a code to the current credential and returns
    /// the token the code is checked against.
    func sendCodeToCurrentCredential(_ kind: CredentialKind) async throws -> String

    /// `POST /user/auth/verify-otp`: checks a code and returns the token of the next step.
    func verifyCredentialCode(
        _ code: String,
        token: String,
        step: CredentialCodeStep,
        kind: CredentialKind,
        accountType: AccountType
    ) async throws -> String

    /// `POST /user/auth/resend-otp`: sends the code again and returns its new token.
    func resendCredentialCode(token: String, kind: CredentialKind) async throws -> String

    /// `POST /user/change-credential`: sends a code to the new credential and returns the
    /// token it is checked against.
    func submitNewCredential(_ value: String, kind: CredentialKind, token: String) async throws -> String
}

public struct LiveProfileRepository: ProfileRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func nationalities() async throws -> [NationalityOption] {
        let list = try await client.send(.get("/countries/list-countries"), as: LossyList<NationalityOption>.self)
        return list.data.elements.filter { !$0.id.isEmpty }
    }

    public func updateOwnProfile(_ fields: ProfileFields) async throws {
        try await client.perform(APIRequest(.put, "/user/update-personal-profile", body: .json(fields.body)))
    }

    public func requestProfileChange(_ fields: ProfileFields) async throws {
        try await client.perform(APIRequest(.post, "/profile-update-requests", body: .json(fields.body)))
    }

    public func sendCodeToCurrentCredential(_ kind: CredentialKind) async throws -> String {
        let body: JSONValue = .object(["type": .int(kind.rawValue)])
        return try await token(APIRequest(.post, "/user/send-otp-old-cred", body: .json(body)))
    }

    public func verifyCredentialCode(
        _ code: String,
        token: String,
        step: CredentialCodeStep,
        kind: CredentialKind,
        accountType: AccountType
    ) async throws -> String {
        var object: [String: JSONValue] = [
            "otp": .string(code),
            "token": .string(token),
            "verifyType": .int(step.rawValue),
            "type": .int(kind.rawValue),
        ]
        if let userType = accountType.serverValue {
            object["loginUserType"] = .int(userType)
        }
        return try await self.token(APIRequest(.post, "/user/auth/verify-otp", body: .json(.object(object))))
    }

    public func resendCredentialCode(token: String, kind: CredentialKind) async throws -> String {
        let body: JSONValue = .object(["preToken": .string(token), "type": .int(kind.rawValue)])
        return try await self.token(APIRequest(.post, "/user/auth/resend-otp", body: .json(body)))
    }

    public func submitNewCredential(_ value: String, kind: CredentialKind, token: String) async throws -> String {
        var object: [String: JSONValue] = ["type": .int(kind.rawValue), "token": .string(token)]
        object[kind == .mobile ? "mobile" : "email"] = .string(value)
        return try await self.token(APIRequest(.post, "/user/change-credential", body: .json(.object(object))))
    }

    private func token(_ request: APIRequest) async throws -> String {
        let payload = try await client.send(request, as: OTPTokenPayload.self).data
        guard let token = payload.token, !token.isEmpty else {
            throw APIError.invalidResponse(.undecodable("token"))
        }
        return token
    }
}
