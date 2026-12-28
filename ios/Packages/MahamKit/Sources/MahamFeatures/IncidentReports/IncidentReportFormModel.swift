import Foundation
import Observation
import MahamCore

/// Where the device's position stands while a new report is written.
public enum IncidentLocationState: Sendable, Hashable {
    /// A change of a report keeps its stored place.
    case notNeeded
    case locating
    /// The user does not let the app use the position, or it is switched off: the form
    /// says the report goes without it.
    case denied
    /// The address is empty when none could be found for the position.
    case found(address: String)
    /// No position arrived.
    case unavailable
}

/// The fields of an incident report that can be missing, in the order of the screen.
public enum IncidentReportFormField: Sendable, Hashable, CaseIterable {
    case incidentDate
    case site
    case type
    case subject
    case description
}

/// Writing an incident report, or changing one (Flutter `_IncidentReportFormDialog` and
/// `IncidentReportFormCubit`): when it happened, the site for a site supervisor, the kind
/// of incident, a subject, a description and up to five files. A new report carries the
/// device's position and address. A tap on the button before everything is filled in says
/// what is missing (`FormCheck`).
@MainActor
@Observable
public final class IncidentReportFormModel {
    public static let descriptionLimit = 500

    /// The rules once the user has typed in a field, or tried to save (`ExtraInput.dirty`).
    static let subjectRule = ExtraInputRule(minLength: 2, maxLength: 500, requiresLetter: true)
    static let descriptionRule = ExtraInputRule(minLength: 10, maxLength: 500, requiresLetter: true)

    public let report: IncidentReport?
    /// A site supervisor names the site of the report.
    public let requiresSite: Bool
    public private(set) var incidentDate: Date
    public private(set) var types: [IncidentType] = []
    public private(set) var isLoadingTypes = false
    public private(set) var typesFailed = false
    public private(set) var selectedTypeID: String?
    public private(set) var sites: [SiteOption] = []
    public private(set) var isLoadingSites = false
    public private(set) var selectedSiteID: String?
    public private(set) var subject: String
    public private(set) var description: String
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var location: IncidentLocationState
    public private(set) var isSaving = false
    /// Set by a save that found a field missing: the errors of the untouched fields show.
    public private(set) var check = FormCheck<IncidentReportFormField>()

    @ObservationIgnored private var isSubjectEdited = false
    @ObservationIgnored private var isDescriptionEdited = false
    @ObservationIgnored private var removedDocumentIDs: [String] = []
    @ObservationIgnored private var address: Address?
    @ObservationIgnored private var latitude: String?
    @ObservationIgnored private var longitude: String?
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let reports: any IncidentReportRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let locationService: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private let changes: IncidentReportChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        report: IncidentReport?,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        reports: any IncidentReportRepository,
        directory: any DirectoryRepository,
        uploads: any UploadRepository,
        location: any LocationService,
        addresses: any AddressLookup,
        changes: IncidentReportChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.report = report
        self.requiresSite = session.accountType == .siteSupervisor
        self.incidentDate = report?.incidentDate ?? report?.createdAt ?? timekeeper.now()
        self.selectedTypeID = report?.incidentType?.id
        self.selectedSiteID = IncidentText.filled(report?.site?.id)
        self.subject = report?.subject ?? ""
        self.description = report?.description ?? ""
        self.storedDocuments = report?.documents ?? []
        self.location = report == nil ? .locating : .notNeeded
        self.address = report?.address
        self.latitude = report?.latitudeText
        self.longitude = report?.longitudeText
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.reports = reports
        self.directory = directory
        self.uploads = uploads
        self.locationService = location
        self.addresses = addresses
        self.changes = changes
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var isEditing: Bool { report != nil }

    public var title: LKey { isEditing ? .updateIncidentReport : .addIncidentReport }

    public var saveTitle: LKey { isEditing ? .update : .create }

    /// A guard and a site supervisor write reports.
    public var canUse: Bool {
        session.accountType == .guard || session.accountType == .siteSupervisor
    }

