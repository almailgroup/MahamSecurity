import Foundation
import Observation
import MahamCore

/// One notice rule of the leave type form, as typed.
public struct LeaveNoticeRuleInput: Sendable, Hashable, Identifiable {
    public let id: UUID
    public var leaveDays: String
    public var applyBeforeDays: String

    public init(id: UUID = UUID(), leaveDays: String = "", applyBeforeDays: String = "") {
        self.id = id
        self.leaveDays = leaveDays
        self.applyBeforeDays = applyBeforeDays
    }

    /// What the rule's card says under it: the rule in words once both days are typed.
    public var preview: DisplayText {
        let days = leaveDays.trimmingCharacters(in: .whitespacesAndNewlines)
        let notice = applyBeforeDays.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !days.isEmpty, !notice.isEmpty else { return .key(.enterNoticeRulePrompt) }
        return .key(.noticeRulePreviewText, [days, notice])
    }
}

/// "Add Leave Type" and "Edit Leave Type" (Flutter `AddLeaveTypeScreen`): a type's name,
/// code, pay, days and rules. It hands the finished type back; the policy form keeps it and
/// the policy's details screen saves it.
@MainActor
@Observable
public final class LeaveTypeFormModel {
    /// The longest leave code the field takes.
    public static let codeLimit = 6

    public let isEditing: Bool
    public private(set) var name: String
    public private(set) var code: String
    public var isPaid: Bool
    public private(set) var daysPerYear: String
    public private(set) var eligibleAfterDays: String
    public private(set) var carryForwardDays: String
    public var medicalDocumentRequired: Bool
    public var advanceNoticeRequired: Bool
    public private(set) var rules: [LeaveNoticeRuleInput]
    /// The messages show once "Add Type" or "Save Type" was tapped.
    public private(set) var check = FormCheck<Field>()

