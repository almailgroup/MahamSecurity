import Foundation
import Observation
import MahamCore

/// One minute field of "Common Setting", in the Flutter form's order. The raw value is
/// the request's and the record's key.
public enum CommonSettingField: String, Sendable, Hashable, CaseIterable, Identifiable {
    case earlyCheckInTime
    case profileUpdateThreshold
    case accountDeleteThreshold
    case leaveEscalationThreshold
    case attendanceApprovalEscalationThreshold
    case supportTicketReminderInterval
    case supportTicketEscalationInterval
    case complaintReminderMinutes
    case complaintEscalationMinutes
    case leavePendingReminderIntervalMinutes
    case incidentReminderMinutes
    case incidentAutoUnassignMinutes
    case guardOneTimeTaskReminderMinutes
    case guardDailyTaskReminderMinutes
    case guardWeeklyTaskReminderMinutes
    case siteOneTimeTaskReminderMinutes
    case siteDailyTaskReminderMinutes
    case siteWeeklyTaskReminderMinutes

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .earlyCheckInTime: return .earlyCheckInAllowance
        case .profileUpdateThreshold: return .profileUpdateThreshold
        case .accountDeleteThreshold: return .accountDeleteThreshold
        case .leaveEscalationThreshold: return .leaveEscalationThreshold
        case .attendanceApprovalEscalationThreshold: return .attendanceApprovalEscalationThreshold
        case .supportTicketReminderInterval: return .supportTicketReminder
        case .supportTicketEscalationInterval: return .supportTicketEscalation
        case .complaintReminderMinutes: return .complaintReminder
        case .complaintEscalationMinutes: return .complaintEscalation
        case .leavePendingReminderIntervalMinutes: return .pendingLeaveReminderInterval
        case .incidentReminderMinutes: return .incidentReportReminder
        case .incidentAutoUnassignMinutes: return .incidentReportEscalation
        case .guardOneTimeTaskReminderMinutes: return .guardOneTimeTaskReminder
        case .guardDailyTaskReminderMinutes: return .guardDailyTaskReminder
        case .guardWeeklyTaskReminderMinutes: return .guardWeeklyTaskReminder
        case .siteOneTimeTaskReminderMinutes: return .siteOneTimeTaskReminder
        case .siteDailyTaskReminderMinutes: return .siteDailyTaskReminder
        case .siteWeeklyTaskReminderMinutes: return .siteWeeklyTaskReminder
        }
    }

    /// The explanation under the field; the task reminders have none.
    public var note: LKey? {
        switch self {
        case .earlyCheckInTime: return .earlyCheckInAllowanceDesc
        case .profileUpdateThreshold: return .profileUpdateDesc
        case .accountDeleteThreshold: return .accountDeleteThresholdDesc
        case .leaveEscalationThreshold: return .leaveEscalationThresholdDesc
        case .attendanceApprovalEscalationThreshold: return .attendanceApprovalEscalationThresholdDesc
        case .supportTicketReminderInterval: return .supportTicketReminderDesc
        case .supportTicketEscalationInterval: return .supportTicketEscalatedDesc
        case .complaintReminderMinutes: return .complaintReminderDesc
        case .complaintEscalationMinutes: return .complaintEscalationDesc
        case .leavePendingReminderIntervalMinutes: return .pendingLeaveReminderIntervalDesc
        case .incidentReminderMinutes: return .incidentReportReminderDesc
        case .incidentAutoUnassignMinutes: return .incidentReportEscalationDesc
        case .guardOneTimeTaskReminderMinutes, .guardDailyTaskReminderMinutes, .guardWeeklyTaskReminderMinutes,
             .siteOneTimeTaskReminderMinutes, .siteDailyTaskReminderMinutes, .siteWeeklyTaskReminderMinutes:
            return nil
        }
    }

    /// The hint inside the field, where the Flutter form has one.
    public var prompt: LKey? {
        switch self {
        case .complaintReminderMinutes: return .enterComplaintReminderTime
        case .complaintEscalationMinutes: return .enterComplaintEscalationTime
        case .leavePendingReminderIntervalMinutes: return .enterPendingLeaveReminderTime
        case .incidentReminderMinutes: return .enterIncidentReportReminderTime
        case .incidentAutoUnassignMinutes: return .enterIncidentReportEscalationTime
        case .guardOneTimeTaskReminderMinutes: return .enterGuardOneTimeTaskReminder
        case .guardDailyTaskReminderMinutes: return .enterGuardDailyTaskReminder
        case .guardWeeklyTaskReminderMinutes: return .enterGuardWeeklyTaskReminder
        case .siteOneTimeTaskReminderMinutes: return .enterSiteOneTimeTaskReminder
        case .siteDailyTaskReminderMinutes: return .enterSiteDailyTaskReminder
        case .siteWeeklyTaskReminderMinutes: return .enterSiteWeeklyTaskReminder
        default: return nil
        }
    }

    /// The Flutter bloc's limits: reminders and escalations from 5 minutes, the incident
    /// ones from 15 and 60, task reminders and the profile threshold from 30, and the
    /// three escalation thresholds between 30 minutes and a week.
    public var rule: NumericInputRule {
        switch self {
        case .earlyCheckInTime, .supportTicketReminderInterval, .supportTicketEscalationInterval,
             .complaintReminderMinutes, .complaintEscalationMinutes, .leavePendingReminderIntervalMinutes:
            return NumericInputRule(minimum: 5)
        case .profileUpdateThreshold,
             .guardOneTimeTaskReminderMinutes, .guardDailyTaskReminderMinutes, .guardWeeklyTaskReminderMinutes,
             .siteOneTimeTaskReminderMinutes, .siteDailyTaskReminderMinutes, .siteWeeklyTaskReminderMinutes:
            return NumericInputRule(minimum: 30)
        case .accountDeleteThreshold, .leaveEscalationThreshold, .attendanceApprovalEscalationThreshold:
            return NumericInputRule(minimum: 30, maximum: 10080)
        case .incidentReminderMinutes:
            return NumericInputRule(minimum: 15)
        case .incidentAutoUnassignMinutes:
            return NumericInputRule(minimum: 60)
        }
    }

    /// The stored value, or the form's starting value when there is none: two days for
    /// the escalation thresholds, else zero.
    func value(in settings: CommonSettings) -> Int {
        switch self {
        case .earlyCheckInTime: return settings.earlyCheckInTime ?? 0
        case .profileUpdateThreshold: return settings.profileUpdateThreshold ?? 0
        case .accountDeleteThreshold: return settings.accountDeleteThreshold ?? 2880
        case .leaveEscalationThreshold: return settings.leaveEscalationThreshold ?? 2880
        case .attendanceApprovalEscalationThreshold: return settings.attendanceApprovalEscalationThreshold ?? 2880
        case .supportTicketReminderInterval: return settings.supportTicketReminderInterval ?? 0
        case .supportTicketEscalationInterval: return settings.supportTicketEscalationInterval ?? 0
        case .complaintReminderMinutes: return settings.complaintReminderMinutes ?? 0
        case .complaintEscalationMinutes: return settings.complaintEscalationMinutes ?? 0
        case .leavePendingReminderIntervalMinutes: return settings.leavePendingReminderIntervalMinutes ?? 0
        case .incidentReminderMinutes: return settings.incidentReminderMinutes ?? 0
        case .incidentAutoUnassignMinutes: return settings.incidentAutoUnassignMinutes ?? 0
        case .guardOneTimeTaskReminderMinutes: return settings.guardOneTimeTaskReminderMinutes ?? 0
        case .guardDailyTaskReminderMinutes: return settings.guardDailyTaskReminderMinutes ?? 0
        case .guardWeeklyTaskReminderMinutes: return settings.guardWeeklyTaskReminderMinutes ?? 0
        case .siteOneTimeTaskReminderMinutes: return settings.siteOneTimeTaskReminderMinutes ?? 0
        case .siteDailyTaskReminderMinutes: return settings.siteDailyTaskReminderMinutes ?? 0
        case .siteWeeklyTaskReminderMinutes: return settings.siteWeeklyTaskReminderMinutes ?? 0
        }
    }
}

