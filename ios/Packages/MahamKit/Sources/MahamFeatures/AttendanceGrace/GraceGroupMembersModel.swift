import Foundation
import Observation
import MahamCore

/// One person on the member list.
public struct GraceMemberRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    /// "Already in Night Team" for someone in another group, else their badge and email.
    public let subtitle: DisplayText?
    public let isSelected: Bool
    /// In another group: shown, but cannot be ticked.
    public let isBlocked: Bool
}

/// "Manage Members" of a group (Flutter `_GroupMembersSheet`): the group's members and the
/// workforce's people, page by page, to tick. A person can be in one group only, so those
/// in another group are listed last and cannot be ticked. Saving replaces the members.
@MainActor
@Observable
public final class GraceGroupMembersModel {
    public let group: GraceGroup
    public let workforce: GraceWorkforce
    /// The members and the assignments: loading, then loaded. A failure closes the form.
    public private(set) var phase: LoadPhase = .idle
    /// The details could not be read; the form closes.
    public private(set) var shouldClose = false
    public private(set) var selectedIDs: Set<String> = []
    public private(set) var hasMore = true
    public private(set) var isLoadingMore = false
    public private(set) var isSaving = false
    /// The search field as typed.
    public var searchText = ""

    /// The members as the group's details list them, so that they show before their page.
    private var pinned: [GraceOption] = []
    private var loaded: [GraceOption] = []
    private var assignments: [String: GraceGroupAssignment] = [:]
    /// The search the people were last loaded with; the list is also filtered by it.
    private var appliedSearch = ""
    private var page = 0

    @ObservationIgnored private let owner: AttendanceGraceSettingsModel
    @ObservationIgnored private let search: ListSearch
    @ObservationIgnored private var generation = 0

    init(group: GraceGroup, owner: AttendanceGraceSettingsModel) {
        self.group = group
        self.owner = owner
        self.workforce = owner.workforce
        self.search = ListSearch(sleep: owner.timekeeper.sleep)
    }

    // MARK: Texts

    public var title: DisplayText { .key(.graceManageMembers, [group.name]) }

    public var selectedCountText: DisplayText { .key(.graceSelectedCount, [String(selectedIDs.count)]) }

    public var note: LKey { workforce == .siteSupervisors ? .graceOneGroupNoteSiteSupervisor : .graceOneGroupNote }

    public var searchPrompt: LKey { workforce == .siteSupervisors ? .graceSearchMembersSiteSupervisor : .graceSearchMembers }

    // MARK: Loading

    /// Reads the group's members and who is in which group, then the first page of people.
    public func start() async {
        guard phase == .idle else { return }
        phase = .loading
        guard let answer = await owner.loadMembers(of: group) else {
            phase = .idle
            shouldClose = true
            return
        }
        let members = answer.detail.members
        selectedIDs = Set(members.map(\.id).filter { !$0.isEmpty })
        pinned = members
            .filter { AttendanceGraceRules.filled($0.name) != nil }
            .map { (member: GraceGroupMember) in
                GraceOption(
                    id: member.id,
                    name: member.name,
                    subtitle: AttendanceGraceRules.personSubtitle(number: member.number, email: member.email)
                )
            }
        var byPerson: [String: GraceGroupAssignment] = [:]
        for assignment in answer.assignments {
            byPerson[assignment.personID] = assignment
        }
        assignments = byPerson
        phase = .loaded
        await loadPeople(reset: true)
    }

    /// Call with every change of the search text; the people load again once typing stops.
    public func applySearch() async {
        guard phase == .loaded, let query = await search.settle(searchText) else { return }
        appliedSearch = query
        await loadPeople(reset: true)
    }

    /// "Load more".
    public func loadMore() async {
        await loadPeople(reset: false)
    }

    public var canLoadMore: Bool { phase == .loaded && hasMore && !isLoadingMore }

    private func loadPeople(reset: Bool) async {
        if !reset && (isLoadingMore || !hasMore) { return }
        generation += 1
        let mine = generation
        isLoadingMore = true
        let next = reset ? PagedList<GraceOption>.firstPageNumber : page + 1
        do {
            let answer = try await owner.options(for: .person, page: next, search: appliedSearch)
            guard mine == generation else { return }
            page = next
            hasMore = answer.hasMore
            if reset {
                loaded = answer.items
            } else {
                var seen = Set(loaded.map(\.id))
                loaded.append(contentsOf: answer.items.filter { seen.insert($0.id).inserted })
            }
        } catch {
            guard mine == generation else { return }
            TaskErrors.report(error, to: owner.messages)
        }
        isLoadingMore = false
    }

    // MARK: Rows

    /// The members and the loaded people that match the search, those in another group
    /// last, each part by name.
    public var rows: [GraceMemberRow] {
        let needle = appliedSearch.lowercased()
        var merged: [String: GraceOption] = [:]
        var order: [String] = []
        for option in pinned + loaded {
            let haystack = (option.name + " " + (option.subtitle ?? "")).lowercased()
            guard needle.isEmpty || haystack.contains(needle) else { continue }
            if merged[option.id] == nil { order.append(option.id) }
            merged[option.id] = option
        }
        let options = order.compactMap { merged[$0] }.sorted { (first: GraceOption, second: GraceOption) -> Bool in
            let firstBlocked = isBlocked(first.id)
            let secondBlocked = isBlocked(second.id)
            if firstBlocked != secondBlocked { return !firstBlocked }
            return first.name.lowercased() < second.name.lowercased()
        }
        return options.map { (option: GraceOption) in
            let blocked = isBlocked(option.id)
            let subtitle: DisplayText?
            if blocked {
                subtitle = .key(.graceAssignedTo, [assignments[option.id]?.groupName ?? ""])
            } else {
                subtitle = option.subtitle.map { DisplayText.verbatim($0) }
            }
            return GraceMemberRow(
                id: option.id,
                name: option.name,
                subtitle: subtitle,
                isSelected: selectedIDs.contains(option.id),
                isBlocked: blocked
            )
        }
    }

    /// In a group other than this one.
    func isBlocked(_ personID: String) -> Bool {
        guard let assignment = assignments[personID] else { return false }
        return !assignment.groupID.isEmpty && assignment.groupID != group.id
    }

    public func toggle(_ personID: String) {
        guard !isBlocked(personID), !isSaving else { return }
        if selectedIDs.contains(personID) {
            selectedIDs.remove(personID)
        } else {
            selectedIDs.insert(personID)
        }
    }

    // MARK: Saving

    public var canSave: Bool { owner.canUpdate && phase == .loaded && !isSaving }

    /// True when the form may close.
    public func save() async -> Bool {
        guard canSave else { return false }
        isSaving = true
        defer { isSaving = false }
        return await owner.saveMembers(of: group, personIDs: selectedIDs.sorted())
    }
}
