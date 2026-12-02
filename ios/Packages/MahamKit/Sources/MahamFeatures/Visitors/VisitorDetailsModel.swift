import Foundation
import Observation
import MahamCore

/// One visitor in full (Flutter `VisitorDetailView`): the record from the list or the scan,
/// completed behind it with the populated record, the duty information, the documents and
/// vehicles, the pass's QR code and every scan of the pass. A guard can change the visitor.
@MainActor
@Observable
public final class VisitorDetailsModel {
    public private(set) var visitor: Visitor
    public private(set) var scans: [VisitorScan] = []
    /// The scan history's state. A failure reads as "no scans", as in the Flutter screen.
    public private(set) var isLoadingScans = false

    @ObservationIgnored private let listed: Visitor
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let visitors: any VisitorRepository
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasStarted = false

    public init(
        visitor: Visitor,
        session: SessionStore,
        navigation: NavigationState,
        visitors: any VisitorRepository,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.visitor = visitor
        self.listed = visitor
        self.session = session
        self.navigation = navigation
        self.visitors = visitors
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var details: VisitorDetails {
        VisitorDetails(visitor: visitor, clock: clock, configuration: configuration)
    }

    /// Only a guard changes a visitor.
    public var canEdit: Bool { session.accountType == .guard }

    /// The scans, numbered from the newest.
    public var scanRows: [VisitorScanRow] {
        let clock = clock
        return scans.enumerated().map { index, scan in
            let time = scan.scannedAt.map { date in
                clock.text(date, pattern: "dd MMM yyyy") + "  " + clock.text(date, pattern: "hh:mm a")
            }
            return VisitorScanRow(
                id: scan.id,
                number: index + 1,
                location: VisitorText.filled(scan.location),
                time: time ?? "-",
                scannedBy: VisitorText.filled(scan.scannedBy)
            )
        }
    }

    /// Fetches the populated record and the scans once. Either may fail quietly: the
    /// screen keeps what it has.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        isLoadingScans = true
        defer { isLoadingScans = false }
        guard let history = try? await visitors.scanHistory(visitorID: listed.id) else { return }
        scans = history.scans
        if let populated = history.visitor {
            visitor = populated.filling(documentsFrom: listed)
        }
    }

    public func edit() {
        guard canEdit else { return }
        navigation.push(.visitorForm(.edit(visitor, fromDetails: true)))
    }
}
