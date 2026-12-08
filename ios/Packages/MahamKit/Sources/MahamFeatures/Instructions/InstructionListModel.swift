import Foundation
import Observation
import MahamCore

/// What a row of the instruction list offers.
public enum InstructionAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case edit
    case delete

    public var id: String { rawValue }
}

/// What one instruction's card shows (Flutter `InstructionItemView`).
public struct InstructionCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    /// Nil when the instruction has no text.
    public let text: RichTextDocument?
    public let siteName: String?
    public let siteMobile: String?
    public let siteEmail: String?
    public let siteAddress: String?
    public let actions: [InstructionAction]
}

/// What the filter sheet edits: the site, with the sites to choose from.
public struct InstructionFilterDraft: Sendable, Hashable {
    public var siteID: String?
    public let sites: [EmployeeSiteOption]
    public let canClear: Bool

    public var siteTitle: String? {
        siteID.flatMap { id in sites.first { $0.id == id }?.label }
    }
}

/// "Instruction" (Flutter `CompanyInstructionView`): the standing instructions of the
/// company's sites, searched and filtered by site. The bottom bar's "Instruction"
/// destination of the company's accounts; a site supervisor reads their sites' from the
/// profile menu.
@MainActor
@Observable
public final class InstructionListModel {
    public let list: PagedList<Instruction>
    public private(set) var siteID: String?
    /// The instruction an action is under way for.
    public private(set) var busyInstructionID: String?
    public private(set) var isPreparingFilter = false

    @ObservationIgnored private var sites: [EmployeeSiteOption] = []
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let instructions: any InstructionRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let changes: InstructionChangeLog
    @ObservationIgnored private let criteria: SharedValue<InstructionQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// - Parameter employees: where the site filter's sites come from.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        instructions: any InstructionRepository,
        employees: any EmployeeRepository,
        changes: InstructionChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.instructions = instructions
        self.employees = employees
        self.changes = changes
        self.seenRevision = changes.revision
        let criteria = SharedValue(InstructionQuery())
        // The site chosen last in this session.
        let rememberedSite = session.filterMemory.recall(String.self, in: InstructionListModel.self)
        criteria.current.siteID = rememberedSite
        self.siteID = rememberedSite
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Instruction> { page, limit in
            let answer = try await instructions.instructions(criteria.current, page: page, limit: limit)
            return Page(items: answer.instructions, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(InstructionRules.list) }

    public var canAdd: Bool { session.access.allows(InstructionRules.add) }

    /// Only the company's own accounts choose a site; a site supervisor's list is always
    /// their sites'.
    public var showsFilter: Bool { session.accountType.showsSiteFilterInLists }

    public var isFilterApplied: Bool { siteID != nil }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after an
    /// instruction was saved above it.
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

    // MARK: Filter

    /// The sites are read once, when the sheet is first opened.
    public func makeFilterDraft() async -> InstructionFilterDraft {
        if showsFilter, sites.isEmpty {
            isPreparingFilter = true
            sites = (try? await employees.sites()) ?? []
            isPreparingFilter = false
        }
        return InstructionFilterDraft(siteID: siteID, sites: sites, canClear: isFilterApplied)
    }

    public func apply(_ draft: InstructionFilterDraft) async {
        await applySite(draft.siteID)
    }

    public func clearFilters() async {
        await applySite(nil)
    }

    private func applySite(_ id: String?) async {
        guard canView, showsFilter else { return }
        siteID = id
        session.filterMemory.remember(id ?? "", in: InstructionListModel.self, unfiltered: "")
        criteria.current.siteID = id
        await list.reload()
    }

    // MARK: Cards

    public func card(for instruction: Instruction) -> InstructionCard {
        let site = instruction.site
        let text = RichTextDocument(html: instruction.details ?? "")
        return InstructionCard(
            id: instruction.id,
            title: EmployeeText.filled(instruction.title) ?? "",
            text: text.hasText ? text : nil,
            siteName: EmployeeText.filled(site?.name),
            siteMobile: EmployeeText.filled(site?.mobile),
            siteEmail: EmployeeText.filled(site?.email),
            siteAddress: EmployeeText.filled(site?.address?.fullAddress),
            actions: actions(for: instruction)
        )
    }

    /// The instruction of an inactive site cannot be changed until the site is active
    /// again.
    func actions(for instruction: Instruction) -> [InstructionAction] {
        let access = session.access
        var actions: [InstructionAction] = []
        if access.allows(InstructionRules.update), instruction.site?.isActiveSite ?? false {
            actions.append(.edit)
        }
        if access.allows(InstructionRules.delete) {
            actions.append(.delete)
        }
        return actions
    }

    public func deleteQuestion() -> EmployeeQuestion {
        EmployeeQuestion(title: .key(.delete), message: .key(.deleteDesc), confirmTitle: .delete, isDestructive: true)
    }

    // MARK: Opening

    public func add() {
        guard canAdd else { return }
        navigation.push(.instructionForm(.add))
    }

    public func edit(_ instruction: Instruction) {
        guard actions(for: instruction).contains(.edit) else { return }
        navigation.push(.instructionForm(.edit(instruction)))
    }

    // MARK: Deleting

    /// Deletes an instruction the user confirmed.
    public func delete(_ instruction: Instruction) async {
        guard busyInstructionID == nil, actions(for: instruction).contains(.delete) else { return }
        busyInstructionID = instruction.id
        defer { busyInstructionID = nil }
        do {
            try await instructions.deleteInstruction(id: instruction.id)
            list.remove(id: instruction.id)
            messages.showSuccess(.key(.instructionDeletedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
