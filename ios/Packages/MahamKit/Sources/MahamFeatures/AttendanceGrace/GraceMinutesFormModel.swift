import Foundation
import Observation
import MahamCore

/// The minutes form's fields that can be missing or wrong, top to bottom.
public enum GraceMinutesField: Hashable, Sendable {
    case target, late, early
}

/// The grace minutes form (Flutter `_GraceMinutesSheet`): the late check-in and early
/// check-out minutes of the company default or of one site, group or person. A new
/// override chooses its site, group or person on the form from every one the workforce
/// has. Each number is a whole number from 0 to 240.
@MainActor
@Observable
public final class GraceMinutesFormModel {
    public let request: GraceMinutesRequest
    public let workforce: GraceWorkforce
    public private(set) var target: GraceOption?
    public private(set) var targetOptions: [GraceOption] = []
    public private(set) var targetsPhase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Shows every field's message once "Save" is tapped.
    public private(set) var check = FormCheck<GraceMinutesField>()

    private var lateText: String
    private var earlyText: String
    private var hasEditedLate = false
    private var hasEditedEarly = false

    @ObservationIgnored private let owner: AttendanceGraceSettingsModel

    init(request: GraceMinutesRequest, owner: AttendanceGraceSettingsModel) {
        self.request = request
        self.owner = owner
        self.workforce = owner.workforce
        self.target = request.target
        self.lateText = String(request.lateMinutes)
        self.earlyText = String(request.earlyMinutes)
    }

    // MARK: Texts

    /// The target's name once known: "Site Override: Tower A"; before, "Add Site Grace
    /// Override".
    public var title: DisplayText {
        let name = request.target?.name ?? target?.name ?? ""
        let supervisors = workforce == .siteSupervisors
        switch request.scope {
        case .company:
            return .key(.graceCompanyPolicyTitle)
        case .site:
            return name.isEmpty ? .key(.graceAddSiteGraceTitle) : .key(.graceSiteOverrideNamed, [name])
        case .group:
            return name.isEmpty ? .key(.graceAddGroupGraceTitle) : .key(.graceGroupOverrideNamed, [name])
        case .person:
            if name.isEmpty {
                return .key(supervisors ? .graceAddGuardOverrideSiteSupervisor : .graceAddGuardGraceTitle)
            }
            return .key(.graceGuardOverrideNamed, [name])
        }
    }

    /// The target is chosen on the form: a new site, group or person override.
    public var asksTarget: Bool { request.scope != .company && request.target == nil }

    /// "Select Site Name", "Select Group", "Select Employee".
    public var targetFieldTitle: ComposedText {
        let kind: LKey
        switch request.scope {
        case .site: kind = .siteName
        case .group: kind = .graceGroup
        case .company, .person: kind = workforce == .siteSupervisors ? .siteSupervisor : .employee
        }
        return .format(.graceSelectTarget, [.key(kind)])
    }

    // MARK: Target

    public func start() async {
        guard asksTarget, targetsPhase == .idle else { return }
        await loadTargets()
    }

    public func loadTargets() async {
        guard asksTarget else { return }
        targetsPhase = .loading
        do {
            targetOptions = try await owner.allOptions(for: request.scope)
            targetsPhase = .loaded
        } catch {
            targetsPhase = SettingsLoading.phase(after: error)
        }
    }

    public func chooseTarget(id: String?) {
        guard asksTarget, let id, let option = targetOptions.first(where: { $0.id == id }) else { return }
        target = option
    }

    // MARK: Minutes

    /// Digits only, as the Flutter field takes them.
    public var late: String {
        get { lateText }
        set {
            let digits = InputFilter.digits(newValue)
            guard digits != lateText else { return }
            lateText = digits
            hasEditedLate = true
        }
    }

    public var early: String {
        get { earlyText }
        set {
            let digits = InputFilter.digits(newValue)
            guard digits != earlyText else { return }
            earlyText = digits
            hasEditedEarly = true
        }
    }

    /// A new override with no site, group or person chosen yet.
    public var targetError: DisplayText? {
        check.shows(asksTarget && target == nil ? .key(.graceTargetRequired) : nil)
    }

    /// Shown once the field was changed or "Save" was tried.
    public var lateError: DisplayText? {
        check.shows(AttendanceGraceRules.minutesError(for: lateText), early: hasEditedLate)
    }

    public var earlyError: DisplayText? {
        check.shows(AttendanceGraceRules.minutesError(for: earlyText), early: hasEditedEarly)
    }

    // MARK: Saving

    public var canSave: Bool { owner.canUpdate && !isSaving }

    /// Checks the target and the minutes, each message under its field; then creates or
    /// changes the rule. True when the form may close.
    public func save() async -> Bool {
        guard canSave else { return false }
        let late = AttendanceGraceRules.minutes(in: lateText)
        let early = AttendanceGraceRules.minutes(in: earlyText)
        let invalid = FormCheck<GraceMinutesField>.failing(
            (.target, asksTarget && target == nil),
            (.late, late == nil),
            (.early, early == nil)
        )
        guard check.attempt(invalid), let late, let early else { return false }
        isSaving = true
        defer { isSaving = false }
        return await owner.saveGrace(
            scope: request.scope,
            targetID: target?.id,
            configID: request.configID,
            late: late,
            early: early
        )
    }
}
