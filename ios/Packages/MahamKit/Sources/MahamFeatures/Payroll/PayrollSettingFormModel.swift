import Foundation
import Observation
import MahamCore

/// The text fields of the wage form, in the Flutter form's order.
/// The parts of the wages form, in screen order: where an unfinished "Update" scrolls to.
public enum PayrollSettingFormPart: Sendable, Hashable {
    case effectiveMonth
    case field(PayrollSettingField)
}

public enum PayrollSettingField: String, Sendable, Hashable, CaseIterable, Identifiable {
    case basicWage
    case grossWage
    case netWage
    case accountNumber
    case accountHolderName
    case bankName
    case swiftCode

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .basicWage: return .basicWageTitle
        case .grossWage: return .grossWageTitle
        case .netWage: return .netWageTitle
        case .accountNumber: return .bankAccountNumber
        case .accountHolderName: return .bankAccountHolderName
        case .bankName: return .bankNameTitle
        case .swiftCode: return .swiftCode
        }
    }

    public var hint: LKey {
        switch self {
        case .basicWage: return .pleaseEnterBasicWage
        case .grossWage: return .pleaseEnterGrossWage
        case .netWage: return .pleaseEnterNetWage
        case .accountNumber: return .pleaseEnterBankAccountNumber
        case .accountHolderName: return .pleaseEnterAccountHolderName
        case .bankName: return .pleaseEnterBankName
        case .swiftCode: return .pleaseEnterSwiftCode
        }
    }

    public var isWage: Bool {
        self == .basicWage || self == .grossWage || self == .netWage
    }

    /// Wages take a number pad; the account number only digits.
    public var isNumeric: Bool { isWage || self == .accountNumber }

    /// The wages take at most eight characters, as in the Flutter form.
    public var maxLength: Int? { isWage ? PayrollSettingFormModel.wageMaxLength : nil }

    /// The rule once the field was typed in (Flutter `ExtraInput.dirty`).
    var typedRule: ExtraInputRule {
        switch self {
        case .basicWage, .grossWage, .netWage: return ExtraInputRule(minLength: 1)
        case .accountNumber: return ExtraInputRule(minLength: 16)
        case .accountHolderName, .bankName: return ExtraInputRule()
        case .swiftCode: return ExtraInputRule(minLength: 8)
        }
    }

    /// The rule of the value the form opened with (Flutter `ExtraInput.pure`).
    var untouchedRule: ExtraInputRule {
        isWage ? ExtraInputRule(minLength: 1, maxLength: 10_000) : .untouched
    }
}

/// "Edit Payroll" (Flutter `AddPayrollScreen` in edit mode): the month the wages take
/// effect from, the basic, gross and net wage, and the bank account the salary is paid
/// into. The person stays as they are. Saving without a change goes back as a success,
/// as the Flutter form does.
@MainActor
@Observable
public final class PayrollSettingFormModel {
    nonisolated static let wageMaxLength = 8
    /// The last month the picker offers.
    nonisolated static let lastYear = 2100

    public let setting: PayrollSetting
    public let workforce: Workforce
    /// `yyyy-MM`.
    public private(set) var effectiveMonth: String
    public private(set) var isSaving = false
    /// Set by a tap on "Update" while a field is missing or wrong.
    public private(set) var check = FormCheck<PayrollSettingFormPart>()
    private var texts: [PayrollSettingField: String]
    private var touched: Set<PayrollSettingField> = []

