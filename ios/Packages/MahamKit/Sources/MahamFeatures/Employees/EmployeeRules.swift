import Foundation
import MahamCore

/// Who may do what with employees and employee types, and the rules of their forms. The
/// permission keys are the Flutter app's (`guard_list_view.dart`,
/// `create_guard_type_view.dart`); the field rules are the server's
/// (`guardTypeValidator.ts`) where the two differ.
public enum EmployeeRules {
    // MARK: Employees

    /// The list: the owner, a site supervisor (their sites only), staff with `employee_list`.
    public static let list = AccessRule.managers(.key(.employeeList))
    /// An employee's details: staff need `employee_view`.
    public static let view = AccessRule.managers(.key(.employeeView))
    /// The add button: staff need `employee_list` and `employee_add`.
    public static let add = AccessRule.company(.all([.employeeList, .employeeAdd]))
    /// The add form itself (Flutter `PermissionGuard` with `employee_add`).
    public static let addForm = AccessRule.company(.key(.employeeAdd))
    /// Edit and the status switch: staff need `employee_update`.
    public static let update = AccessRule.company(.key(.employeeUpdate))
    public static let delete = AccessRule.company(.key(.employeeDelete))
    /// Setting an employee's password: staff need `supervisor_employee_changes_password`.
    public static let changePassword = AccessRule.company(.key(.supervisorEmployeeChangesPassword))
    /// Assigning a peer verification for an employee: staff need `peer_verification_add`.
    public static let assignPeerVerification = AccessRule.company(.key(.peerVerificationAdd))
    /// Telling an employee about expired documents: staff need `expire_document_notification`.
    public static let documentNotification = AccessRule.company(.key(.expireDocumentNotification))
    /// Sending a selfie reminder from the list: staff need `missed_selfie_send`. A site
    /// supervisor may send reminders elsewhere, but not from this list.
    public static let selfieReminder = AccessRule.company(.key(.missedSelfieSend))

    // MARK: Employee types

    public static let typeList = AccessRule.company(.key(.employeeTypeList))
    public static let typeAdd = AccessRule.company(.all([.employeeTypeList, .employeeTypeAdd]))
    /// Renaming, and switching a type on or off: the server asks `employee_type_update`
    /// for both.
    public static let typeUpdate = AccessRule.company(.key(.employeeTypeUpdate))
    public static let typeDelete = AccessRule.company(.key(.employeeTypeDelete))

    // MARK: Files

    /// Up to six files of 30 MB, pictures or PDF (Flutter `_maxGuardDocuments`).
    public static let documents = FilePickRules(extensions: FilePickRules.imagesAndPDF, maxCount: 6, maxMegabytes: 30)

    // MARK: Limits

    /// The notes field stops here (Flutter `maxLength: 250`).
    public static let notesLimit = 250
    /// The server takes at most five days off a week.
    public static let maxWeekOffDays = 5
    public static let addressLimit = 255
    public static let employeeNumberLimit = 30
    public static let typeTitleRange = 5...50
    public static let maxAllocatedDays: Double = 365

    // MARK: Field rules

    /// Required; 2 to 50 letters of any alphabet with spaces.
    public static func nameError(_ raw: String) -> DisplayText? {
        if InputValidator.dartTrimmed(raw).isEmpty { return .key(.errorExtraInputRequired) }
        return ProfileRules.nameError(raw)
    }

    /// Optional; checked once something is typed.
    public static func emailError(_ raw: String) -> DisplayText? {
        ProfileRules.emailError(raw)
    }

    /// Optional; once typed, the national number must have the country's length.
    public static func mobileError(_ number: String, country: Country) -> DisplayText? {
        guard !number.isEmpty else { return nil }
        return InputValidator.mobile(number, phoneRule: country.phoneRule) == nil ? nil : .key(.errorMobileInvalidFormat)
    }

