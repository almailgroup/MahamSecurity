import Foundation
import Observation
import MahamCore

/// What one employee type's card shows (Flutter `GuardTypeView`).
public struct EmployeeTypeCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let isActive: Bool
    public let showsToggle: Bool
    public let showsEdit: Bool
    public let showsDelete: Bool

    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The button offers the other status.
    public var toggleTitle: LKey { isActive ? .inActive : .active }

    public var hasActions: Bool { showsToggle || showsEdit || showsDelete }
}

/// "Employee Type" (Flutter `CreateGuardTypeView`): the company's employee categories,
/// searched and filtered by status, added, renamed, switched on or off and deleted.
@MainActor
@Observable
public final class EmployeeTypeListModel {
    public let list: PagedList<EmployeeType>
    public private(set) var statusFilter: ActiveStatusFilter = .all
    /// The type an action is under way for.
    public private(set) var busyTypeID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let criteria: SharedValue<EmployeeTypeQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(session: SessionStore, messages: MessageCenter, employees: any EmployeeRepository, timekeeper: Timekeeper = .system) {
        self.session = session
        self.messages = messages
        self.employees = employees
        let criteria = SharedValue(EmployeeTypeQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: EmployeeTypeListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.statusFilter = rememberedStatus
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<EmployeeType> { page, limit in
            let answer = try await employees.employeeTypes(criteria.current, page: page, limit: limit)
            return Page(items: answer.types, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(EmployeeRules.typeList) }

    public var canAdd: Bool { session.access.allows(EmployeeRules.typeAdd) }

    public var canUpdate: Bool { canView && session.access.allows(EmployeeRules.typeUpdate) }

    public var canDelete: Bool { canView && session.access.allows(EmployeeRules.typeDelete) }

    public var isFilterApplied: Bool { statusFilter != .all }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    public func refresh() async {
        guard canView else { return }
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func selectStatus(_ filter: ActiveStatusFilter) async {
        statusFilter = filter
        session.filterMemory.remember(filter, in: EmployeeTypeListModel.self, unfiltered: .all)
        criteria.current.activeStatus = filter.activeStatus
        await list.reload()
    }

    /// After a type was added on the form: the list is read again.
    public func added() async {
        await list.refresh()
    }

    /// After a type was renamed: the row changes in place, as in the Flutter list.
    public func renamed(_ type: EmployeeType, to title: String) {
        var updated = type
        updated.title = title
        list.update(updated)
    }

    // MARK: Rows

    public func card(for type: EmployeeType) -> EmployeeTypeCard {
        EmployeeTypeCard(
            id: type.id,
            title: type.displayTitle.isEmpty ? "\u{2014}" : type.displayTitle,
            isActive: type.isActiveStatus,
            showsToggle: canUpdate,
            showsEdit: canUpdate,
            showsDelete: canDelete
        )
    }

    public func toggleQuestion(for type: EmployeeType) -> ActiveToggleQuestion {
        type.isActiveStatus
            ? ActiveToggleQuestion(title: .inactiveEmployeeTypeTitle, message: .areYouSureWantToInactiveEmployeeTypeDesc, confirmTitle: .inActive)
            : ActiveToggleQuestion(title: .activeEmployeeTypeTitle, message: .areYouSureWantToActiveEmployeeTypeDesc, confirmTitle: .active)
    }

    /// Switches a type on or off after the user confirmed; the row changes in place. The
    /// server refuses while an active employee has the type, and says so.
    public func toggle(_ type: EmployeeType) async {
        guard canUpdate, busyTypeID == nil else { return }
        busyTypeID = type.id
        defer { busyTypeID = nil }
        do {
            try await employees.toggleEmployeeTypeStatus(id: type.id)
            var updated = type
            updated.isActive = type.isActiveStatus ? 2 : 1
            list.update(updated)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    public func delete(_ type: EmployeeType) async {
        guard canDelete, busyTypeID == nil else { return }
        busyTypeID = type.id
        defer { busyTypeID = nil }
        do {
            try await employees.deleteEmployeeType(id: type.id)
            list.remove(id: type.id)
            messages.showSuccess(.key(.employeeTypeDeletedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// The one field of the employee type form.
public enum EmployeeTypeField: Sendable, Hashable {
    case title
}

/// Adding an employee type, or renaming one (Flutter `createOrUpdateGuardTypeDialog`): a
/// name of 5 to 50 letters and spaces.
@MainActor
@Observable
public final class EmployeeTypeFormModel {
    public let type: EmployeeType?
    public private(set) var isSaving = false
    /// Set by a tap on "Create" or "Update" while the name is missing or wrong.
    public private(set) var check = FormCheck<EmployeeTypeField>()
    /// The saved name, set once the type was saved; the sheet closes then.
    public private(set) var savedTitle: String?
    private var storedTitle: String

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let employees: any EmployeeRepository

    public init(type: EmployeeType?, messages: MessageCenter, employees: any EmployeeRepository) {
        self.type = type
        self.storedTitle = type?.title ?? ""
        self.messages = messages
        self.employees = employees
    }

    public var isEditing: Bool { type != nil }

    public var screenTitle: LKey { isEditing ? .updateEmployeeType : .createEmployeeType }

    public var saveTitle: LKey { isEditing ? .update : .create }

    public var isSaved: Bool { savedTitle != nil }

    /// Letters of any alphabet and spaces, at most fifty.
    public var title: String {
        get { storedTitle }
        set { storedTitle = EmployeeRules.typeTitleInput(newValue) }
    }

    /// Shown as the user types, as in the Flutter dialog; "required" once the button was
    /// tapped with no name.
    public var titleError: DisplayText? {
        if let typed = EmployeeRules.typeTitleError(storedTitle) { return typed }
        return EmployeeRules.isValidTypeTitle(storedTitle) ? nil : check.shows(.key(.errorExtraInputRequired))
    }

    /// The name is acceptable and the form may be sent now.
    public var canSave: Bool {
        isSaveAvailable && EmployeeRules.isValidTypeTitle(storedTitle)
    }

    /// The button is tappable until the type is saved, except while it is being sent.
    public var isSaveAvailable: Bool {
        !isSaving && !isSaved
    }

    public func save() async {
        guard isSaveAvailable, check.attempt(EmployeeRules.isValidTypeTitle(storedTitle) ? [] : [.title]) else { return }
        let trimmed = storedTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        isSaving = true
        defer { isSaving = false }
        do {
            if let type {
                try await employees.updateEmployeeType(type, title: trimmed)
                messages.showSuccess(.key(.employeeTypeUpdatedSuccessfully))
            } else {
                try await employees.createEmployeeType(title: trimmed)
                messages.showSuccess(.key(.employeeTypeCreatedSuccessfully))
            }
            savedTitle = trimmed
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
