import Foundation
import Observation
import MahamCore

/// One row of a picker that searches the server.
public struct PenaltyPickerChoice: Sendable, Hashable, Identifiable {
    public let id: String
    /// What the row shows: a name with its email.
    public let label: String
    /// What the field shows once the row is chosen.
    public let name: String

    public init(id: String, label: String, name: String) {
        self.id = id
        self.label = label
        self.name = name
    }
}

/// The site and person pickers of the penalty screens (Flutter
/// `PenaltySitePickerScreen` and `PenaltyEmployeePickerScreen`): active sites, or active
/// employees or site supervisors of a site, searched on the server half a second after
/// the user stops typing. A failed load shows an empty list, as in the Flutter screens.
@MainActor
@Observable
public final class PenaltyPickerModel {
    public enum Kind: Sendable, Hashable {
        case site
        case person(Workforce, siteID: String?, checksPermission: Bool)
    }

    public let kind: Kind
    public let selectedID: String?
    public private(set) var choices: [PenaltyPickerChoice] = []
    public private(set) var isLoading = false

    @ObservationIgnored private let penalties: any PenaltyRepository
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var generation = 0
    @ObservationIgnored private var hasStarted = false

    public init(kind: Kind, selectedID: String?, penalties: any PenaltyRepository, timekeeper: Timekeeper = .system) {
        self.kind = kind
        self.selectedID = selectedID
        self.penalties = penalties
        self.searchField = ListSearch(sleep: timekeeper.sleep)
    }

    public var title: LKey {
        switch kind {
        case .site: return .sitesManagement
        case .person(let workforce, _, _): return workforce == .siteSupervisors ? .siteSupervisorList : .employeeListTitle
        }
    }

    public var emptyTitle: LKey {
        switch kind {
        case .site: return .noSiteAvailable
        case .person: return .noListFound
        }
    }

    /// The whole list, once.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        await load(search: nil)
    }

    public func search(_ text: String) async {
        guard let query = await searchField.settle(text) else { return }
        await load(search: query.isEmpty ? nil : query)
    }

    private func load(search: String?) async {
        generation += 1
        let mine = generation
        isLoading = true
        let found: [PenaltyPickerChoice]
        do {
            found = try await fetch(search: search)
        } catch {
            found = []
        }
        guard mine == generation else { return }
        choices = found
        isLoading = false
    }

    private func fetch(search: String?) async throws -> [PenaltyPickerChoice] {
        switch kind {
        case .site:
            return try await penalties.activeSites(search: search).map { (site: SiteOption) in
                PenaltyPickerChoice(id: site.id, label: site.shortLabel, name: site.shortLabel)
            }
        case .person(let workforce, let siteID, let checksPermission):
            let people = try await penalties.activePeople(
                workforce: workforce,
                siteID: siteID,
                search: search,
                checksPermission: checksPermission
            )
            return people.map { (person: PenaltyPerson) in
                PenaltyPickerChoice(id: person.id, label: person.label, name: person.name ?? "")
            }
        }
    }
}
