import Foundation
import Observation
import MahamCore

/// The rules of a penalty's pictures: five at most, 5 MB each, JPEG, PNG or WEBP.
enum PenaltyFiles {
    static let maxFiles = 5
    static let rules = FilePickRules(extensions: FilePickRules.images, maxCount: maxFiles, maxMegabytes: 5)
    /// The server's folder for penalty pictures.
    static let folder = "image"
}

/// Raising a penalty (Flutter `showAddPenaltySheet`): whether it is against an employee or
/// a site supervisor (the owner and staff choose), the site, the person, the day, the
/// option, the amount, the comments and up to five pictures. Everyone but the owner sends
/// where they are.
@MainActor
@Observable
public final class PenaltyFormModel {
    public let requiresLocation: Bool
    /// The owner and staff choose whom the penalty is against; a site supervisor raises
    /// penalties against employees only.
    public let choosesWorkforce: Bool
    public private(set) var workforce: Workforce
    public private(set) var location: PenaltyLocationState
    public private(set) var site: SiteOption?
    public private(set) var person: PenaltyPickerChoice?
    /// A site supervisor with one site: it is chosen, and the field reads as fixed text.
    public private(set) var isSiteFixed = false
    public private(set) var date: Date
    public private(set) var options: [PenaltyOption] = []
    public private(set) var isLoadingOptions = false
    public private(set) var selectedOption: PenaltyOption?
    public private(set) var amount: String = ""
    public var comments: String = ""
    public private(set) var files: [PickedFile] = []
    /// The fields' messages show from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSubmitting = false
    /// Set once the penalty is saved: the sheet closes.
    public private(set) var isFinished = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let penalties: any PenaltyRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let locationService: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private let counts: PendingCounts?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var position: DevicePosition?
    @ObservationIgnored private var hasStarted = false