    /// The server's rule for a password it sets: 8 to 20 characters with a lower-case
    /// letter, an upper-case letter, a digit and a character that is neither.
    public static func passwordFailure(_ value: String) -> NewPasswordFailure? {
        if value.isEmpty { return .required }
        let scalars = value.unicodeScalars
        let length = value.utf16.count
        let isValid = (8...InputLimits.passwordMaxLength).contains(length)
            && scalars.contains { ("a"..."z").contains($0) }
            && scalars.contains { ("A"..."Z").contains($0) }
            && scalars.contains { ("0"..."9").contains($0) }
            && scalars.contains { !(("a"..."z").contains($0) || ("A"..."Z").contains($0) || ("0"..."9").contains($0)) }
        return isValid ? nil : .invalidPattern
    }

    /// The employee number: 1 to 30 letters, digits or hyphens. Required on a change, as
    /// the server asks; a new employee without one gets a number from the server.
    public static func employeeNumberError(_ raw: String, isRequired: Bool) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        if value.isEmpty { return isRequired ? .key(.errorExtraInputRequired) : nil }
        if value.utf16.count > employeeNumberLimit {
            return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(employeeNumberLimit)])
        }
        let isValid = value.unicodeScalars.allSatisfy { scalar in
            ("a"..."z").contains(scalar) || ("A"..."Z").contains(scalar) || ("0"..."9").contains(scalar) || scalar == "-"
        }
        return isValid ? nil : .key(.supervisorNumberFormat)
    }

    /// The permanent address line: required, 2 to 255 characters.
    public static func addressError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        if value.isEmpty { return .key(.errorExtraInputRequired) }
        if value.utf16.count < 2 { return .key(.minimumMinlengthCharactersRequired, ["2"]) }
        return value.utf16.count > addressLimit ? .key(.maximumMaxlengthCharactersOnlyAllowed, [String(addressLimit)]) : nil
    }

    /// Optional; at least two characters once something is typed.
    public static func notesError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        return value.utf16.count < 2 ? .key(.minimumMinlengthCharactersRequired, ["2"]) : nil
    }

    /// An employee type's name: 5 to 50 letters of any alphabet and spaces, counted
    /// without the spaces around it.
    public static func typeTitleError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        let length = value.utf16.count
        if length < typeTitleRange.lowerBound {
            return .key(.minimumMinlengthCharactersRequired, [String(typeTitleRange.lowerBound)])
        }
        if length > typeTitleRange.upperBound {
            return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(typeTitleRange.upperBound)])
        }
        return nil
    }

    public static func isValidTypeTitle(_ raw: String) -> Bool {
        let value = InputValidator.dartTrimmed(raw)
        return !value.isEmpty && typeTitleError(value) == nil
    }

    /// What the type field keeps of typed text: letters and combining marks of any
    /// alphabet, and spaces, at most fifty.
    public static func typeTitleInput(_ text: String) -> String {
        var kept = String.UnicodeScalarView()
        for scalar in text.unicodeScalars {
            let properties = scalar.properties
            let isMark = properties.generalCategory == .nonspacingMark
                || properties.generalCategory == .spacingMark
                || properties.generalCategory == .enclosingMark
            if properties.isAlphabetic || isMark || scalar == " " {
                kept.append(scalar)
            }
        }
        return String(String(kept).prefix(typeTitleRange.upperBound))
    }

    /// Letters and digits, in capitals, at most twenty (Flutter passport field).
    public static func passportInput(_ text: String) -> String {
        String(text.filter { $0.isASCII && ($0.isLetter || $0.isNumber) }.uppercased().prefix(20))
    }

    /// Letters, digits and hyphens, in capitals, at most thirty: what the server takes.
    public static func drivingLicenceInput(_ text: String) -> String {
        String(text.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }.uppercased().prefix(30))
    }

    /// Letters, digits and hyphens, at most thirty.
    public static func employeeNumberInput(_ text: String) -> String {
        String(text.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }.prefix(employeeNumberLimit))
    }

    /// Days typed for a leave type: digits and one point.
    public static func daysInput(_ text: String) -> String {
        var result = ""
        var hasPoint = false
        for character in text {
            if character.isASCIIDigit {
                result.append(character)
            } else if character == ".", !hasPoint {
                hasPoint = true
                result.append(character)
            }
        }
        return String(result.prefix(6))
    }
}
