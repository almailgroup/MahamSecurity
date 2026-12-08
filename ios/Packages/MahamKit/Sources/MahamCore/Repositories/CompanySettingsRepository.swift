import Foundation

/// The company's settings screens under Settings: the company's details, the common
/// settings and the selfie reminders. A Company role needs the screen's view key to read
/// and its view and update keys to save.
public protocol CompanySettingsRepository: Sendable {
    /// `GET /company/get-company-settings` (`company_setting_view`).
    func companySettings() async throws -> CompanySettings

    /// `POST /company/create-company-settings`, which creates or replaces them.
    func saveCompanySettings(_ draft: CompanySettingsDraft) async throws

    /// `GET /setting/v2/get-setting` (`common_setting_view`).
    func commonSettings() async throws -> CommonSettings

    /// `POST /setting/add-update-setting`.
    func saveCommonSettings(_ draft: CommonSettingsDraft) async throws

    /// `GET /setting/selfie-reminder` (`selfie_reminder_setting_view`).
    func selfieReminderConfiguration() async throws -> SelfieReminderConfiguration

    /// `PUT /setting/selfie-reminder`.
    func saveSelfieReminderConfiguration(_ configuration: SelfieReminderConfiguration) async throws
}

public struct LiveCompanySettingsRepository: CompanySettingsRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func companySettings() async throws -> CompanySettings {
        try await client.send(.get("/company/get-company-settings"), as: CompanySettings.self).data
    }

    public func saveCompanySettings(_ draft: CompanySettingsDraft) async throws {
        try await client.perform(APIRequest(.post, "/company/create-company-settings", body: .json(draft.body)))
    }

    public func commonSettings() async throws -> CommonSettings {
        try await client.send(.get("/setting/v2/get-setting"), as: CommonSettings.self).data
    }

    public func saveCommonSettings(_ draft: CommonSettingsDraft) async throws {
        try await client.perform(APIRequest(.post, "/setting/add-update-setting", body: .json(draft.body)))
    }

    public func selfieReminderConfiguration() async throws -> SelfieReminderConfiguration {
        try await client.send(.get("/setting/selfie-reminder"), as: SelfieReminderConfiguration.self).data
    }

    public func saveSelfieReminderConfiguration(_ configuration: SelfieReminderConfiguration) async throws {
        try await client.perform(APIRequest(.put, "/setting/selfie-reminder", body: .json(configuration.body)))
    }
}
