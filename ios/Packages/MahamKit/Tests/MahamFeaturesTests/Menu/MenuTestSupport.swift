import Foundation
import MahamCore
@testable import MahamFeatures

/// Plays the dashboard summary call.
final class StubDashboardRepository: DashboardRepository, @unchecked Sendable {
    let calls = Locked(0)
    let outcome = Locked<Result<DashboardSummary, APIError>>(.failure(.noConnection))
    let gate = Locked<Gate?>(nil)

    func summary() async throws -> DashboardSummary {
        calls.update { $0 += 1 }
        let answer = outcome.get()
        await gate.get()?.pass()
        return try answer.get()
    }

    let dashboardCalls = Locked(0)
    let dashboardOutcome = Locked<Result<HomeDashboard, APIError>>(.failure(.noConnection))
    let dashboardGate = Locked<Gate?>(nil)

    func dashboard() async throws -> HomeDashboard {
        dashboardCalls.update { $0 += 1 }
        let answer = dashboardOutcome.get()
        await dashboardGate.get()?.pass()
        return try answer.get()
    }
}

/// Plays the legal pages: one answer and, when a test wants to hold it, one gate per language.
final class StubLegalRepository: LegalRepository, @unchecked Sendable {
    struct Request: Sendable, Equatable {
        let type: LegalDocumentType
        let languageCode: String
    }

    let requests = Locked<[Request]>([])
    let outcomes = Locked<[String: Result<LegalDocument, APIError>]>([:])
    let gates = Locked<[String: Gate]>([:])

    func document(_ type: LegalDocumentType, languageCode: String) async throws -> LegalDocument {
        requests.update { $0.append(Request(type: type, languageCode: languageCode)) }
        let answer = outcomes.get()[languageCode] ?? .failure(.noConnection)
        await gates.get()[languageCode]?.pass()
        return try answer.get()
    }

    // Every language at once, for the editor.

    struct Save: Sendable, Equatable {
        let type: LegalDocumentType
        let descriptions: [String: String]
    }

    let translationRequests = Locked<[LegalDocumentType]>([])
    let translationsOutcome = Locked<Result<LegalDocumentTranslations, APIError>>(
        .success(LegalDocumentTranslations(descriptions: [:]))
    )
    let saves = Locked<[Save]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    /// Holds the answer to a save.
    let saveGate = Locked<Gate?>(nil)

    func translations(_ type: LegalDocumentType) async throws -> LegalDocumentTranslations {
        translationRequests.update { $0.append(type) }
        return try translationsOutcome.get().get()
    }

    func save(_ type: LegalDocumentType, descriptions: [String: String]) async throws {
        saves.update { $0.append(Save(type: type, descriptions: descriptions)) }
        await saveGate.get()?.pass()
        try saveOutcome.get().get()
    }
}

final class StubClipboard: TextClipboard, @unchecked Sendable {
    let copied = Locked<[String]>([])

    @MainActor
    func copy(_ text: String) {
        copied.update { $0.append(text) }
    }
}

enum MenuSample {
    static let strongPassword = "Dummy#Pass1"
    static let otherStrongPassword = "Dummy#Pass2"
    static let setup = TwoFactorSetup(qrCodeDataURL: "data:image/png;base64,iVBORw0KGgo=", secret: "DUMMYSECRETKEY22")
    static let secondSetup = TwoFactorSetup(qrCodeDataURL: nil, secret: "DUMMYSECRETKEY33")

    static func refusal(_ status: Int, _ message: String? = nil) -> APIError {
        .http(HTTPFailure(status: status, message: message))
    }

    static func access(_ accountType: AccountType, _ permissions: [PermissionKey] = []) -> AccessControl {
        AccessControl(accountType: accountType, permissions: PermissionSet(permissions))
    }

    /// Every key the menus look at, so that a staff member with all of them sees everything.
    static let everyMenuPermission: [PermissionKey] = [
        .employeeTypeList, .employeeList, .siteList, .siteSupervisorList, .shiftingList, .instructionList,
        .schedulingList, .employeeAvailabilityList, .leaveList, .leavePolicyList, .payrollSettingList,
        .penaltyList, .penaltyOptionList, .assetList, .assetCategoryList, .incidentReportList,
        .deliveryList, .deliveryTypeList, .visitorList, .attendanceList, .attendanceApprovalList,
        .manualEntryList, .missedSelfieList, .peerVerificationList, .taskMainList, .complaintList,
        .sosList, .employeeListNotes, .profileUpdateRequestList, .accountDeleteRequestList,
        .newsCreateList, .announcementCreateList, .supervisorRoleList, .companyProfileView,
        .commonSettingView, .graceSettingView, .companySettingView, .selfieReminderSettingView,
        .holidaySettingView, .companySendNotificationList, .companySendEmailList, .policyCreateList,
        .companyCmsPageView, .companyCmsUpdate,
    ]
}

/// A signed-in session with the shell around it: navigation, messages, the badge counts and
/// the stub repositories the menu screens talk to.
@MainActor
struct MenuHarness {
    let base: SessionHarness
    let navigation = NavigationState()
    let messages: MessageCenter
    let dashboard = StubDashboardRepository()
    let legal = StubLegalRepository()
    let legalChanges = LegalDocumentChangeLog()
    let clipboard = StubClipboard()
    let counts: PendingCounts

    init(user: User, permissions: PermissionSet = .empty) async {
        base = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: user,
            cachedPermissions: permissions,
            permissions: [.success(permissions)]
        )
        // A message stays until the test has read it.
        messages = MessageCenter(sleep: { _ in throw CancellationError() })
        navigation.follow(base.session)
        counts = PendingCounts(session: base.session, dashboard: dashboard)
        await base.session.restore()
    }

    static func signedIn(as accountType: AccountType, permissions: [PermissionKey] = []) async -> MenuHarness {
        await MenuHarness(user: Sample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { base.session }
    var users: StubUserRepository { base.users }
    var auth: StubAuthRepository { base.auth }

    /// What is pushed on the selected destination.
    var pushed: [Route] { navigation.path(for: navigation.selection) }

    var errorText: DisplayText? {
        messages.current?.kind == .error ? messages.current?.text : nil
    }

    var successText: DisplayText? {
        messages.current?.kind == .success ? messages.current?.text : nil
    }

    func profileMenu() -> ProfileMenuModel {
        ProfileMenuModel(session: session, navigation: navigation, counts: counts, users: users, messages: messages)
    }

    func settingsMenu() -> SettingsMenuModel {
        SettingsMenuModel(session: session, navigation: navigation, counts: counts, users: users, messages: messages)
    }

    func twoFactorSetup() -> TwoFactorSetupModel {
        TwoFactorSetupModel(
            session: session,
            navigation: navigation,
            users: users,
            messages: messages,
            clipboard: clipboard
        )
    }

    func legalDocument(_ type: LegalDocumentType, language: AppLanguage = .english) -> LegalDocumentModel {
        LegalDocumentModel(
            type: type,
            language: language,
            session: session,
            navigation: navigation,
            legal: legal,
            changes: legalChanges
        )
    }

    func legalEditor(_ type: LegalDocumentType) -> LegalDocumentEditorModel {
        LegalDocumentEditorModel(
            type: type,
            session: session,
            navigation: navigation,
            messages: messages,
            legal: legal,
            changes: legalChanges
        )
    }
}

extension Array where Element == MenuEntry {
    var ids: [String] { map(\.id) }

    func entry(_ id: String) -> MenuEntry? {
        for entry in self {
            if entry.id == id { return entry }
            if let child = entry.children.entry(id) { return child }
        }
        return nil
    }
}