    /// Loads the kinds of incident and the sites, and finds the position of a new report,
    /// once.
    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        async let located: Void = locate()
        async let sitesLoaded: Void = loadSites()
        await loadTypes()
        await sitesLoaded
        await located
    }

    private func loadTypes() async {
        isLoadingTypes = true
        defer { isLoadingTypes = false }
        let found = try? await reports.activeTypes()
        typesFailed = found == nil
        var list = found ?? []
        // The report's own kind stays on offer after it was switched off.
        if let own = report?.incidentType, !own.id.isEmpty, !list.contains(where: { $0.id == own.id }) {
            list.append(own)
        }
        types = list
    }

    private func loadSites() async {
        guard requiresSite else { return }
        isLoadingSites = true
        defer { isLoadingSites = false }
        let found = (try? await directory.sites()) ?? []
        sites = found
        // A site the supervisor no longer has is dropped; a single site is chosen.
        if let selectedSiteID, found.contains(where: { $0.id == selectedSiteID }) { return }
        selectedSiteID = found.count == 1 ? found[0].id : nil
    }

    private func locate() async {
        guard !isEditing else { return }
        location = .locating
        do {
            guard let found = try await DeviceLocator(service: locationService).locate() else {
                location = .unavailable
                return
            }
            let place = await addresses.address(at: found)
            let full = place?.fullAddress ?? ""
            address = Address(
                fullAddress: full,
                displayAddress: full,
                country: place?.country,
                state: place?.administrativeArea,
                city: place?.locality,
                street: place?.street,
                zipCode: place?.postalCode
            )
            latitude = String(found.latitude)
            longitude = String(found.longitude)
            location = .found(address: full)
        } catch {
            location = .denied
        }
    }

    // MARK: When it happened

    /// From the first of January five years back to now.
    public var dateRange: ClosedRange<Date> {
        FilterDays.firstOfYear(yearsBack: 5, clock: clock)...max(clock.now(), FilterDays.firstOfYear(yearsBack: 5, clock: clock))
    }

    /// A moment after now is taken as now, as the Flutter picker does.
    public func setIncidentDate(_ date: Date) {
        incidentDate = min(date, clock.now())
    }

    public var incidentDateText: String {
        IncidentText.moment(incidentDate, clock: clock)
    }

    /// "Date and time cannot be in the future", once a save found a stored moment after now.
    public var incidentDateError: DisplayText? {
        check.shows(failure(of: .incidentDate))
    }

    // MARK: Fields

    public func selectType(id: String) {
        guard types.contains(where: { $0.id == id }) else { return }
        selectedTypeID = id
    }

    public var selectedType: IncidentType? {
        guard let selectedTypeID else { return nil }
        return types.first { $0.id == selectedTypeID }
    }

    public func selectSite(id: String) {
        guard sites.contains(where: { $0.id == id }) else { return }
        selectedSiteID = id
    }

    public var selectedSite: SiteOption? {
        guard let selectedSiteID else { return nil }
        return sites.first { $0.id == selectedSiteID }
    }

    public func setSubject(_ text: String) {
        subject = text
        isSubjectEdited = true
    }

    public func setDescription(_ text: String) {
        description = String(text.prefix(Self.descriptionLimit))
        isDescriptionEdited = true
    }

    private var subjectFailure: ExtraInputFailure? {
        (isSubjectEdited ? Self.subjectRule : .untouched).failure(for: subject)
    }

    /// The strict rule measures a stored description too, once a save was tried.
    private func descriptionRuleFailure(strict: Bool) -> ExtraInputFailure? {
        (strict ? Self.descriptionRule : .untouched).failure(for: description)
    }

    private var descriptionFailure: ExtraInputFailure? {
        descriptionRuleFailure(strict: isDescriptionEdited || check.showsAllErrors)
    }

    public var subjectError: DisplayText? {
        check.shows(failure(of: .subject), early: isSubjectEdited)
    }

    public var descriptionError: DisplayText? {
        check.shows(failure(of: .description), early: isDescriptionEdited)
    }

    /// "This field is required" under the site, once a save found it empty.
    public var siteError: DisplayText? {
        check.shows(failure(of: .site))
    }

    /// "This field is required" under the type, once a save found it empty.
    public var typeError: DisplayText? {
        check.shows(failure(of: .type))
    }

    func failure(of field: IncidentReportFormField) -> DisplayText? {
        switch field {
        case .incidentDate: return incidentDate > clock.now() ? .key(.incidentDateTimeFuture) : nil
        case .site: return requiresSite && selectedSite == nil ? .key(.errorExtraInputRequired) : nil
        case .type: return selectedType == nil ? .key(.errorExtraInputRequired) : nil
        case .subject: return subjectFailure.map { (failure: ExtraInputFailure) in Self.subjectRule.message(for: failure) }
        case .description:
            return descriptionFailure.map { (failure: ExtraInputFailure) in Self.descriptionRule.message(for: failure) }
        }
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    /// How many more files the form takes.
    public var remainingFiles: Int { max(0, IncidentFiles.maxFiles - fileCount) }

    public func addFilesRefusal() -> DisplayText? {
        fileCount < IncidentFiles.maxFiles ? nil : FilePickRules.countLimit(IncidentFiles.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = IncidentFiles.rules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    // MARK: Saving

    /// The fields still missing or wrong; `strict` measures the description with its full
    /// rule even when it was not typed in.
    private func invalidFields(strict: Bool) -> [IncidentReportFormField] {
        IncidentReportFormField.allCases.filter { (field: IncidentReportFormField) in
            field == .description ? descriptionRuleFailure(strict: strict) != nil : failure(of: field) != nil
        }
    }

    /// Every required field passes its rule.
    public var canSave: Bool {
        isSaveAvailable && invalidFields(strict: isDescriptionEdited || check.showsAllErrors).isEmpty
    }

    /// The button is tappable unless the report is being sent. Unlike the Flutter form,
    /// an unfinished report does not grey it.
    public var isSaveAvailable: Bool { canUse && !isSaving }

    /// Checks the fields with their strict rules, uploads the new files and saves the
    /// report. On a change, the stored files that were kept go with the new ones: the
    /// server keeps exactly the files it is sent.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields(strict: true)), let type = selectedType else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            let uploaded = try await DocumentUploads.upload(newFiles, with: uploads).map(IncidentFiles.uploaded)
            let kept = storedDocuments.compactMap(IncidentFiles.kept)
            let draft = IncidentReportDraft(
                reportID: report?.id,
                incidentTypeID: type.id,
                subject: subject.trimmingCharacters(in: .whitespacesAndNewlines),
                description: description.trimmingCharacters(in: .whitespacesAndNewlines),
                incidentDate: incidentDate,
                documents: kept + uploaded,
                removedDocumentIDs: removedDocumentIDs,
                address: address,
                latitude: latitude,
                longitude: longitude,
                siteID: requiresSite ? selectedSite?.id : nil
            )
            if isEditing {
                try await reports.updateReport(draft)
            } else {
                try await reports.addReport(draft)
            }
            messages.showSuccess(.key(isEditing ? .incidentReportUpdatedSuccessfully : .incidentReportAdded))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
