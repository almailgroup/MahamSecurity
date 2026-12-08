import Foundation
import Observation
import MahamCore

/// The filters of the employee list (Flutter `_openFilterSheet`).
public struct EmployeeFilters: Sendable, Hashable {
    public var status: ActiveStatusFilter = .all
    public var siteID: String?
    public var employeeTypeID: String?
    /// "Expired": only employees with a document that has expired.
    public var expiredOnly = false

    public init(status: ActiveStatusFilter = .all, siteID: String? = nil, employeeTypeID: String? = nil, expiredOnly: Bool = false) {
        self.status = status
        self.siteID = siteID
        self.employeeTypeID = employeeTypeID
        self.expiredOnly = expiredOnly
    }
}

/// What the filter sheet edits: a copy of the filters with the lists to choose from.
/// Nothing reaches the list until "Apply".
public struct EmployeeFilterDraft: Sendable, Hashable {
    public var filters: EmployeeFilters
    public let sites: [EmployeeSiteOption]
    public let types: [EmployeeType]
    /// The company side picks a site, unless the list is fixed to one.
    public let showsSiteFilter: Bool
    /// "Clear" shows while the applied filters differ from the list's own.
    public let canClear: Bool

    public var siteTitle: String? {
        filters.siteID.flatMap { id in sites.first { $0.id == id }?.label }
    }

    public var typeTitle: String? {
        filters.employeeTypeID.flatMap { id in types.first { $0.id == id }?.displayTitle }
    }
}

/// "Employee List" (Flutter `GuardListScreen`): the company's employees, searched and
/// filtered, with the actions the role allows on each card. A site supervisor sees the
/// employees of their sites and can only open them.
@MainActor
@Observable
public final class EmployeeListModel {
    public let list: PagedList<Employee>
    /// The site the list is fixed to, when opened from a site.
    public let initialSite: SiteOption?
    public private(set) var filters: EmployeeFilters
    /// The employee an action is under way for.
    public private(set) var busyEmployeeID: String?
    public private(set) var isPreparingFilter = false
    /// The two-factor step before an employee's password is set.
    public let passwordGate: AccountPasswordGate

