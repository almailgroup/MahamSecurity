import Foundation
import Observation
import MahamCore

/// One policy in a list.
public struct PolicyEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var policy: Policy

    public init(id: String, policy: Policy) {
        self.id = id
        self.policy = policy
    }
}

/// "My Policy": the active policies written for the signed-in user, to read. Every account
/// type that signs in has it under Settings; a "policy posted" notification opens it for
/// guards and site supervisors.
@MainActor
@Observable
public final class MyPolicyModel {
    public let list: PagedList<PolicyEntry>

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<PolicyListQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        session: SessionStore,
        policies: any PolicyRepository,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.configuration = configuration
        self.timekeeper = timekeeper
        let criteria = SharedValue(PolicyListQuery(scope: .assigned))
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            PolicySearch.normalize(text, lowercased: false)
        }
        self.list = PagedList<PolicyEntry> { page, limit in
            let answer = try await policies.policies(criteria.current, page: page, limit: limit)
            let entries = answer.policies.enumerated().map { index, policy in
                PolicyEntry(id: policy.id ?? "page-\(page)-\(index)", policy: policy)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// Call with every change of the search text; the list loads again once typing stops.
    public func search(_ text: String) async {
        guard let query = await searchField.settle(text) else { return }
        criteria.current.search = query
        await list.reload()
    }

    public func card(for entry: PolicyEntry, language: AppLanguage) -> PolicyCard {
        PolicyCard(policy: entry.policy, language: language, clock: clock)
    }

    public func details(for entry: PolicyEntry, language: AppLanguage) -> PolicyDetails {
        PolicyDetails(policy: entry.policy, appLanguage: language, clock: clock, configuration: configuration)
    }
}