    /// The sheet's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case site, person, option, amount, comments
    }

    /// - Parameter workforce: the tab the list was on.
    public init(
        workforce: Workforce,
        session: SessionStore,
        messages: MessageCenter,
        penalties: any PenaltyRepository,
        uploads: any UploadRepository,
        location: any LocationService,
        addresses: any AddressLookup,
        counts: PendingCounts?,
        timekeeper: Timekeeper = .system
    ) {
        let accountType = session.accountType
        self.requiresLocation = accountType != .company
        self.choosesWorkforce = accountType == .company || accountType == .companyRole
        self.workforce = workforce == .siteSupervisors && accountType != .siteSupervisor ? .siteSupervisors : .employees
        self.location = accountType == .company ? .notNeeded : .locating
        self.session = session
        self.messages = messages
        self.penalties = penalties
        self.uploads = uploads
        self.locationService = location
        self.addresses = addresses
        self.counts = counts
        self.timekeeper = timekeeper
        self.date = session.companyClock(now: timekeeper.now).calendar.startOfDay(for: timekeeper.now())
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// Loads the options and, where needed, finds the position, once.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        async let located: Void = locate()
        async let onlySite: Void = chooseOnlySite()
        await loadOptions()
        await onlySite
        await located
    }

    /// A site supervisor penalises at their own sites; with one site there is nothing to
    /// choose. A failed read leaves the picker, which reads the sites again.
    private func chooseOnlySite() async {
        guard session.accountType == .siteSupervisor else { return }
        let sites = (try? await penalties.activeSites(search: nil)) ?? []
        guard site == nil, let only = OnlyChoice.pick(sites, current: nil) else { return }
        site = only
        isSiteFixed = true
    }

    private func loadOptions() async {
        isLoadingOptions = true
        defer { isLoadingOptions = false }
        // Without the list the field stays empty, as in the Flutter picker.
        options = (try? await penalties.activePenaltyOptions()) ?? []
    }

    private func locate() async {
        guard requiresLocation else { return }
        location = .locating
        do {
            guard let found = try await DeviceLocator(service: locationService).locate() else {
                location = .unavailable
                return
            }
            position = found
            let address = await addresses.address(at: found)
            location = .found(address: address?.fullAddress ?? "")
        } catch {
            location = .denied
        }
    }

    // MARK: Whom

    public var isSiteSupervisorSubject: Bool { workforce == .siteSupervisors }

    /// A new kind of person starts the site and the person again.
    public func selectWorkforce(_ workforce: Workforce) {
        guard choosesWorkforce, workforce != self.workforce else { return }
        self.workforce = workforce
        site = nil
        person = nil
    }

    /// A new site drops the person chosen at another one.
    public func selectSite(_ choice: PenaltyPickerChoice) {
        guard choice.id != site?.id else { return }
        site = SiteOption(id: choice.id, name: choice.name)
        person = nil
    }

    public func selectPerson(_ choice: PenaltyPickerChoice) {
        guard site != nil else { return }
        person = choice
    }

    /// The person picker of the chosen site; nil until a site is chosen.
    public var personPicker: PenaltyPickerModel.Kind? {
        guard let site else { return nil }
        return .person(workforce, siteID: site.id, checksPermission: true)
    }

    /// What tapping the person field before a site says.
    public var personRefusal: DisplayText? {
        site == nil ? .key(.pleaseSelectSiteFirst) : nil
    }

    public var siteError: DisplayText? { check.shows(failure(of: .site)) }

    public var personError: DisplayText? { check.shows(failure(of: .person)) }

    // MARK: When

    /// From the first day of the previous month to today, in the company's time; the
    /// server allows the same.
    public var dateRange: ClosedRange<Date> {
        let calendar = clock.calendar
        let today = calendar.startOfDay(for: clock.now())
        let parts = calendar.dateComponents([.year, .month], from: today)
        let thisMonth = calendar.date(from: parts) ?? today
        let earliest = calendar.date(byAdding: .month, value: -1, to: thisMonth) ?? thisMonth
        return earliest...today
    }

    public func setDate(_ date: Date) {
        let range = dateRange
        self.date = min(max(date, range.lowerBound), range.upperBound)
    }

    public var dateText: String { clock.dayText(date) }

    // MARK: What

    /// Picking an option with a preset amount fills the amount, which stays editable; an
    /// option without one empties it.
    public func selectOption(id: String) {
        guard let option = options.first(where: { $0.id == id }) else { return }
        selectedOption = option
        amount = option.formattedAmount ?? ""
    }

    public func setAmount(_ text: String) {
        guard let accepted = PenaltyAmountRule.accepted(text) else { return }
        amount = accepted
    }

    public var optionError: DisplayText? { check.shows(failure(of: .option)) }

    public var amountError: DisplayText? { check.shows(failure(of: .amount)) }

    public var commentsError: DisplayText? { check.shows(failure(of: .comments)) }

    /// What is missing or wrong in a field, whether or not it shows yet.
    private func failure(of field: Field) -> DisplayText? {
        switch field {
        case .site:
            return site == nil ? .key(.pleaseSelectSite) : nil
        case .person:
            guard person == nil else { return nil }
            return .key(isSiteSupervisorSubject ? .pleaseSelectSiteSupervisor : .penaltyPleaseSelectGuard)
        case .option:
            return selectedOption == nil ? .key(.penaltyPleaseSelectOption) : nil
        case .amount:
            return PenaltyAmountRule.failure(of: amount, emptyMessage: .penaltyPleaseEnterAmount)
        case .comments:
            return PenaltyCommentsRule.failure(of: comments)
        }
    }

    // MARK: Pictures

    public var remainingFiles: Int { max(0, PenaltyFiles.maxFiles - files.count) }

    public func addFilesRefusal() -> DisplayText? {
        files.count < PenaltyFiles.maxFiles ? nil : FilePickRules.countLimit(PenaltyFiles.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = PenaltyFiles.rules.admit(picked, currentCount: files.count)
        files.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeFile(id: PickedFile.ID) {
        files.removeAll { $0.id == id }
    }

    // MARK: Saving

    /// Checks the form, then the position, uploads the pictures and raises the penalty.
    public func submit() async {
        guard !isSubmitting, !isFinished else { return }
        let invalid = [Field.site, .person, .option, .amount, .comments].filter { failure(of: $0) != nil }
        guard check.attempt(invalid), let site, let person, let option = selectedOption,
              let value = Double(amount.trimmingCharacters(in: .whitespacesAndNewlines))
        else { return }
        if requiresLocation && position == nil {
            messages.show(.key(.locationRequired), kind: .error)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            let attachments = try await upload(files)
            try await penalties.createPenalty(PenaltyDraft(
                personID: person.id,
                workforce: workforce,
                siteID: site.id,
                optionID: option.id,
                amount: value,
                comments: comments.trimmingCharacters(in: .whitespacesAndNewlines),
                date: clock.dayText(date),
                latitude: requiresLocation ? position?.latitude : nil,
                longitude: requiresLocation ? position?.longitude : nil,
                attachments: attachments
            ))
            messages.showSuccess(.key(.penaltyAddedSuccessfully))
            isFinished = true
            await counts?.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    private func upload(_ files: [PickedFile]) async throws -> [PenaltyAttachment] {
        var stored: [PenaltyAttachment] = []
        for file in files {
            let saved = try await uploads.upload(
                file.data,
                fileName: file.fileName,
                contentType: file.contentType,
                folder: PenaltyFiles.folder
            )
            stored.append(PenaltyAttachment(path: saved.key, name: file.fileName, size: file.data.count, type: file.contentType))
        }
        return stored
    }
}
