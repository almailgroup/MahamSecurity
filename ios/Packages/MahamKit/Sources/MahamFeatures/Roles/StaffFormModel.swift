import Foundation
import Observation
import MahamCore

/// "Add Member" and "Edit Member" (Flutter `AddSupervisorView`): full name, email address,
/// mobile number, a password for a new account, and the role. "Create" stays disabled
/// until every field passes.
@MainActor
@Observable
public final class StaffFormModel {
    /// The fields, in screen order.
    public enum Field: Sendable, Hashable {
        case name
        case email
        case mobile
        case password
        case role
    }

    public let arguments: StaffFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// The active roles of the first page, as the Flutter form reads them.
    public private(set) var roles: [CompanyRole] = []
    public private(set) var mobileCountry: Country = .kuwait
    public private(set) var roleID: String?
    public private(set) var edited: Set<Field> = []
    /// Set by a tap on "Create" or "Save" while a field is missing or wrong.
    public private(set) var check = FormCheck<Field>()

    private var storedName: String
    private var storedEmail: String
    private var storedMobile: String
    private var storedPassword = ""

    @ObservationIgnored private var hasStarted = false
    /// The role the account held when the form opened, in case the list does not offer it.
    @ObservationIgnored private let originalRoleName: String?
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let repository: any RoleRepository
    @ObservationIgnored private let changes: RoleChangeLog

    public init(
        arguments: StaffFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        roles: any RoleRepository,
        changes: RoleChangeLog
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.repository = roles
        self.changes = changes
        if case .edit(let member) = arguments {
            storedName = member.name ?? ""
            storedEmail = member.email ?? ""
            let mobile = EditProfileModel.splitMobile(member.mobile ?? "")
            mobileCountry = mobile.country
            storedMobile = mobile.number
            roleID = member.roleID
            originalRoleName = EmployeeText.filled(member.roleName)
        } else {
            storedName = ""
            storedEmail = ""
            storedMobile = ""
            originalRoleName = nil
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    public var canUse: Bool {
        session.access.allows(isEditing ? RoleRules.staffUpdate : RoleRules.staffAddForm)
    }

    public var titleKey: LKey { isEditing ? .editSupervisor : .addSupervisor }

    public var saveTitle: LKey { isEditing ? .update : .create }

    private var editedMember: StaffMember? {
        if case .edit(let member) = arguments { return member }
        return nil
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the roles to choose from: every role, without a filter, keeping the active
    /// ones. Page 0 asks for the whole list, as the server pages only when both numbers are
    /// set; the Flutter form read only the first ten.
    public func load() async {
        guard canUse else { return }
        phase = .loading
        do {
            let page = try await repository.roles(CompanyRoleQuery(), page: 0, limit: 0)
            roles = page.roles.filter(\.isActiveStatus)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: Fields

    public var name: String {
        get { storedName }
        set { storedName = newValue; edited.insert(.name) }
    }

    public var email: String {
        get { storedEmail }
        set { storedEmail = newValue; edited.insert(.email) }
    }

    /// Digits only.
    public var mobileNumber: String {
        get { storedMobile }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: 15)
            guard digits != storedMobile else { return }
            storedMobile = digits
            edited.insert(.mobile)
        }
    }

    public func selectMobileCountry(_ country: Country) {
        mobileCountry = country
        if !storedMobile.isEmpty { edited.insert(.mobile) }
    }

    /// At most twenty characters, the server's limit.
    public var password: String {
        get { storedPassword }
        set { storedPassword = String(newValue.prefix(InputLimits.passwordMaxLength)); edited.insert(.password) }
    }

    public var showsPassword: Bool { !isEditing }

    public func selectRole(id: String) {
        guard roles.contains(where: { $0.id == id }) else { return }
        roleID = id
    }

    /// The chosen role's name; for a change, the account's role even when the list of the
    /// first page does not hold it.
    public var roleTitle: String? {
        guard let roleID else { return nil }
        if let role = roles.first(where: { $0.id == roleID }) {
            return EmployeeText.filled(role.roleName)
        }
        return originalRoleName
    }

    // MARK: Checks

    private func failure(for field: Field) -> DisplayText? {
        switch field {
        case .name: return InputValidator.name(storedName)?.displayText
        case .email: return InputValidator.email(storedEmail)?.displayText
        case .mobile: return InputValidator.mobile(storedMobile, phoneRule: mobileCountry.phoneRule)?.displayText
        case .password: return isEditing ? nil : InputValidator.newPassword(storedPassword)?.displayText
        case .role: return isValid(.role) ? nil : .key(.roleIsRequired)
        }
    }

    private func isValid(_ field: Field) -> Bool {
        switch field {
        case .name: return InputValidator.name(storedName) == nil
        case .email: return InputValidator.email(storedEmail) == nil
        case .mobile: return InputValidator.mobile(storedMobile, phoneRule: mobileCountry.phoneRule) == nil
        case .password: return isEditing || InputValidator.newPassword(storedPassword) == nil
        case .role: return roleID.map { (id: String) in !id.isEmpty } ?? false
        }
    }

    /// The message under a field, once the user has changed it or tapped the button.
    public func error(for field: Field) -> DisplayText? {
        check.shows(failure(for: field), early: edited.contains(field))
    }

    // MARK: Saving

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable: the roles are read and nothing is being sent. An unfinished
    /// form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && !isSaving && phase == .loaded
    }

    private var invalidFields: [Field] {
        [Field.name, .email, .mobile, .password, .role].filter { (field: Field) in !isValid(field) }
    }

    private var fullMobile: String {
        "+\(mobileCountry.dialCode) \(storedMobile)"
    }

    /// Whether a change differs from the account as it was (Flutter `isGuardDataEdited`).
    var hasChanges: Bool {
        guard let member = editedMember else { return true }
        return member.name != storedName
            || member.email != storedEmail
            || member.mobile != fullMobile
            || member.roleID != roleID
    }

    var draft: StaffDraft? {
        guard let roleID else { return nil }
        return StaffDraft(
            name: InputValidator.dartTrimmed(storedName),
            email: InputValidator.dartTrimmed(storedEmail),
            mobile: fullMobile,
            password: isEditing ? nil : InputValidator.dartTrimmed(storedPassword),
            roleID: roleID
        )
    }

    /// Sends the account. A change that changes nothing is not sent, and the form closes as
    /// if it had been.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields), let draft else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            if let member = editedMember {
                if hasChanges {
                    try await repository.updateStaff(id: member.id, draft)
                    changes.recordChange()
                }
                messages.showSuccess(.key(.supervisorUpdatedSuccessfully))
            } else {
                try await repository.createStaff(draft)
                changes.recordChange()
                messages.showSuccess(.key(.supervisorCreatedSuccessfully))
            }
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
