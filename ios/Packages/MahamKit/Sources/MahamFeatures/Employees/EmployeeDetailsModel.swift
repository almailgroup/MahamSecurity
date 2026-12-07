import Foundation
import Observation
import MahamCore

/// A value of the details screen, with the label it is shown under.
public enum EmployeeDetailField: String, Sendable, Hashable, CaseIterable {
    case dateOfBirth
    case nationality
    case gender
    case qualification
    case employeeNumber
    /// A site supervisor's number.
    case supervisorNumber
    case phone
    case email
    case employeeType
    case site
    case joinDate
    case weekOff
    case leavePolicy
    case workLocation
    case civilID
    case civilIDExpiry
    case passportNumber
    case passportExpiry
    case drivingLicence
    case drivingLicenceExpiry
    case height
    case weight
    case fullAddress
    case country
    case state
    case city
    case notes
    case experience

    public var title: LKey {
        switch self {
        case .dateOfBirth: return .dateOfBirth
        case .nationality: return .nationalityLabel
        case .gender: return .gender
        case .qualification: return .qualification
        case .employeeNumber: return .employeeIdLabel
        case .supervisorNumber: return .siteSupervisorId
        case .phone: return .phoneNumber
        case .email: return .email
        case .employeeType: return .employeeType
        case .site: return .site
        case .joinDate: return .joinDate
        case .weekOff: return .weekOff
        case .leavePolicy: return .leavePolicy
        case .workLocation: return .workLocation
        case .civilID: return .civilIdLabel
        case .civilIDExpiry: return .civilIdExpiryDateLabel
        case .passportNumber: return .passportNumber
        case .passportExpiry: return .passportExpiryDate
        case .drivingLicence: return .drivingLicenceNumber
        case .drivingLicenceExpiry: return .drivingLicenceExpiryDate
        case .height: return .height
        case .weight: return .weight
        case .fullAddress: return .fullAddress
        case .country: return .country
        case .state: return .state
        case .city: return .city
        case .notes: return .notes
        case .experience: return .experience
        }
    }
}

/// One value of a section; nil shows a dash.
public struct EmployeeDetailRow: Sendable, Hashable, Identifiable {
    public let field: EmployeeDetailField
    public let value: ComposedText?

    public var id: String { field.rawValue }
}

/// A card of the details screen.
public struct EmployeeDetailSection: Sendable, Hashable, Identifiable {
    public enum Kind: String, Sendable, Hashable {
        case personal
        case professional
        case identification
        case physical
        case permanentAddress
        case presentAddress
        case notes
    }

    public let kind: Kind
    public let rows: [EmployeeDetailRow]

    public var id: String { kind.rawValue }

    public var title: LKey {
        switch kind {
        case .personal: return .personalDetails
        case .professional: return .professionalDetails
        case .identification: return .identificationDocuments
        case .physical: return .physicalDetails
        case .permanentAddress: return .permanentAddress
        case .presentAddress: return .presentAddressLabel
        case .notes: return .notes
        }
    }
}

/// The state of one of the three identity documents. It only says whether the number is
/// filled in: the server keeps no check of the documents (Flutter `docStatusItems`).
public struct EmployeeDocumentTile: Sendable, Hashable, Identifiable {
    public enum Kind: String, Sendable, Hashable {
        case civilID
        case passport
        case drivingLicence
    }

    public enum Status: Sendable, Hashable {
        case verified
        case pending
        case notUploaded

        public var title: LKey {
            switch self {
            case .verified: return .verified
            case .pending: return .pending
            case .notUploaded: return .documentNotUploaded
            }
        }
    }

    public let kind: Kind
    public let status: Status

    public var id: String { kind.rawValue }

    public var title: LKey {
        switch kind {
        case .civilID: return .civilIdLabel
        case .passport: return .passportNumber
        case .drivingLicence: return .drivingLicenceNumber
        }
    }
}

