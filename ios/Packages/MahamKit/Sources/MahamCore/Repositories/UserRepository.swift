import Foundation

/// The signed-in user's own profile, permissions and account security. Every call needs a
/// stored session and throws `APIError` only.
public protocol UserRepository: Sendable {
    /// `GET /user/get-profile?isPermission=true`. The flag makes the server skip the role
    /// permission check, so a Company role can always load its own profile.
    func profile() async throws -> User

    /// `GET /role/permission-list`: the permission keys of the caller's role. Only a Company
    /// role may ask; every other mobile account type is refused with HTTP 406.
    func rolePermissions() async throws -> PermissionSet

    /// `POST /user/auth/change-password`. Answers 400 when the current password is wrong and
    /// 409 when the new one equals it. The other sessions of the account are signed out;
    /// this one stays. A Company role needs the `company_changes_password` permission (406).
    func changePassword(current: String, new: String, confirmation: String) async throws

    /// `PUT /user/auth/generate-google-2fa`: creates and stores a new authenticator secret.
    /// Two-factor stays as it was until `toggleTwoFactor` confirms a code.
    func generateTwoFactorSecret() async throws -> TwoFactorSetup

    /// `PUT /user/auth/google-2fa-check`: with a correct code the server flips two-factor,
    /// on when it was off and off when it was on, and deletes the secret when it turns it
    /// off. The answer does not say which way it went, so check `User.twoFactorStatus`
    /// before the call and reload the profile after it. A wrong code is HTTP 400.
    func toggleTwoFactor(code: String) async throws

    /// `POST /user/auth/google-2fa-verify`: checks a code without changing anything, to
    /// confirm the user before a sensitive action. HTTP 400 for a wrong code, and also when
    /// two-factor is off.
    func verifyTwoFactorCode(_ code: String) async throws

    /// `PUT /user/update-personal-profile` with `language` only: the language the server
    /// uses for this user's notifications and emails (`en`, `ar`, `hi` or `ur`; anything
    /// else is HTTP 400). A Company role needs the `company_profile_view` and
    /// `company_profile_update` permissions (406).
    func saveLanguage(_ languageCode: String) async throws

    /// `POST /user/account-delete-request` with an empty object: asks for the account to be
    /// deleted. The request waits for approval and the user stays signed in; an approved
    /// deletion arrives as a forced sign-out.
    func requestAccountDeletion() async throws
}

public struct LiveUserRepository: UserRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func profile() async throws -> User {
        let request = APIRequest.get("/user/get-profile", query: ["isPermission": true])
        return try await client.send(request, as: User.self).data
    }

    public func rolePermissions() async throws -> PermissionSet {
        try await client.send(.get("/role/permission-list"), as: PermissionSet.self).data
    }

    public func changePassword(current: String, new: String, confirmation: String) async throws {
        let body = ChangePasswordBody(currentPassword: current, newPassword: new, confirmPassword: confirmation)
        try await client.perform(APIRequest(.post, "/user/auth/change-password", body: try .encoding(body)))
    }

    public func generateTwoFactorSecret() async throws -> TwoFactorSetup {
        try await client.send(APIRequest(.put, "/user/auth/generate-google-2fa"), as: TwoFactorSetup.self).data
    }

    public func toggleTwoFactor(code: String) async throws {
        let body = AuthenticatorCodeBody(otp: TextRules.trim(code))
        try await client.perform(APIRequest(.put, "/user/auth/google-2fa-check", body: try .encoding(body)))
    }

    public func verifyTwoFactorCode(_ code: String) async throws {
        let body = AuthenticatorCodeBody(otp: TextRules.trim(code))
        try await client.perform(APIRequest(.post, "/user/auth/google-2fa-verify", body: try .encoding(body)))
    }

    public func saveLanguage(_ languageCode: String) async throws {
        let body = LanguageBody(language: languageCode)
        try await client.perform(APIRequest(.put, "/user/update-personal-profile", body: try .encoding(body)))
    }

    public func requestAccountDeletion() async throws {
        try await client.perform(APIRequest(.post, "/user/account-delete-request", body: .json(.object([:]))))
    }
}

private struct ChangePasswordBody: Encodable {
    let currentPassword: String
    let newPassword: String
    let confirmPassword: String
}

private struct AuthenticatorCodeBody: Encodable {
    let otp: String
}

private struct LanguageBody: Encodable {
    let language: String
}
