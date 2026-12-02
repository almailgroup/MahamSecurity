import Foundation
import Observation
import MahamCore

/// Assigning a check (Flutter `AssignPeerVerificationScreen` and its cubit): the site, an
/// employee checked in there, the colleagues who confirm, and the deadline in minutes. When
/// assigning again, or for an employee chosen beforehand, the employee is fixed.
@MainActor
@Observable
public final class PeerVerificationAssignModel {
    public let arguments: PeerVerificationAssignArguments

    public private(set) var sites: [PeerPerson] = []
    public private(set) var employees: [PeerPerson] = []
    public private(set) var colleagues: [PeerPerson] = []
    public private(set) var siteID: String?
    public private(set) var employeeID: String?
    /// In the order they were ticked.
    public private(set) var selectedColleagues: [String] = []
    /// The server's reason when the colleagues could not be looked up.
    public private(set) var colleagueMessage: String?
    public private(set) var isLoadingSites = false
    public private(set) var isLoadingEmployees = false
    public private(set) var isLoadingColleagues = false
    public private(set) var isSubmitting = false
    private var storedDeadline = String(PeerVerificationRules.defaultDeadline)

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let peers: any PeerVerificationRepository
    @ObservationIgnored private let changes: PeerVerificationChangeLog
    @ObservationIgnored private var hasLoaded = false

    public init(
        arguments: PeerVerificationAssignArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        peers: any PeerVerificationRepository,
        changes: PeerVerificationChangeLog
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.peers = peers
        self.changes = changes
        employeeID = Self.fixedEmployee(arguments)?.id
    }

    // MARK: What the form is for

    public var isReassign: Bool {
        if case .again = arguments { return true }
        return false
    }

    /// Assigning again needs `peer_verification_update`; a new check `peer_verification_add`.
    public var canSubmit: Bool {
        session.access.allows(isReassign ? PeerVerificationRules.reassign : PeerVerificationRules.assign)
    }

    /// The employee is shown as fixed text instead of the site and employee choices.
    public var isEmployeeFixed: Bool { Self.fixedEmployee(arguments) != nil }

    public var fixedEmployeeName: String? {
        PeerVerificationText.filled(Self.fixedEmployee(arguments)?.name)
    }

    public var title: LKey { isReassign ? .assignPeerVerificationAgain : .assignPeerVerification }

    public var submitTitle: LKey { isReassign ? .assignPeerVerificationAgain : .assign }

    private static func fixedEmployee(_ arguments: PeerVerificationAssignArguments) -> (id: String, name: String?)? {
        switch arguments {
        case .new:
            return nil
        case .again(let record):
            return (record.employee?.id ?? "", record.employee?.name)
        case .forEmployee(let id, let name):
            return (id, name)
        }
    }

    // MARK: The deadline

    /// Digits only, as the Flutter field allows.
    public var deadline: String {
        get { storedDeadline }
        set {
            let digits = String(newValue.unicodeScalars.filter { ("0"..."9").contains($0) }.map(Character.init))
            guard digits != storedDeadline else { return }
            storedDeadline = digits
        }
    }

    // MARK: Loading

    /// Loads the sites, choosing the only one by itself; with a fixed employee, loads the
    /// colleagues straight away.
    public func load() async {
        guard !hasLoaded else { return }
        hasLoaded = true
        if isEmployeeFixed {
            if let employeeID, !employeeID.isEmpty {
                await loadColleagues(employeeID: employeeID)
            }
            return
        }
        isLoadingSites = true
        do {
            sites = try await peers.assignableSites()
        } catch {
            sites = []
            TaskErrors.report(error, to: messages)
        }
        isLoadingSites = false
        if sites.count == 1, let only = sites.first {
            await selectSite(only.id)
        }
    }

    /// A new site starts the employee and the colleagues again.
    public func selectSite(_ id: String) async {
        guard !id.isEmpty, id != siteID, !isEmployeeFixed else { return }
        siteID = id
        employeeID = nil
        employees = []
        colleagues = []
        selectedColleagues = []
        colleagueMessage = nil
        isLoadingEmployees = true
        do {
            let found = try await peers.checkedInEmployees(siteID: id)
            guard siteID == id else { return }
            employees = found
        } catch {
            guard siteID == id else { return }
            employees = []
            TaskErrors.report(error, to: messages)
        }
        isLoadingEmployees = false
    }