/// The card at the top: picture, name, type, number and status, and how to reach them.
public struct EmployeeHeader: Sendable, Hashable {
    public let name: String
    public let imagePath: String?
    public let typeTitle: String?
    public let employeeNumber: String?
    public let isActive: Bool
    public let email: String?
    public let mobile: String?
    /// Where the employee lives, or their nationality.
    public let location: String?
    /// What the number is called next to it.
    public var numberLabel: LKey = .employeeIdLabel
    /// The account type, shown when there is no `typeTitle`.
    public var typeLabel: LKey?
}

/// One figure of the strip under the header.
public struct EmployeeStat: Sendable, Hashable, Identifiable {
    public let field: EmployeeDetailField
    public let value: ComposedText?

    public var id: String { field.rawValue }
}

/// "Employee Details" (Flutter `GuardDetailsView`): an employee's whole record, read only.
/// It opens on what the list knows and fetches the record behind it.
@MainActor
@Observable
public final class EmployeeDetailsModel {
    public let employeeID: String
    public private(set) var employee: Employee?
    public private(set) var phase: LoadPhase = .idle
    /// The site's name when the record names the site by id only.
    private var looseSiteName: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        employeeID: String,
        initial: Employee?,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        employees: any EmployeeRepository,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.employeeID = employeeID
        self.employee = initial
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.employees = employees
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    public var canView: Bool { session.access.allows(EmployeeRules.view) }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Loading

    public func start() async {
        guard canView, phase == .idle else { return }
        await reload()
    }

