import Foundation
import Observation
import MahamCore

/// The dashboard summary of the signed-in user, shared by every screen that shows a badge
/// of waiting items: the profile menu, the settings menu and, later, the dashboard.
///
/// A screen calls `refresh()` when it appears and draws from `summary`. The numbers are
/// decoration: a refresh that fails keeps the last ones and tells the user nothing, as in
/// the Flutter app.
@MainActor
@Observable
public final class PendingCounts {
    /// Nil until the first answer of this session.
    public private(set) var summary: DashboardSummary?

    @ObservationIgnored private let dashboard: any DashboardRepository
    @ObservationIgnored private weak var session: SessionStore?
    /// Counts sessions, so that an answer for an earlier one is dropped.
    @ObservationIgnored private var generation = 0

    public init(session: SessionStore, dashboard: any DashboardRepository) {
        self.session = session
        self.dashboard = dashboard
        session.onStateChange { [weak self] (_: SessionState) in
            self?.reset()
        }
    }

    public func refresh() async {
        guard let session, session.state == .signedIn else { return }
        guard session.accountType != .guard else {
            // A guard manages no requests, and the server refuses the call.
            summary = DashboardSummary()
            return
        }
        let startedIn = generation
        guard let answer = try? await dashboard.summary(), generation == startedIn else { return }
        summary = answer
    }

    private func reset() {
        generation += 1
        summary = nil
    }
}
