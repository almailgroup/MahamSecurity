import Foundation
import Observation
import MahamCore

/// The fields of the shift form, in the order of the screen.
public enum ShiftingFormField: Sendable, Hashable, CaseIterable {
    case site
    case name
    case fromTime
    case toTime
}

/// "Add Shifting" and "Edit Shifting" (Flutter `CreateShiftingScreen`): the name of the
/// shift, its site and its hours. A change keeps the site; a shift with hours of its own
/// keeps the name the server gave it, which the server would keep anyway. A tap on the
/// button before everything is chosen says what is missing (`FormCheck`).
@MainActor
@Observable
public final class ShiftingFormModel {
    public let arguments: ShiftingFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var check = FormCheck<ShiftingFormField>()
    public private(set) var isSaving = false
    public private(set) var sites: [EmployeeSiteOption] = []
    public private(set) var siteID: String?
    public private(set) var shiftName: ShiftName?
    public private(set) var fromTime: ShiftTime?
    public private(set) var toTime: ShiftTime?

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let shiftings: any ShiftingRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let changes: ShiftingChangeLog

    /// - Parameter employees: where the sites come from.
    public init(
        arguments: ShiftingFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        shiftings: any ShiftingRepository,
        employees: any EmployeeRepository,
        changes: ShiftingChangeLog
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.shiftings = shiftings
        self.employees = employees
        self.changes = changes
        if case .edit(let shifting) = arguments {
            siteID = shifting.siteID
            shiftName = ShiftName(storedName: shifting.name)
            fromTime = ShiftTime(text: shifting.startTime)
            toTime = ShiftTime(text: shifting.endTime)
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    private var editedShifting: Shifting? {
        if case .edit(let shifting) = arguments { return shifting }
        return nil
    }

    public var canUse: Bool {
        session.access.allows(isEditing ? ShiftingRules.update : ShiftingRules.addForm)
    }

    public var title: LKey { isEditing ? .editShifting : .addShifting }

    public var saveTitle: LKey { isEditing ? .update : .create }

    /// A shift with hours of its own keeps its name; the form shows it without a choice.
    public var keptName: String? {
        guard let shifting = editedShifting, !shifting.hasStandardName else { return nil }
        return EmployeeText.filled(shifting.name)
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the sites the shift can be for.
    public func load() async {
        guard canUse else { return }
        if sites.isEmpty { phase = .loading }
        do {
            sites = try await employees.sites()
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: Site

    /// Only an active site can take a new shift.
    public var activeSites: [EmployeeSiteOption] {
        sites.filter(\.isActiveSite)
    }

    /// A change keeps the shift at its site.
    public var canChooseSite: Bool { !isEditing }

    public var siteTitle: String? {
        guard let siteID else { return nil }
        return EmployeeText.filled(sites.first { $0.id == siteID }?.label) ?? EmployeeText.filled(editedShifting?.site?.name)
    }

    public func selectSite(id: String) {
        guard canChooseSite, activeSites.contains(where: { $0.id == id }) else { return }
        siteID = id
    }

    // MARK: Name and hours

    public func selectShiftName(_ name: ShiftName) {
        guard keptName == nil else { return }
        shiftName = name
    }

    /// A new start clears the end, which is chosen after it.
    public func setFromTime(_ time: ShiftTime) {
        guard time != fromTime else { return }
        fromTime = time
        toTime = nil
    }

    public func setToTime(_ time: ShiftTime) {
        guard fromTime != nil else { return }
        toTime = time
    }

    public var canChooseToTime: Bool { fromTime != nil }

    /// A shift may run past midnight, but cannot start and end at the same minute.
    public var timeError: DisplayText? {
        guard let fromTime, let toTime, fromTime == toTime else { return nil }
        return .key(.fromAndToTimeCannotBeTheSame)
    }

    /// The message under a field: the same start and end at once, anything missing once
    /// the button was tapped.
    public func error(for field: ShiftingFormField) -> DisplayText? {
        check.shows(failure(of: field), early: field == .toTime && timeError != nil)
    }

    func failure(of field: ShiftingFormField) -> DisplayText? {
        switch field {
        case .site: return (siteID ?? "").isEmpty ? .key(.pleaseSelectSite) : nil
        case .name: return nameToSend == nil ? .key(.selectDutyType) : nil
        case .fromTime: return fromTime == nil ? .key(.pleaseSelectTime) : nil
        // The end is chosen after the start, so it is asked for once the start is there.
        case .toTime: return fromTime != nil && toTime == nil ? .key(.pleaseSelectTime) : timeError
        }
    }

    // MARK: Prerequisites

    /// What has to exist before a shift can be saved (Flutter `_missingPrerequisiteItems`).
    /// Empty until the sites were read.
    public var missingPrerequisites: [LKey] {
        guard phase == .loaded else { return [] }
        if activeSites.isEmpty { return [.guardPrerequisiteAddSite] }
        if isEditing {
            let site = sites.first { $0.id == siteID }
            if site == nil || site?.isActiveSite == false { return [.guardPrerequisiteInactiveSite] }
        }
        return []
    }

    public var prerequisiteIntro: LKey {
        isEditing ? .shiftingPrerequisiteBannerIntroEdit : .shiftingPrerequisiteBannerIntro
    }

    public var prerequisiteFooter: LKey {
        isEditing ? .shiftingPrerequisiteBannerFooterEdit : .shiftingPrerequisiteBannerFooter
    }

    // MARK: Saving

    private var nameToSend: String? {
        if let keptName { return keptName }
        return shiftName?.rawValue
    }

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable: the sites are read, the site is active (the banner says so
    /// otherwise) and nothing is being sent. An unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && !isSaving && phase == .loaded && missingPrerequisites.isEmpty
    }

    private var invalidFields: [ShiftingFormField] {
        ShiftingFormField.allCases.filter { (field: ShiftingFormField) in failure(of: field) != nil }
    }

    /// Sends the shift. On success the screen goes back to the list, which loads again.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields), let draft else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            if let shifting = editedShifting {
                try await shiftings.updateShifting(id: shifting.id, draft)
                messages.showSuccess(.key(.shiftingUpdateSuccessfully))
            } else {
                try await shiftings.createShifting(draft)
                messages.showSuccess(.key(.shiftingCreatedSuccessfully))
            }
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    var draft: ShiftingDraft? {
        guard let siteID, let name = nameToSend, let fromTime, let toTime else { return nil }
        return ShiftingDraft(siteID: siteID, name: name, startTime: fromTime.text, endTime: toTime.text)
    }
}
