import Foundation
import Observation
import MahamCore

/// The parts of the leave policy form, in screen order.
public enum LeavePolicyFormField: Sendable, Hashable {
    case name
    case audience
    case yearType
    case startDate
    case leaveTypes
}

/// "Add Leave Policy" (Flutter `AddLeavePolicyView`): a policy's name, who it is for, its
/// leave year and, for a financial year, the year's first day, and its leave types. A
/// policy cannot be changed once created, so the screen says so above the form.
@MainActor
@Observable
public final class LeavePolicyFormModel {
    public static let audiences = LeavePolicyAudience.allCases
    public static let yearTypes = LeaveYearType.allCases

    public var policyName = ""
    public var audience: LeavePolicyAudience?
    public private(set) var yearType: LeaveYearType?
    /// The financial year's first day.
    public private(set) var startDate: Date?
    public private(set) var leaveTypes: [CompanyLeaveType] = []
    public private(set) var isSaving = false
    /// Set by a tap on "Add Leave Policy" while something is missing.
    public private(set) var check = FormCheck<LeavePolicyFormField>()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let policies: any CompanyLeavePolicyRepository
    @ObservationIgnored private let changes: LeavePolicyChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        policies: any CompanyLeavePolicyRepository,
        changes: LeavePolicyChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.policies = policies
        self.changes = changes
        self.timekeeper = timekeeper
    }

    public var mayOpen: Bool { session.access.allows(LeavePolicyRules.manage) }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Year

    /// Another year than a financial one has no first day.
    public func selectYearType(_ type: LeaveYearType) {
        yearType = type
        if type != .financial { startDate = nil }
    }

    public var asksStartDate: Bool { yearType == .financial }

    public func setStartDate(_ date: Date?) {
        startDate = date.map { clock.calendar.startOfDay(for: $0) }
    }

    /// `01/04/2026`, or nil before a day is chosen.
    public var startDateText: String? {
        startDate.map { clock.text($0, pattern: "dd/MM/yyyy") }
    }

    /// The year's last day, a year after the first less a day.
    public var endDateText: String? {
        guard let startDate,
              let nextYear = clock.calendar.date(byAdding: .year, value: 1, to: startDate),
              let end = clock.calendar.date(byAdding: .day, value: -1, to: nextYear)
        else { return nil }
        return clock.text(end, pattern: "dd/MM/yyyy")
    }

    /// The days the date picker offers, as the Flutter picker: 2000 to 2100.
    public var startDateRange: ClosedRange<Date> {
        let calendar = clock.calendar
        let first = calendar.date(from: DateComponents(year: 2000, month: 1, day: 1)) ?? .distantPast
        let last = calendar.date(from: DateComponents(year: 2100, month: 12, day: 31)) ?? .distantFuture
        return first...last
    }

    // MARK: Leave types

    public func addLeaveType(_ leaveType: CompanyLeaveType) {
        leaveTypes.append(leaveType)
    }

    public func removeLeaveType(id: String) {
        leaveTypes.removeAll { $0.id == id }
    }

    public func card(for leaveType: CompanyLeaveType) -> LeaveTypeCard {
        LeavePolicyDetailsModel.card(for: leaveType)
    }

    /// The day the start date field offers first: today, within the picker's years.
    public var suggestedStartDate: Date {
        let range = startDateRange
        return min(max(clock.calendar.startOfDay(for: clock.now()), range.lowerBound), range.upperBound)
    }

    // MARK: Saving

    /// The name as it is checked and sent: spaces around it would otherwise reach the
    /// server and make "Staff" and " Staff" two different policies.
    var trimmedPolicyName: String { InputValidator.dartTrimmed(policyName) }

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable while nothing is being sent; an unfinished form does not
    /// grey it.
    public var isSaveAvailable: Bool { mayOpen && !isSaving }

    private var invalidFields: [LeavePolicyFormField] {
        FormCheck<LeavePolicyFormField>.failing(
            (.name, trimmedPolicyName.isEmpty),
            (.audience, audience == nil),
            (.yearType, yearType == nil),
            (.startDate, yearType == .financial && startDate == nil),
            (.leaveTypes, leaveTypes.isEmpty)
        )
    }

    public var policyNameError: DisplayText? {
        trimmedPolicyName.isEmpty ? check.shows(.key(.errorExtraInputRequired)) : nil
    }

    public var audienceError: DisplayText? {
        audience == nil ? check.shows(.key(.selectAppliesTo)) : nil
    }

    public var yearTypeError: DisplayText? {
        yearType == nil ? check.shows(.key(.selectYearType)) : nil
    }

    public var startDateError: DisplayText? {
        asksStartDate && startDate == nil ? check.shows(.key(.pleaseSelectDate)) : nil
    }

    /// "No leave types added yet", said as a mistake once the button was tapped without
    /// one.
    public var leaveTypesError: DisplayText? {
        leaveTypes.isEmpty ? check.shows(.key(.noLeaveTypesAddedYet)) : nil
    }

    /// The first day as the Flutter form sends it: midnight with no zone.
    var financialYearStart: String? {
        guard yearType == .financial, let startDate else { return nil }
        let parts = clock.calendar.dateComponents([.year, .month, .day], from: startDate)
        return String(format: "%04d-%02d-%02dT00:00:00.000", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    /// Checks that the company has no policy of this year for the audience yet, then adds
    /// the policy. On success the screen closes.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields), let yearType, let audience else { return }
        isSaving = true
        defer { isSaving = false }
        guard await policies.canAddPolicy(yearType: yearType, audience: audience) else {
            messages.show(.key(yearType.alreadyExistsMessage), kind: .error)
            return
        }
        let draft = CompanyLeavePolicyDraft(
            policyName: trimmedPolicyName,
            yearType: yearType,
            audience: audience,
            financialYearStart: financialYearStart,
            leaveTypes: leaveTypes.map { $0.draft() }
        )
        do {
            try await policies.addPolicy(draft)
            messages.showSuccess(.key(.leavePolicySavedSuccess))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