    public func selectEmployee(_ id: String) async {
        guard siteID != nil, !id.isEmpty, id != employeeID, !isEmployeeFixed else { return }
        employeeID = id
        selectedColleagues = []
        await loadColleagues(employeeID: id)
    }

    private func loadColleagues(employeeID: String) async {
        colleagues = []
        colleagueMessage = nil
        isLoadingColleagues = true
        defer { isLoadingColleagues = false }
        let checkID: String?
        if case .again(let record) = arguments {
            checkID = record.id
        } else {
            checkID = nil
        }
        do {
            let lookup = try await peers.colleagues(
                employeeID: employeeID,
                peerVerificationID: checkID,
                siteID: isEmployeeFixed ? nil : siteID
            )
            guard self.employeeID == employeeID else { return }
            colleagues = lookup.colleagues
            if let site = lookup.siteID, !site.isEmpty {
                siteID = site
            }
        } catch {
            guard self.employeeID == employeeID else { return }
            colleagueMessage = Self.reason(error)
        }
    }

    /// The server's own words for a refused lookup, shown in place of the colleagues.
    static func reason(_ error: any Error) -> String? {
        guard case .http(let failure)? = error as? APIError else { return nil }
        if let message = failure.message?.trimmingCharacters(in: .whitespacesAndNewlines), !message.isEmpty {
            return message
        }
        return failure.fieldErrors.sorted { $0.key < $1.key }
            .map { $0.value.trimmingCharacters(in: .whitespacesAndNewlines) }
            .first { !$0.isEmpty }
    }

    /// No employee is checked in at the chosen site.
    public var showsNoEmployees: Bool {
        siteID != nil && !isEmployeeFixed && !isLoadingEmployees && employees.isEmpty
    }

    /// What is said instead of the colleagues once an employee is chosen and none came.
    public var noColleaguesText: DisplayText? {
        guard !isLoadingColleagues, employeeID?.isEmpty == false, colleagues.isEmpty else { return nil }
        if let colleagueMessage { return .verbatim(colleagueMessage) }
        return .key(.peerVerificationNoColleagues)
    }

    // MARK: Colleagues

    public func isSelected(_ colleague: PeerPerson) -> Bool {
        selectedColleagues.contains(colleague.id)
    }

    /// Ticks or unticks a colleague; at most twenty are ticked.
    public func toggle(_ colleague: PeerPerson) {
        guard !colleague.id.isEmpty else { return }
        if let index = selectedColleagues.firstIndex(of: colleague.id) {
            selectedColleagues.remove(at: index)
        } else if selectedColleagues.count < PeerVerificationRules.maximumColleagues {
            selectedColleagues.append(colleague.id)
        }
    }

    // MARK: Submit

    /// Checks the form in the Flutter order and sends it. Each problem is said in a banner.
    public func submit() async {
        guard canSubmit, !isSubmitting else { return }
        guard let minutes = Int(storedDeadline), PeerVerificationRules.deadlineRange.contains(minutes) else {
            messages.show(.key(.peerVerificationDeadlineRange), kind: .error)
            return
        }
        if !isReassign, (siteID ?? "").isEmpty || (employeeID ?? "").isEmpty {
            messages.show(.key(.peerVerificationSelectEmployee), kind: .error)
            return
        }
        guard !selectedColleagues.isEmpty else {
            messages.show(.key(.peerVerificationColleaguesRequired), kind: .error)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            if case .again(let record) = arguments {
                try await peers.reassign(id: record.id, colleagueIDs: selectedColleagues, deadlineMinutes: minutes)
            } else {
                try await peers.assign(
                    siteID: siteID ?? "",
                    employeeID: employeeID ?? "",
                    colleagueIDs: selectedColleagues,
                    deadlineMinutes: minutes
                )
            }
            changes.recordChange()
            messages.showSuccess(.key(isReassign ? .peerVerificationReassignedSuccessfully : .peerVerificationAssignedSuccessfully))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
