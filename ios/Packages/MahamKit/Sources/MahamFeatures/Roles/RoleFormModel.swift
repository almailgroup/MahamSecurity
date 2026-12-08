import Foundation
import Observation
import MahamCore

/// The parts of the role form, in screen order.
public enum RoleFormField: Sendable, Hashable {
    case name
    case permissions
}

/// "Add Role" and "Edit Role" (Flutter `AddRoleView`): the role's name and its permissions,
/// grouped by module, with a tick for every permission, one for a module of several, and
/// "Select all". "Create" stays tappable: until the name passes and a permission is ticked,
/// a tap shows what is missing.
@MainActor
@Observable
public final class RoleFormModel {
    public let arguments: RoleFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    public private(set) var groups: [PermissionGroup] = []
    public private(set) var selectedIDs: Set<String> = []
    public private(set) var roleName: String
    public private(set) var hasEditedName = false
    /// Set by a tap on "Create" or "Save" while something is missing.
    public private(set) var check = FormCheck<RoleFormField>()

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let roles: any RoleRepository
    @ObservationIgnored private let changes: RoleChangeLog

    public init(
        arguments: RoleFormArguments,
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
        self.roles = roles
        self.changes = changes
        if case .edit(let role) = arguments {
            roleName = role.roleName ?? ""
        } else {
            roleName = ""
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    public var canUse: Bool {
        session.access.allows(isEditing ? RoleRules.roleUpdate : RoleRules.roleAddForm)
    }

    public var titleKey: LKey { isEditing ? .editRole : .addRole }

    public var saveTitle: LKey { isEditing ? .update : .create }

    private var editedRole: CompanyRole? {
        if case .edit(let role) = arguments { return role }
        return nil
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads every permission and, for a change, the ones the role holds.
    public func load() async {
        guard canUse else { return }
        phase = .loading
        do {
            let catalog = try await roles.permissionCatalog()
            var selected: Set<String> = []
            if let role = editedRole {
                let details = try await roles.roleDetails(id: role.id)
                selected = Set(details.permissionIDs)
            }
            groups = catalog.groups
            selectedIDs = selected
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

    // MARK: Name

    public func setRoleName(_ text: String) {
        guard text != roleName else { return }
        roleName = text
        hasEditedName = true
    }

    /// Untouched, the name is held to the looser rule of `ExtraInput.pure`.
    private var nameFailure: ExtraInputFailure? {
        (hasEditedName ? RoleRules.roleNameRule : .untouched).failure(for: roleName)
    }

    public var nameError: DisplayText? {
        check.shows(nameFailure.map(RoleRules.roleNameRule.message(for:)), early: hasEditedName)
    }

    // MARK: Permissions

    private var allIDs: [String] {
        groups.flatMap { $0.permissions.map(\.id) }
    }

    /// "Select all" and the module ticks show once the permissions are there.
    public var showsPermissions: Bool { !groups.isEmpty }

    public var isAllSelected: Bool {
        let all = allIDs
        return !all.isEmpty && all.allSatisfy { selectedIDs.contains($0) }
    }

    /// A module of a single permission has no tick of its own.
    public func hasModuleToggle(_ group: PermissionGroup) -> Bool {
        group.permissions.count > 1
    }

    public func isModuleSelected(_ group: PermissionGroup) -> Bool {
        group.permissions.allSatisfy { selectedIDs.contains($0.id) }
    }

    public func isSelected(_ permission: PermissionChoice) -> Bool {
        selectedIDs.contains(permission.id)
    }

    public func toggle(_ permission: PermissionChoice) {
        if selectedIDs.contains(permission.id) {
            selectedIDs.remove(permission.id)
        } else {
            selectedIDs.insert(permission.id)
        }
    }

    public func toggleModule(_ group: PermissionGroup) {
        let ids = group.permissions.map(\.id)
        if isModuleSelected(group) {
            selectedIDs.subtract(ids)
        } else {
            selectedIDs.formUnion(ids)
        }
    }

    public func toggleAll() {
        selectedIDs = isAllSelected ? [] : Set(allIDs)
    }

    /// Above the permissions once "Create" or "Save" was tapped with none ticked.
    public var permissionsError: DisplayText? {
        selectedIDs.isEmpty ? check.shows(.key(.roleSelectAtLeastOnePermission)) : nil
    }

    // MARK: Saving

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable: the permissions are read and nothing is being sent. An
    /// unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && !isSaving && phase == .loaded
    }

    private var invalidFields: [RoleFormField] {
        FormCheck<RoleFormField>.failing(
            (.name, nameFailure != nil),
            (.permissions, selectedIDs.isEmpty)
        )
    }

    /// The ticked permissions in the order of the form.
    var permissionIDsToSend: [String] {
        allIDs.filter { selectedIDs.contains($0) }
            + selectedIDs.filter { id in !allIDs.contains(id) }.sorted()
    }

    /// Sends the role. On success the screen goes back to the list, which loads again.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields) else { return }
        isSaving = true
        defer { isSaving = false }
        let name = InputValidator.dartTrimmed(roleName)
        let ids = permissionIDsToSend
        do {
            if let role = editedRole {
                try await roles.updateRole(id: role.id, name: name, permissionIDs: ids)
                messages.showSuccess(.key(.roleUpdatedSuccessfully))
            } else {
                try await roles.createRole(name: name, permissionIDs: ids)
                messages.showSuccess(.key(.roleCreatedSuccessfully))
            }
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
