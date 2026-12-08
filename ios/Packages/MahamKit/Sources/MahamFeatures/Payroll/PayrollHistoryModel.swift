import Foundation
import Observation
import MahamCore

/// One wage revision as the history timeline shows it (Flutter `SalaryRevisionCard`).
public struct PayrollRevisionCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let isCurrent: Bool
    /// The month the wages took effect, in the company's zone; nil when the record has none.
    public let effectiveDate: Date?
    /// The amounts after "KWD": BASIC WAGE + GROSS WAGE = NET WAGE.
    public let basicWage: String
    public let grossWage: String
    public let netWage: String
}

/// "Payroll History" (Flutter `PayrollGuardDetailsScreen`): who the person is and every
/// revision of their wages, newest first, the one in force marked "Current Salary".
/// Reached from the payroll list and from an employee's details.
@MainActor
@Observable
public final class PayrollHistoryModel {
    public let personID: String
    public private(set) var phase: LoadPhase = .idle
    public private(set) var history = PayrollHistory()

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(personID: String, session: SessionStore, payroll: any PayrollRepository, timekeeper: Timekeeper = .system) {
        self.personID = personID
        self.session = session
        self.payroll = payroll
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Loading

    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        await load()
    }

    public func load() async {
        if history.revisions.isEmpty && history.person == nil { phase = .loading }
        do {
            history = try await payroll.history(personID: personID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if phase == .loading { phase = .idle }
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: What it shows

    public var name: String { PayrollText.orDash(history.person?.name) }

    public var email: String { PayrollText.orDash(history.person?.email) }

    public var mobile: String { PayrollText.orDash(history.person?.mobile) }

    public var isEmpty: Bool { phase == .loaded && history.revisions.isEmpty }

    /// A record that does not say whether it is current is taken to be current when it is
    /// the newest.
    public var cards: [PayrollRevisionCard] {
        history.revisions.enumerated().map { index, revision in
            PayrollRevisionCard(
                id: revision.id,
                isCurrent: revision.isCurrent ?? (index == 0),
                effectiveDate: revision.effectiveDate,
                basicWage: PayrollAmountText.amount(revision.basicWage),
                grossWage: PayrollAmountText.amount(revision.grossWage),
                netWage: PayrollAmountText.amount(revision.netWage)
            )
        }
    }

    /// `MMM yyyy` in the company's zone.
    public func effectiveText(of card: PayrollRevisionCard, languageCode: String) -> String? {
        card.effectiveDate.map { clock.text($0, pattern: "MMM yyyy", languageCode: languageCode) }
    }
}