    @ObservationIgnored private let initialTexts: [PayrollSettingField: String]
    @ObservationIgnored private let initialMonth: String
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        setting: PayrollSetting,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        payroll: any PayrollRepository,
        changes: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.setting = setting
        self.workforce = Workforce.payroll(userType: setting.employeeUserType)
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.payroll = payroll
        self.changes = changes
        self.timekeeper = timekeeper
        let bank = setting.bank
        let texts: [PayrollSettingField: String] = [
            .basicWage: setting.basicWage.map(PayrollAmountText.amount) ?? "",
            .grossWage: setting.grossWage.map(PayrollAmountText.amount) ?? "",
            .netWage: setting.netWage.map(PayrollAmountText.amount) ?? "",
            .accountNumber: bank?.accountNumber ?? "",
            .accountHolderName: bank?.accountHolderName ?? "",
            .bankName: bank?.bankName ?? "",
            .swiftCode: bank?.swiftCode ?? "",
        ]
        self.texts = texts
        self.initialTexts = texts
        let month = setting.effectiveMonth ?? ""
        self.effectiveMonth = month
        self.initialMonth = month
    }

    // MARK: What the form is

    public var canUse: Bool { session.access.allows(PayrollRules.update) }

    /// "Employee" or "Site Supervisor".
    public var personTitle: LKey { workforce.personTitle }

    public var personName: String { EmployeeText.filled(setting.person?.name) ?? "" }

    // MARK: Fields

    public func text(_ field: PayrollSettingField) -> String {
        texts[field] ?? ""
    }

    /// Takes what was typed, kept to what the field accepts.
    public func setText(_ text: String, for field: PayrollSettingField) {
        let filtered = Self.filter(text, for: field)
        guard filtered != texts[field] else { return }
        texts[field] = filtered
        touched.insert(field)
    }

    nonisolated static func filter(_ text: String, for field: PayrollSettingField) -> String {
        switch field {
        case .basicWage, .grossWage, .netWage:
            return String(decimalNumber(text).prefix(wageMaxLength))
        case .accountNumber:
            return InputFilter.digits(text)
        case .accountHolderName, .bankName, .swiftCode:
            return text
        }
    }

    /// Digits with at most one decimal point and two decimals.
    nonisolated static func decimalNumber(_ text: String) -> String {
        var result = ""
        var hasPoint = false
        var decimals = 0
        for character in text {
            if character == "." || character == "," {
                guard !hasPoint else { continue }
                hasPoint = true
                result.append(".")
            } else if character.isASCII, character.isNumber {
                if hasPoint {
                    guard decimals < 2 else { continue }
                    decimals += 1
                }
                result.append(character)
            }
        }
        return result
    }

    private func rule(for field: PayrollSettingField) -> ExtraInputRule {
        touched.contains(field) ? field.typedRule : field.untouchedRule
    }

    /// The message under a field, once it was typed in or "Update" was tapped.
    public func error(for field: PayrollSettingField) -> DisplayText? {
        if touched.contains(field) {
            return problem(of: field, under: field.typedRule)
        }
        return check.shows(problem(of: field, under: field.untouchedRule))
    }

    /// The rule's message; the account holder's name must also be a person's name, also
    /// when it is the stored one sent again.
    private func problem(of field: PayrollSettingField, under rule: ExtraInputRule) -> DisplayText? {
        if let message = rule.error(for: text(field)) { return message }
        return field == .accountHolderName ? PayrollRules.accountHolderNameError(text(field)) : nil
    }

    // MARK: Effective month

    /// The first month that can be chosen: the current one in the company's zone.
    public var firstMonth: (month: Int, year: Int) {
        let clock = session.companyClock(now: timekeeper.now)
        return clock.monthAndYear(of: clock.now())
    }

    /// The years the picker offers, from the current one.
    public var years: [Int] {
        Array(firstMonth.year...Self.lastYear)
    }

    /// The months of a year the picker offers: none before the current month.
    public func months(in year: Int) -> [Int] {
        let first = firstMonth
        if year < first.year { return [] }
        return Array((year == first.year ? first.month : 1)...12)
    }

    /// The month the picker opens on: the chosen one, unless it is already past.
    public var pickerStart: (month: Int, year: Int) {
        let first = firstMonth
        guard let chosen = Self.parseMonth(effectiveMonth) else { return first }
        if chosen.year < first.year || (chosen.year == first.year && chosen.month < first.month) { return first }
        return chosen
    }

    public var effectiveMonthParts: (month: Int, year: Int)? {
        Self.parseMonth(effectiveMonth)
    }

    public func selectEffectiveMonth(month: Int, year: Int) {
        guard months(in: year).contains(month) else { return }
        effectiveMonth = Self.monthValue(month: month, year: year)
    }

    nonisolated static func parseMonth(_ value: String) -> (month: Int, year: Int)? {
        let parts = value.split(separator: "-")
        guard parts.count == 2, let year = Int(parts[0]), let month = Int(parts[1]), (1...12).contains(month) else { return nil }
        return (month, year)
    }

    nonisolated static func monthValue(month: Int, year: Int) -> String {
        String(format: "%04d-%02d", year, month)
    }

    // MARK: Saving

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidParts.isEmpty
    }

    /// "Update" is tappable: a setting of a known person that is not being sent. An
    /// unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && !isSaving && setting.personID != nil
    }

    /// Under the effective month once "Update" was tapped without one.
    public var effectiveMonthError: DisplayText? {
        effectiveMonth.isEmpty ? check.shows(.key(.selectEffectiveDate)) : nil
    }

    private var invalidParts: [PayrollSettingFormPart] {
        let fields = PayrollSettingField.allCases.filter { (field: PayrollSettingField) in
            problem(of: field, under: rule(for: field)) != nil
        }
        return (effectiveMonth.isEmpty ? [PayrollSettingFormPart.effectiveMonth] : [])
            + fields.map { (field: PayrollSettingField) in PayrollSettingFormPart.field(field) }
    }

    /// Whether anything differs from what the form opened with.
    public var hasChanges: Bool {
        effectiveMonth != initialMonth || PayrollSettingField.allCases.contains { text($0) != initialTexts[$0] ?? "" }
    }

    /// Sends the settings. On success the screen goes back to the list, which loads again.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidParts) else { return }
        guard hasChanges else {
            messages.showSuccess(.key(.payrollUpdatedSuccessfully))
            navigation.pop()
            return
        }
        guard let update else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            try await payroll.updateSetting(update)
            messages.showSuccess(.key(.payrollUpdatedSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    var update: PayrollSettingUpdate? {
        guard let personID = setting.personID else { return nil }
        func trimmed(_ field: PayrollSettingField) -> String {
            text(field).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        return PayrollSettingUpdate(
            settingID: setting.id,
            personID: personID,
            basicWage: Double(trimmed(.basicWage)) ?? 0,
            grossWage: Double(trimmed(.grossWage)) ?? 0,
            netWage: Double(trimmed(.netWage)) ?? 0,
            effectiveMonth: effectiveMonth.trimmingCharacters(in: .whitespacesAndNewlines),
            accountNumber: trimmed(.accountNumber),
            accountHolderName: trimmed(.accountHolderName),
            bankName: trimmed(.bankName),
            swiftCode: trimmed(.swiftCode)
        )
    }
}