    /// The form's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case name, daysPerYear
    }

    @ObservationIgnored private let original: CompanyLeaveType?

    /// - Parameter leaveType: the type to change; nil for a new one.
    public init(leaveType: CompanyLeaveType? = nil) {
        original = leaveType
        isEditing = leaveType != nil
        name = leaveType?.name ?? ""
        code = leaveType?.code ?? ""
        isPaid = leaveType?.isPaid ?? true
        daysPerYear = String(leaveType?.daysPerYear ?? 0)
        eligibleAfterDays = String(leaveType?.eligibleAfterDays ?? 0)
        carryForwardDays = String(leaveType?.carryForwardDays ?? 0)
        medicalDocumentRequired = leaveType?.medicalDocumentRequired ?? false
        advanceNoticeRequired = leaveType?.advanceNoticeRequired ?? false
        let stored = leaveType?.noticeRules ?? []
        rules = stored.isEmpty
            ? [LeaveNoticeRuleInput()]
            : stored.map { LeaveNoticeRuleInput(leaveDays: MyLeavePolicyModel.number($0.leaveDays), applyBeforeDays: String($0.applyBeforeDays)) }
    }

    public var title: LKey { isEditing ? .editLeaveType : .addLeaveType }

    public var submitTitle: LKey { isEditing ? .saveType : .addType }

    // MARK: Text

    /// Takes English letters and spaces, as the Flutter field does.
    public func setName(_ text: String) {
        name = String(text.filter { ($0.isLetter && $0.isASCII) || $0 == " " })
    }

    /// Takes up to six English letters.
    public func setCode(_ text: String) {
        code = String(text.filter { $0.isLetter && $0.isASCII }.prefix(Self.codeLimit))
    }

    // MARK: Numbers

    public func setDaysPerYear(_ text: String) { daysPerYear = InputFilter.digits(text) }

    public func setEligibleAfterDays(_ text: String) { eligibleAfterDays = InputFilter.digits(text) }

    public func setCarryForwardDays(_ text: String) { carryForwardDays = InputFilter.digits(text) }

    // MARK: Notice rules

    public func setRuleLeaveDays(_ text: String, id: UUID) {
        guard let index = rules.firstIndex(where: { $0.id == id }) else { return }
        rules[index].leaveDays = InputFilter.digits(text)
    }

    public func setRuleApplyBeforeDays(_ text: String, id: UUID) {
        guard let index = rules.firstIndex(where: { $0.id == id }) else { return }
        rules[index].applyBeforeDays = InputFilter.digits(text)
    }

    public func addRule() {
        rules.append(LeaveNoticeRuleInput())
    }

    /// Takes a rule off; the last one stays.
    public var canRemoveRules: Bool { rules.count > 1 }

    public func removeRule(id: UUID) {
        guard canRemoveRules else { return }
        rules.removeAll { $0.id == id }
    }

    // MARK: Messages

    public var nameError: DisplayText? {
        check.shows(isNameMissing ? DisplayText.key(.required) : nil)
    }

    public var daysError: DisplayText? {
        check.shows(areDaysMissing ? DisplayText.key(.enterValidDays) : nil)
    }

    private var isNameMissing: Bool { trimmed(name).isEmpty }

    private var areDaysMissing: Bool { (Int(trimmed(daysPerYear)) ?? 0) <= 0 }

    // MARK: Submitting

    /// The finished type, or nil with the messages shown when the name or the days are
    /// missing. Notice rules count only while notice is required, and only whole ones.
    public func submit() -> CompanyLeaveType? {
        guard check.attempt(FormCheck.failing((.name, isNameMissing), (.daysPerYear, areDaysMissing))) else { return nil }
        let name = trimmed(name)
        guard !name.isEmpty, let days = Int(trimmed(daysPerYear)), days > 0 else { return nil }
        let noticeRules: [LeaveNoticeRule] = advanceNoticeRequired
            ? rules.compactMap { rule in
                guard let leaveDays = Int(trimmed(rule.leaveDays)), let before = Int(trimmed(rule.applyBeforeDays)) else { return nil }
                return LeaveNoticeRule(leaveDays: Double(leaveDays), applyBeforeDays: before)
            }
            : []
        return CompanyLeaveType(
            id: original?.id ?? UUID().uuidString,
            name: name,
            code: trimmed(code).uppercased(),
            isActive: original?.isActive ?? true,
            isPaid: isPaid,
            eligibleAfterDays: Int(trimmed(eligibleAfterDays)) ?? 0,
            daysPerYear: days,
            carryForwardDays: Int(trimmed(carryForwardDays)) ?? 0,
            medicalDocumentRequired: medicalDocumentRequired,
            advanceNoticeRequired: advanceNoticeRequired,
            noticeRules: noticeRules
        )
    }

    private func trimmed(_ text: String) -> String {
        InputValidator.dartTrimmed(text)
    }
}

extension CompanyLeaveType {
    /// The type as the server takes it; `storedID` names a type that is saved already.
    func draft(storedID: String? = nil) -> CompanyLeaveTypeDraft {
        CompanyLeaveTypeDraft(
            id: storedID,
            name: name,
            code: code,
            isPaid: isPaid,
            eligibleAfterDays: eligibleAfterDays,
            daysPerYear: daysPerYear,
            carryForwardDays: carryForwardDays,
            medicalDocumentRequired: medicalDocumentRequired,
            advanceNoticeRequired: advanceNoticeRequired,
            noticeRules: noticeRules
        )
    }

    /// Whether anything the server keeps differs, the status aside.
    func hasSameDetails(as other: CompanyLeaveType) -> Bool {
        name == other.name && code == other.code && isPaid == other.isPaid
            && eligibleAfterDays == other.eligibleAfterDays && daysPerYear == other.daysPerYear
            && carryForwardDays == other.carryForwardDays && medicalDocumentRequired == other.medicalDocumentRequired
            && advanceNoticeRequired == other.advanceNoticeRequired && noticeRules == other.noticeRules
    }
}
