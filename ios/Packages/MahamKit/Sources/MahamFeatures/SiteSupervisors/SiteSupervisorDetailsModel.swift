import Foundation
import Observation
import MahamCore

/// One of a supervisor's sites, with whether it is switched on.
public struct SiteSupervisorSiteRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let isActive: Bool

    public var statusTitle: LKey { isActive ? .active : .inactive }
}

/// "Site Supervisor Details" (Flutter `SiteSupervisorDetailsScreen`): a supervisor's whole
/// record, read only, laid out as an employee's.
@MainActor
@Observable
public final class SiteSupervisorDetailsModel {
    public let supervisorID: String
    public private(set) var record: SiteSupervisorRecord?
    public private(set) var phase: LoadPhase = .idle

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        supervisorID: String,
        session: SessionStore,
        messages: MessageCenter,
        supervisors: any SiteSupervisorRepository,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.supervisorID = supervisorID
        self.session = session
        self.messages = messages
        self.supervisors = supervisors
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    public var canView: Bool { SiteSupervisorRules.canView(session.access) }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Loading

    public func start() async {
        guard canView, phase == .idle else { return }
        await reload()
    }

    /// The record shown stays on screen while it is fetched again; only a first load that
    /// fails replaces the screen.
    public func reload() async {
        guard canView, !supervisorID.isEmpty else { return }
        if record == nil { phase = .loading }
        do {
            record = try await supervisors.supervisor(id: supervisorID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if phase == .loading { phase = .idle }
                return
            }
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if record == nil {
                phase = .failed(failure.summary)
            } else {
                phase = .loaded
                messages.showError(failure)
            }
        }
    }

    public var showsContent: Bool { record != nil }

    // MARK: What is shown

    public var header: EmployeeHeader? {
        guard let record else { return nil }
        return EmployeeHeader(
            name: EmployeeText.filled(record.name) ?? "-",
            imagePath: EmployeeText.filled(record.profileImage),
            typeTitle: nil,
            employeeNumber: EmployeeText.filled(record.profile?.supervisorNumber),
            isActive: record.isActiveStatus,
            email: EmployeeText.filled(record.email),
            mobile: EmployeeText.filled(record.mobile),
            location: workLocation ?? EmployeeText.filled(record.nationalityDisplay),
            numberLabel: .siteSupervisorId,
            typeLabel: .siteSupervisor
        )
    }

    /// "City, Country" of the present address, else of the permanent one.
    private var workLocation: String? {
        EmployeeText.cityAndCountry(record?.presentAddress) ?? EmployeeText.cityAndCountry(record?.permanentAddress)
    }

    /// The names of the supervisor's sites, joined.
    public var siteNames: String? {
        let names = (record?.sites ?? []).compactMap { EmployeeText.filled($0.name) }
        return names.isEmpty ? nil : names.joined(separator: ", ")
    }

    public var leavePolicyName: String? {
        EmployeeText.filled(record?.leavePolicy?.policyName)
    }

    public var stats: [EmployeeStat] {
        guard let record else { return [] }
        return [
            EmployeeStat(field: .experience, value: record.profile?.experience.map { .verbatim(EmployeeText.number($0)) }),
            EmployeeStat(field: .site, value: siteNames.map(ComposedText.verbatim)),
            EmployeeStat(field: .weekOff, value: weekOffText(record)),
            EmployeeStat(field: .leavePolicy, value: leavePolicyName.map(ComposedText.verbatim)),
        ]
    }

    public var sections: [EmployeeDetailSection] {
        guard let record else { return [] }
        let profile = record.profile
        var sections: [EmployeeDetailSection] = [
            EmployeeDetailSection(kind: .personal, rows: [
                row(.dateOfBirth, date(profile?.dateOfBirth)),
                row(.nationality, record.nationalityDisplay),
                EmployeeDetailRow(field: .gender, value: profile.flatMap { EmployeeText.genderTitle($0.gender) }.map(ComposedText.key)),
                row(.qualification, profile?.qualification),
                row(.supervisorNumber, profile?.supervisorNumber),
                row(.phone, record.mobile),
                row(.email, record.email),
            ]),
            EmployeeDetailSection(kind: .professional, rows: [
                EmployeeDetailRow(field: .employeeType, value: .key(.siteSupervisor)),
                row(.site, siteNames),
                row(.joinDate, date(profile?.joinDate)),
                EmployeeDetailRow(field: .weekOff, value: weekOffText(record)),
                row(.leavePolicy, leavePolicyName),
                row(.workLocation, workLocation),
            ]),
            EmployeeDetailSection(kind: .identification, rows: [
                row(.civilID, profile?.civilID),
                row(.civilIDExpiry, date(profile?.civilIDExpiryDate)),
                row(.passportNumber, profile?.passportNumber),
                row(.passportExpiry, date(profile?.passportExpiryDate)),
                row(.drivingLicence, profile?.drivingLicence),
                row(.drivingLicenceExpiry, date(profile?.drivingLicenceExpiryDate)),
            ]),
        ]
        if EmployeeText.filled(profile?.height) != nil || EmployeeText.filled(profile?.weight) != nil {
            sections.append(EmployeeDetailSection(kind: .physical, rows: [
                row(.height, profile?.height),
                row(.weight, profile?.weight),
            ]))
        }
        if let address = record.permanentAddress {
            sections.append(EmployeeDetailSection(kind: .permanentAddress, rows: addressRows(address)))
        }
        if let address = record.presentAddress {
            sections.append(EmployeeDetailSection(kind: .presentAddress, rows: addressRows(address)))
        }
        if let notes = EmployeeText.filled(profile?.notes) {
            sections.append(EmployeeDetailSection(kind: .notes, rows: [row(.notes, notes)]))
        }
        return sections
    }

    /// "Assigned Sites", each with its status.
    public var assignedSites: [SiteSupervisorSiteRow] {
        (record?.sites ?? []).map { site in
            SiteSupervisorSiteRow(id: site.id, name: EmployeeText.filled(site.name) ?? "-", isActive: site.isActiveSite)
        }
    }

    public var documentTiles: [EmployeeDocumentTile] {
        let profile = record?.profile
        return [
            EmployeeDocumentTile(kind: .civilID, status: EmployeeText.filled(profile?.civilID) == nil ? .pending : .verified),
            EmployeeDocumentTile(kind: .passport, status: EmployeeText.filled(profile?.passportNumber) == nil ? .notUploaded : .verified),
            EmployeeDocumentTile(kind: .drivingLicence, status: EmployeeText.filled(profile?.drivingLicence) == nil ? .pending : .verified),
        ]
    }

    /// The files attached to the supervisor, to open.
    public var attachments: [TaskAttachment] {
        guard let documents = record?.documents else { return [] }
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

    private func weekOffText(_ record: SiteSupervisorRecord) -> ComposedText? {
        let keys = EmployeeText.weekOffKeys(record.profile?.weekOffDays ?? [])
        guard !keys.isEmpty else { return nil }
        var parts: [DisplayText] = []
        for (index, key) in keys.enumerated() {
            if index > 0 { parts.append(.verbatim(", ")) }
            parts.append(.key(key))
        }
        return .joined(parts)
    }

    // MARK: Actions

    /// Copies the supervisor number, as a tap on it does.
    public func copySupervisorNumber(with clipboard: any TextClipboard) {
        guard let number = header?.employeeNumber else { return }
        clipboard.copy(number)
        messages.showSuccess(.key(.copiedToClipboard))
    }
}