/// "Common Setting" (Flutter `CommonSettingView` and `CommonSettingBloc`): the company's
/// allowances, thresholds and reminder intervals, and two switches for employees. A
/// changed asset return switch asks whether it applies to every employee or to new ones.
@MainActor
@Observable
public final class CommonSettingsModel {
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Counts the taps on "Save" while a number is out of range. The messages show from
    /// the start, so this only brings the first one into view and is felt.
    public private(set) var check = FormCheck<CommonSettingField>()
    public private(set) var guardAssetReturnEnabled = false
    public private(set) var guardLeavePolicyVisible = false

    private var values: [CommonSettingField: String] = [:]
    private var loaded = CommonSettings()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let settings: any CompanySettingsRepository
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        settings: any CompanySettingsRepository
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.settings = settings
    }

    public var canView: Bool { session.access.allows(CompanySettingsRules.commonView) }

    public var canUpdate: Bool { session.access.allows(CompanySettingsRules.commonUpdate) }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            let answer = try await settings.commonSettings()
            loaded = answer
            for field in CommonSettingField.allCases {
                values[field] = String(field.value(in: answer))
            }
            guardAssetReturnEnabled = answer.guardAssetReturnEnabled ?? false
            guardLeavePolicyVisible = answer.guardLeavePolicyVisible ?? false
            phase = .loaded
        } catch {
            phase = SettingsLoading.phase(after: error)
            if phase == .idle { hasStarted = false }
        }
    }

    // MARK: Fields

    public func value(of field: CommonSettingField) -> String {
        values[field] ?? ""
    }

    /// Takes digits only, as the Flutter fields do.
    public func setValue(_ text: String, of field: CommonSettingField) {
        guard canUpdate else { return }
        values[field] = InputFilter.digits(text)
    }

    /// The message under a field. The loaded values count as typed, as in the Flutter
    /// form, so a stored value out of range shows its message at once; none while the
    /// form is read only.
    public func error(for field: CommonSettingField) -> DisplayText? {
        guard canUpdate, phase == .loaded else { return nil }
        return field.rule.error(for: value(of: field))
    }

    public func setAssetReturn(_ isOn: Bool) {
        guard canUpdate else { return }
        guardAssetReturnEnabled = isOn
    }

    public func setLeavePolicyVisible(_ isOn: Bool) {
        guard canUpdate else { return }
        guardLeavePolicyVisible = isOn
    }

    // MARK: Saving

    /// Every number is in its range and the form may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// "Save" is tappable: the form is read and may be changed, and nothing is being sent.
    public var isSaveAvailable: Bool {
        canUpdate && phase == .loaded && !isSaving
    }

    private var invalidFields: [CommonSettingField] {
        CommonSettingField.allCases.filter { (field: CommonSettingField) in field.rule.failure(for: value(of: field)) != nil }
    }

    /// The first step of "Save": true when every number is in range. Otherwise the first
    /// wrong field is brought into view, and nothing is asked or sent.
    public func checkBeforeSaving() -> Bool {
        isSaveAvailable && check.attempt(invalidFields)
    }

    /// Whether "Save" must first ask who a changed asset return switch applies to.
    public var asksWhoAssetReturnAppliesTo: Bool {
        guardAssetReturnEnabled != (loaded.guardAssetReturnEnabled ?? false)
    }

    /// The question "Save" asks before a changed asset return switch is saved.
    public var assetReturnQuestion: (title: DisplayText, message: ComposedText) {
        (
            .key(.applyEmployeeAssetReturnTitle),
            .joined([
                .key(.applyEmployeeAssetReturnDesc), .verbatim("\n\n"),
                .key(.allEmployees), .verbatim(" — "), .key(.allEmployeesAssetReturnDesc), .verbatim("\n\n"),
                .key(.newEmployeesOnly), .verbatim(" — "), .key(.newEmployeesAssetReturnDesc),
            ])
        )
    }

    /// What "Save" sends. The two hidden fields go back as they were read.
    func draft(applyToAll: Bool) -> CommonSettingsDraft {
        var minutes: [String: Int] = [
            "lateCheckInTime": loaded.lateCheckInTime ?? 0,
            "earlyCheckOutTime": loaded.earlyCheckOutTime ?? 0,
        ]
        for field in CommonSettingField.allCases {
            minutes[field.rawValue] = NumericInputRule.number(in: value(of: field))
        }
        return CommonSettingsDraft(
            minutes: minutes,
            days: loaded.days ?? 0,
            applyTo: applyToAll ? 1 : 0,
            guardAssetReturnEnabled: guardAssetReturnEnabled,
            guardLeavePolicyVisible: guardLeavePolicyVisible
        )
    }

    /// Saves. `applyToAll` answers the asset return question and is false when nothing
    /// was asked. On success the screen closes.
    public func save(applyToAll: Bool = false) async {
        guard checkBeforeSaving() else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            try await settings.saveCommonSettings(draft(applyToAll: applyToAll && asksWhoAssetReturnAppliesTo))
            messages.showSuccess(.key(.settingUpdatedSuccessfully))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