    @ObservationIgnored private var sites: [EmployeeSiteOption] = []
    @ObservationIgnored private var types: [EmployeeType] = []
    private var selfieSettings: SelfieReminderSettings?
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let selfieRequests: any SelfieRequestRepository
    @ObservationIgnored private let changes: EmployeeChangeLog
    @ObservationIgnored private let criteria: SharedValue<EmployeeQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        initialSite: SiteOption? = nil,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        employees: any EmployeeRepository,
        users: any UserRepository,
        selfieRequests: any SelfieRequestRepository,
        changes: EmployeeChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.initialSite = initialSite
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.employees = employees
        self.selfieRequests = selfieRequests
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        self.passwordGate = AccountPasswordGate(session: session, navigation: navigation, messages: messages, users: users)
        // A list opened for one site starts on that site; the general list on the filters
        // used last in this session.
        let filters = initialSite == nil
            ? session.filterMemory.recall(EmployeeFilters.self, in: EmployeeListModel.self) ?? EmployeeFilters(siteID: nil)
            : EmployeeFilters(siteID: initialSite?.id)
        self.filters = filters
        let criteria = SharedValue(Self.query(for: filters, search: nil, accountType: session.accountType))
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Employee> { page, limit in
            let answer = try await employees.employees(criteria.current, page: page, limit: limit)
            return Page(items: answer.employees, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(EmployeeRules.list) }

    public var canAdd: Bool { session.access.allows(EmployeeRules.add) }

    public var canViewDetails: Bool { session.access.allows(EmployeeRules.view) }

    private var isCompanySide: Bool { session.accountType.showsSiteFilterInLists }

    public var isFilterApplied: Bool {
        filters.status != .all || filters.siteID != initialSite?.id || filters.employeeTypeID != nil || filters.expiredOnly
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
        await loadFilterData()
    }

    /// Call when the screen comes back to the front: the list loads again after an
    /// employee was saved or given a new password above it.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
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

    /// The types, the sites and whether selfie reminders are on, read once. The Flutter
    /// list carries on without whatever fails.
    private func loadFilterData() async {
        if types.isEmpty, let found = try? await employees.allEmployeeTypes(activeStatus: nil) {
            types = found
        }
        if isCompanySide, sites.isEmpty, let found = try? await employees.sites() {
            sites = found
        }
        if session.accountType.showsSelfieReminderSettings, selfieSettings == nil {
            selfieSettings = try? await employees.selfieReminderSettings(skipsPermission: selfieSettingsSkipPermission)
        }
    }

    /// The owner, and staff who may list employees, read the setting without its own
    /// permission, as the Flutter list asks.
    private var selfieSettingsSkipPermission: Bool {
        switch session.accountType {
        case .company: return true
        case .companyRole: return session.access.permissions.contains(.employeeList)
        case .admin, .subAdmin, .guard, .siteManagement, .siteSupervisor, .unknown: return false
        }
    }

    // MARK: Filters

    /// The sheet's starting point, after the lists it offers were read.
    public func makeFilterDraft() async -> EmployeeFilterDraft {
        isPreparingFilter = true
        await loadFilterData()
        isPreparingFilter = false
        return EmployeeFilterDraft(
            filters: filters,
            sites: sites,
            types: types,
            showsSiteFilter: initialSite == nil && isCompanySide,
            canClear: isFilterApplied
        )
    }

    public func apply(_ draft: EmployeeFilterDraft) async {
        var chosen = draft.filters
        if initialSite != nil || !isCompanySide {
            chosen.siteID = initialSite?.id
        }
        await apply(chosen)
    }

    public func clearFilters() async {
        await apply(EmployeeFilters(siteID: initialSite?.id))
    }

    private func apply(_ chosen: EmployeeFilters) async {
        filters = chosen
        if initialSite == nil {
            session.filterMemory.remember(chosen, in: EmployeeListModel.self, unfiltered: EmployeeFilters(siteID: nil))
        }
        criteria.current = Self.query(for: chosen, search: criteria.current.search, accountType: session.accountType)
        await list.reload()
    }

    /// A site supervisor never sends a site: the server keeps them to their own.
    static func query(for filters: EmployeeFilters, search: String?, accountType: AccountType) -> EmployeeQuery {
        EmployeeQuery(
            search: search,
            activeStatus: filters.status.activeStatus,
            siteID: accountType == .siteSupervisor ? nil : filters.siteID,
            employeeTypeID: filters.employeeTypeID,
            expiredOnly: filters.expiredOnly
        )
    }

    // MARK: Cards

    public func card(for employee: Employee) -> EmployeeCard {
        let clock = session.companyClock(now: timekeeper.now)
        return EmployeeCard(
            id: employee.id,
            name: employee.name ?? "",
            imagePath: EmployeeText.filled(employee.profileImage),
            employeeNumber: EmployeeText.filled(employee.details?.guardNumber),
            isActive: employee.isActiveStatus,
            lines: Self.lines(of: employee, clock: clock),
            actions: actions(for: employee),
            opensDetails: canViewDetails
        )
    }

    static func lines(of employee: Employee, clock: CompanyClock) -> [EmployeeCardLine] {
        var lines: [EmployeeCardLine] = []
        if let email = EmployeeText.filled(employee.email) {
            lines.append(EmployeeCardLine(kind: .email, text: email))
        } else if let mobile = EmployeeText.filled(employee.mobile) {
            lines.append(EmployeeCardLine(kind: .phone, text: mobile))
        }
        if let notes = EmployeeText.filled(employee.details?.notes) {
            lines.append(EmployeeCardLine(kind: .notes, text: notes))
        }
        if let date = employee.details?.dateOfBirth ?? employee.details?.joinDate {
            lines.append(EmployeeCardLine(kind: .date, text: clock.dayText(date)))
        }
        if let nationality = employee.nationalityName {
            lines.append(EmployeeCardLine(kind: .nationality, text: nationality))
        } else if let type = EmployeeText.filled(employee.employeeType?.title) {
            lines.append(EmployeeCardLine(kind: .employeeType, text: type))
        } else if let site = EmployeeText.filled(employee.site?.name) {
            lines.append(EmployeeCardLine(kind: .site, text: site))
        }
        return lines
    }

    func actions(for employee: Employee) -> [EmployeeAction] {
        let access = session.access
        var actions: [EmployeeAction] = []
        if access.allows(EmployeeRules.assignPeerVerification) {
            actions.append(.peerVerification)
        }
        if access.allows(EmployeeRules.selfieReminder), selfieSettings?.isEnabled(atSite: employee.siteID) == true {
            actions.append(.selfieReminder)
        }
        if access.allows(EmployeeRules.documentNotification), filters.expiredOnly || employee.isDocumentExpired {
            actions.append(.documentNotification)
        }
        if access.allows(EmployeeRules.update) {
            actions.append(.toggleStatus)
            actions.append(.edit)
        }
        if access.allows(EmployeeRules.changePassword) {
            actions.append(.changePassword)
        }
        if access.allows(EmployeeRules.delete) {
            actions.append(.delete)
        }
        return actions.sorted { first, second in
            (EmployeeAction.allCases.firstIndex(of: first) ?? 0) < (EmployeeAction.allCases.firstIndex(of: second) ?? 0)
        }
    }

    // MARK: Questions

    /// The name the dialogs use; the Flutter app falls back to "Guard".
    private func shownName(_ employee: Employee) -> DisplayText {
        EmployeeText.filled(employee.name).map(DisplayText.verbatim) ?? .key(.guard)
    }

    public func question(for action: EmployeeAction, on employee: Employee) -> EmployeeQuestion? {
        switch action {
        case .selfieReminder:
            return EmployeeQuestion(
                title: .key(.sendSelfieReminderTitle),
                message: .format(.sendSelfieReminderDescription, [shownName(employee)]),
                confirmTitle: .okay,
                isDestructive: false
            )
        case .documentNotification:
            return EmployeeQuestion(
                title: .key(.sendExpiredDocumentNotificationTitle),
                message: .format(.sendExpiredDocumentNotificationMessage, [shownName(employee)]),
                confirmTitle: .yesLabel,
                isDestructive: false
            )
        case .toggleStatus:
            let isActive = employee.isActiveStatus
            return EmployeeQuestion(
                title: .key(isActive ? .inactiveEmployee : .activeEmployee),
                message: .format(.activeInactiveEmployeeDesc, [.key(isActive ? .inActiveThisEmployee : .activeThisEmployee)]),
                confirmTitle: isActive ? .inActive : .active,
                isDestructive: isActive
            )
        case .delete:
            return EmployeeQuestion(title: .key(.delete), message: .key(.deleteDesc), confirmTitle: .delete, isDestructive: true)
        case .peerVerification, .edit, .changePassword:
            return nil
        }
    }

    // MARK: Opening

    public func openDetails(_ employee: Employee) {
        guard canViewDetails else { return }
        navigation.push(.employee(employee))
    }

    public func add() {
        guard canAdd else { return }
        navigation.push(.employeeForm(.add))
    }

    /// The actions that open something; the others ask first and then `perform`.
    public func open(_ action: EmployeeAction, for employee: Employee) {
        let access = session.access
        switch action {
        case .peerVerification:
            guard access.allows(EmployeeRules.assignPeerVerification) else { return }
            navigation.push(.peerVerificationAssign(.forEmployee(id: employee.id, name: employee.name)))
        case .edit:
            guard access.allows(EmployeeRules.update) else { return }
            navigation.push(.employeeForm(.edit(employeeID: employee.id)))
        case .changePassword:
            guard access.allows(EmployeeRules.changePassword) else { return }
            passwordGate.begin(AccountPasswordResetArguments(userID: employee.id, name: employee.name ?? ""))
        case .selfieReminder, .documentNotification, .toggleStatus, .delete:
            return
        }
    }

    // MARK: Actions

    /// Runs an action the user confirmed.
    public func perform(_ action: EmployeeAction, on employee: Employee) async {
        guard busyEmployeeID == nil, actions(for: employee).contains(action) else { return }
        busyEmployeeID = employee.id
        defer { busyEmployeeID = nil }
        do {
            switch action {
            case .selfieReminder:
                try await selfieRequests.sendReminder(to: .employee(employee.id))
                messages.showSuccess(.key(.selfieReminderSentTo, [employee.name ?? ""]))
            case .documentNotification:
                try await employees.sendDocumentNotification(employeeID: employee.id)
                messages.showSuccess(.key(.notificationSentSuccessfully))
            case .toggleStatus:
                try await employees.toggleEmployeeStatus(id: employee.id)
                var updated = employee
                updated.isActive = employee.isActiveStatus ? 2 : 1
                list.update(updated)
            case .delete:
                try await employees.deleteEmployee(id: employee.id)
                list.remove(id: employee.id)
                messages.showSuccess(.key(.employeeDeletedSuccessfully))
            case .peerVerification, .edit, .changePassword:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