    /// The record shown stays on screen while it is fetched again; only a first load that
    /// fails replaces the screen.
    public func reload() async {
        guard canView, !employeeID.isEmpty else { return }
        if employee == nil { phase = .loading }
        do {
            let fetched = try await employees.employee(id: employeeID)
            employee = fetched
            phase = .loaded
            await findSiteName(of: fetched)
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if phase == .loading { phase = .idle }
                return
            }
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if employee == nil {
                phase = .failed(failure.summary)
            } else {
                phase = .loaded
                messages.showError(failure)
            }
        }
    }

    /// Flutter `fetchGuardDetails`: a record with a site id but no site name is completed
    /// from the site list. Nothing is shown when that fails.
    private func findSiteName(of employee: Employee) async {
        guard EmployeeText.filled(employee.site?.name) == nil, let siteID = employee.siteID else { return }
        if let sites = try? await employees.sites() {
            looseSiteName = sites.first { $0.id == siteID }?.name
        }
    }

    /// Whether the screen shows its content: from the list's record at once, or once loaded.
    public var showsContent: Bool { employee != nil }

    // MARK: What is shown

    public var header: EmployeeHeader? {
        guard let employee else { return nil }
        let details = employee.details
        let location = EmployeeText.cityAndCountry(employee.presentAddress)
            ?? EmployeeText.cityAndCountry(employee.permanentAddress)
            ?? employee.nationalityName
        return EmployeeHeader(
            name: EmployeeText.filled(employee.name) ?? "-",
            imagePath: EmployeeText.filled(employee.profileImage),
            typeTitle: EmployeeText.filled(employee.employeeType?.title),
            employeeNumber: EmployeeText.filled(details?.guardNumber),
            isActive: employee.isActiveStatus,
            email: EmployeeText.filled(employee.email),
            mobile: EmployeeText.filled(employee.mobile),
            location: location
        )
    }

    public var siteName: String? {
        EmployeeText.filled(employee?.site?.name) ?? EmployeeText.filled(looseSiteName)
    }

    public var leavePolicyName: String? {
        EmployeeText.filled(employee?.leavePolicy?.policyName)
    }

    public var stats: [EmployeeStat] {
        guard let employee else { return [] }
        return [
            EmployeeStat(field: .experience, value: employee.details?.experience.map { .verbatim(EmployeeText.number($0)) }),
            EmployeeStat(field: .site, value: siteName.map(ComposedText.verbatim)),
            EmployeeStat(field: .weekOff, value: weekOffText(employee)),
            EmployeeStat(field: .leavePolicy, value: leavePolicyName.map(ComposedText.verbatim)),
        ]
    }

    public var sections: [EmployeeDetailSection] {
        guard let employee else { return [] }
        let details = employee.details
        var sections: [EmployeeDetailSection] = [
            EmployeeDetailSection(kind: .personal, rows: [
                row(.dateOfBirth, date(details?.dateOfBirth)),
                row(.nationality, employee.nationalityName),
                EmployeeDetailRow(field: .gender, value: details.flatMap { EmployeeText.genderTitle($0.gender) }.map(ComposedText.key)),
                row(.qualification, details?.qualification),
                row(.employeeNumber, details?.guardNumber),
                row(.phone, employee.mobile),
                row(.email, employee.email),
            ]),
            EmployeeDetailSection(kind: .professional, rows: [
                row(.employeeType, employee.employeeType?.title),
                row(.site, siteName),
                row(.joinDate, date(details?.joinDate)),
                EmployeeDetailRow(field: .weekOff, value: weekOffText(employee)),
                row(.leavePolicy, leavePolicyName),
                row(.workLocation, EmployeeText.cityAndCountry(employee.presentAddress) ?? EmployeeText.cityAndCountry(employee.permanentAddress)),
            ]),
            EmployeeDetailSection(kind: .identification, rows: [
                row(.civilID, details?.civilID),
                row(.civilIDExpiry, date(details?.civilIDExpiryDate)),
                row(.passportNumber, details?.passportNumber),
                row(.passportExpiry, date(details?.passportExpiryDate)),
                row(.drivingLicence, details?.drivingLicence),
                row(.drivingLicenceExpiry, date(details?.drivingLicenceExpiryDate)),
            ]),
        ]
        if EmployeeText.filled(details?.height) != nil || EmployeeText.filled(details?.weight) != nil {
            sections.append(EmployeeDetailSection(kind: .physical, rows: [
                row(.height, details?.height),
                row(.weight, details?.weight),
            ]))
        }
        if let address = employee.permanentAddress {
            sections.append(EmployeeDetailSection(kind: .permanentAddress, rows: addressRows(address)))
        }
        if let address = employee.presentAddress {
            sections.append(EmployeeDetailSection(kind: .presentAddress, rows: addressRows(address)))
        }
        if let notes = EmployeeText.filled(details?.notes) {
            sections.append(EmployeeDetailSection(kind: .notes, rows: [row(.notes, notes)]))
        }
        return sections
    }

    public var documentTiles: [EmployeeDocumentTile] {
        let details = employee?.details
        return [
            EmployeeDocumentTile(kind: .civilID, status: EmployeeText.filled(details?.civilID) == nil ? .pending : .verified),
            EmployeeDocumentTile(kind: .passport, status: EmployeeText.filled(details?.passportNumber) == nil ? .notUploaded : .verified),
            EmployeeDocumentTile(kind: .drivingLicence, status: EmployeeText.filled(details?.drivingLicence) == nil ? .pending : .verified),
        ]
    }

    /// The files attached to the employee, to open.
    public var attachments: [TaskAttachment] {
        guard let documents = employee?.documents else { return [] }
        return documents.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration)
        }
    }

    private func row(_ field: EmployeeDetailField, _ value: String?) -> EmployeeDetailRow {
        EmployeeDetailRow(field: field, value: EmployeeText.filled(value).map(ComposedText.verbatim))
    }

    private func addressRows(_ address: Address) -> [EmployeeDetailRow] {
        [row(.fullAddress, address.fullAddress), row(.country, address.country), row(.state, address.state), row(.city, address.city)]
    }

    private func date(_ value: Date?) -> String? {
        value.map { clock.text($0, pattern: "dd MMM yyyy") }
    }

    private func weekOffText(_ employee: Employee) -> ComposedText? {
        let keys = EmployeeText.weekOffKeys(employee.details?.weekOffDays ?? [])
        guard !keys.isEmpty else { return nil }
        var parts: [DisplayText] = []
        for (index, key) in keys.enumerated() {
            if index > 0 { parts.append(.verbatim(", ")) }
            parts.append(.key(key))
        }
        return .joined(parts)
    }

    // MARK: Actions

    /// Copies the employee number, as a tap on it does.
    public func copyEmployeeNumber(with clipboard: any TextClipboard) {
        guard let number = header?.employeeNumber else { return }
        clipboard.copy(number)
        messages.showSuccess(.key(.copiedToClipboard))
    }

    public func openPayrollHistory() {
        navigation.push(.employeePayrollHistory(employeeID: employeeID))
    }

    /// The balances of each leave type, for "View Leave Balance".
    public func makeLeaveBalances(leaves: any LeaveRepository) -> EmployeeLeaveBalancesModel {
        EmployeeLeaveBalancesModel(employeeID: employeeID, policyName: leavePolicyName, leaves: leaves)
    }
}

