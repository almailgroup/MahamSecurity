import Foundation
import Observation
import MahamCore

/// The site's lists that its details open, in the Flutter grid's order ("Main Features").
public enum SiteModule: String, Sendable, Hashable, CaseIterable, Identifiable {
    case employees
    case shifting
    case scheduling
    case tasks
    case leave
    case attendance
    case visitorLog
    case incidentReports
    case notes
    case complaints

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .employees: return .employee
        case .shifting: return .shifting
        case .scheduling: return .assignEmployeeScheduling
        case .tasks: return .task
        case .leave: return .leave
        case .attendance: return .attendance
        case .visitorLog: return .visitorLog
        case .incidentReports: return .incidentReports
        case .notes: return .notes
        case .complaints: return .complaintList
        }
    }

    /// The list, opened on the site.
    public func route(for site: SiteOption) -> Route {
        switch self {
        case .employees: return .siteEmployees(site)
        case .shifting: return .siteShiftings(site)
        case .scheduling: return .siteSchedules(site)
        case .tasks: return .siteTaskList(site)
        case .leave: return .siteLeaves(site)
        case .attendance: return .siteAttendance(site)
        case .visitorLog: return .siteVisitorLog(site)
        case .incidentReports: return .siteIncidentReports(site)
        case .notes: return .siteNotes(site)
        case .complaints: return .siteComplaints(site)
        }
    }
}

/// The top of a site's details (Flutter `SiteHeaderCard`).
public struct SiteHeader: Sendable, Hashable {
    public let name: String
    public let isActive: Bool
    public let mobile: String?
    public let email: String?
    public let address: String?
    /// Kilometres, without a fraction when whole.
    public let radius: String?
    /// "View on map" under the address, when the site's position is known.
    public var mapURL: URL?

    public var statusTitle: LKey { isActive ? .active : .inactive }
}

/// "Site Details" (Flutter `SiteDetailView`): the site's contact and position, its check-in
/// QR code, and the site's own lists.
///
/// The list does not send the QR key, so the code is read from `GET /site/get-site` when the
/// details open. A Company role sees it, and makes a new one, only with `site_qr`.
@MainActor
@Observable
public final class SiteDetailsModel {
    static let generatedAtPattern = "dd MMM yyyy, hh:mm a"

    public let site: Site
    /// The key the QR code is drawn from; nil until a key that can be scanned is known.
    public private(set) var qrKey: String?
    public private(set) var generatedAt: Date
    public private(set) var isLoadingQR = false
    public private(set) var isRegenerating = false
    /// The PNG waiting for the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let sites: any SiteRepository
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        site: Site,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        sites: any SiteRepository,
        files: any ExportFileStore,
        timekeeper: Timekeeper = .system
    ) {
        self.site = site
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.sites = sites
        self.files = files
        self.timekeeper = timekeeper
        let stored = SiteQRCode(key: site.qrKey, generatedAt: site.qrGeneratedAt)
        self.qrKey = stored.isScannable ? stored.key : nil
        self.generatedAt = site.qrGeneratedAt ?? site.updatedAt ?? site.createdAt ?? timekeeper.now()
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(SiteRules.view) }

    /// The QR card, and the button that makes a new code.
    public var showsQRCode: Bool { session.access.allows(SiteRules.qrCode) }

    public var title: String { EmployeeText.filled(site.name) ?? "" }

    // MARK: Header

    public var header: SiteHeader {
        SiteHeader(
            name: EmployeeText.filled(site.name) ?? "",
            isActive: site.isActiveStatus,
            mobile: EmployeeText.filled(site.mobile),
            email: EmployeeText.filled(site.email),
            address: Self.addressText(site.address),
            radius: site.allowedRadius.map(SiteRules.radiusText),
            mapURL: ContactLinks.map(at: site.location, label: Self.addressText(site.address))
        )
    }

    /// The whole address, else the map's, else the parts that are known.
    nonisolated static func addressText(_ address: Address?) -> String? {
        guard let address else { return nil }
        if let full = EmployeeText.filled(address.fullAddress) { return full }
        if let display = EmployeeText.filled(address.displayAddress) { return display }
        let parts = [address.street, address.city, address.state, address.country, address.zipCode]
            .compactMap { EmployeeText.filled($0) }
        return parts.isEmpty ? nil : parts.joined(separator: ", ")
    }

    // MARK: QR code

    /// "07 Dec 2026, 03:45 PM", in the company's time zone.
    public var generatedAtText: String {
        session.companyClock(now: timekeeper.now).text(generatedAt, pattern: Self.generatedAtPattern)
    }

    public var canDownload: Bool { qrKey != nil }

    public var canRegenerate: Bool { showsQRCode && !isRegenerating }

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await loadQRCode()
    }

    /// Reads the code when the site's row did not carry one that can be scanned.
    public func loadQRCode() async {
        guard showsQRCode, qrKey == nil, !isLoadingQR else { return }
        isLoadingQR = true
        defer { isLoadingQR = false }
        do {
            let code = try await sites.qrCode(siteID: site.id)
            guard code.isScannable else { return }
            qrKey = code.key
            if let date = code.generatedAt { generatedAt = date }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The question before a new code is made: the old one stops working at once.
    public var regenerateQuestion: EmployeeQuestion {
        EmployeeQuestion(
            title: .key(.regenerateQrConfirmTitle),
            message: .key(.regenerateQrWarning),
            confirmTitle: .regenerateQr,
            isDestructive: true
        )
    }

    /// Makes a new code once the user confirmed.
    public func regenerate() async {
        guard canRegenerate else { return }
        isRegenerating = true
        defer { isRegenerating = false }
        do {
            let code = try await sites.regenerateQRCode(siteID: site.id)
            guard code.isScannable else {
                messages.show(.key(.noDataFound), kind: .error)
                return
            }
            qrKey = code.key
            generatedAt = code.generatedAt ?? timekeeper.now()
            messages.showSuccess(.key(.qrRegeneratedSuccess))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// `QR_North_Gate_1765100000000.png`, as the Flutter app names the file.
    var qrFileName: String {
        let raw = EmployeeText.filled(site.name) ?? "site"
        // Latin letters, digits, `_` and `-` stay; anything else, spaces included, becomes `_`.
        let cleaned = String(raw.unicodeScalars.map { scalar -> Character in
            let isKept = (scalar.isASCII && (scalar.properties.isAlphabetic || ("0"..."9").contains(scalar)))
                || scalar == "_" || scalar == "-"
            return isKept ? Character(scalar) : "_"
        })
        let millis = Int64((timekeeper.now().timeIntervalSince1970 * 1000).rounded())
        return "QR_\(cleaned)_\(millis).png"
    }

    /// Keeps the drawn code for the share sheet.
    public func saveQRCode(png: Data) {
        guard canDownload else { return }
        do {
            let url = try files.save(png, named: qrFileName)
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Opening

    public func open(_ module: SiteModule) {
        navigation.push(module.route(for: site.option))
    }
}