/// One leave type of an employee's balances, as the balance dialog shows it.
public struct EmployeeLeaveBalanceRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let code: String?
    /// "Paid" or "Unpaid"; nil when the type does not say.
    public let paidTitle: LKey?
    public let isPaid: Bool
    public let allocated: String
    public let taken: String
    public let remaining: String
    public let carryForward: String
    public let eligibleAfter: String
    public let documentsRequired: Bool
    public let advanceNoticeRequired: Bool
    public let noticeRules: [DisplayText]
}

/// "Leave Balances - Policy" (Flutter `showGuardLeaveBalanceDialog`).
@MainActor
@Observable
public final class EmployeeLeaveBalancesModel {
    public let employeeID: String
    public let policyName: String?
    public private(set) var phase: LoadPhase = .idle
    public private(set) var rows: [EmployeeLeaveBalanceRow] = []

    @ObservationIgnored private let leaves: any LeaveRepository

    public init(employeeID: String, policyName: String?, leaves: any LeaveRepository) {
        self.employeeID = employeeID
        self.policyName = policyName
        self.leaves = leaves
    }

    /// "Leave Balances", with " - Policy" when the policy is known.
    public var title: ComposedText {
        guard let policyName = EmployeeText.filled(policyName) else { return .key(.leaveBalances) }
        return .joined([.key(.leaveBalances), .verbatim(" - " + policyName)])
    }

    public func start() async {
        guard phase == .idle else { return }
        await reload()
    }

    public func reload() async {
        phase = .loading
        do {
            let answer = try await leaves.balances(personID: employeeID)
            rows = answer.balances.enumerated().map { index, balance in Self.row(balance, index: index) }
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    static func row(_ balance: LeaveBalance, index: Int) -> EmployeeLeaveBalanceRow {
        let allocated = balance.allocatedDays ?? 0
        let taken = balance.takenDays ?? 0
        let remaining = balance.remainingDays ?? max(0, allocated - taken)
        let paidTitle: LKey?
        switch balance.paidType {
        case 1: paidTitle = .leavePaidShort
        case 0, 2: paidTitle = .leaveUnpaidShort
        default: paidTitle = nil
        }
        return EmployeeLeaveBalanceRow(
            id: balance.leaveTypeID ?? balance.leaveCode ?? "balance-\(index)",
            name: balance.leaveName ?? "",
            code: EmployeeText.filled(balance.leaveCode),
            paidTitle: paidTitle,
            isPaid: balance.paidType == 1,
            allocated: EmployeeText.number(allocated),
            taken: EmployeeText.number(taken),
            remaining: EmployeeText.number(remaining),
            carryForward: String(balance.carryForwardDays ?? 0),
            eligibleAfter: String(balance.eligibleAfterDays ?? 0),
            documentsRequired: balance.medicalDocumentRequired,
            advanceNoticeRequired: balance.advanceNoticeRequired,
            noticeRules: balance.advanceNoticeDays.map { rule in
                .key(.advanceNoticeRuleHint, [LeaveText.days(rule.leaveDays), String(rule.applyBeforeDays)])
            }
        )
    }
}
