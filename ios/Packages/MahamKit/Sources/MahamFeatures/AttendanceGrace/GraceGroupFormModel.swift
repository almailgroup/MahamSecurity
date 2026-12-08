import Foundation
import Observation
import MahamCore

/// The group form's fields that can be wrong, top to bottom.
public enum GraceGroupField: Hashable, Sendable {
    case name, details
}

/// Creating or renaming a group (Flutter `_GroupFormSheet`): a name, which is required, and
/// a description, both sent trimmed and within the server's limits.
@MainActor
@Observable
public final class GraceGroupFormModel {
    /// The server's limits, on the trimmed texts.
    public nonisolated static let nameMaxLength = 100
    public nonisolated static let descriptionMaxLength = 500

    /// The group being changed; nil for a new one.
    public let group: GraceGroup?
    public let workforce: GraceWorkforce
    public private(set) var isSaving = false
    public var details: String

    private var nameText: String
    private var hasEditedName = false
    /// Shows the name's message once "Save" is tapped.
    public private(set) var check = FormCheck<GraceGroupField>()

    @ObservationIgnored private let owner: AttendanceGraceSettingsModel

    init(group: GraceGroup?, owner: AttendanceGraceSettingsModel) {
        self.group = group
        self.owner = owner
        self.workforce = owner.workforce
        self.nameText = group?.name ?? ""
        self.details = group?.description ?? ""
    }

    public var title: LKey {
        let supervisors = workforce == .siteSupervisors
        if group == nil {
            return supervisors ? .graceCreateGroupSiteSupervisor : .graceCreateGroupTitle
        }
        return supervisors ? .graceEditGroupTitleSiteSupervisor : .graceEditGroupTitle
    }

    public var name: String {
        get { nameText }
        set {
            guard newValue != nameText else { return }
            nameText = newValue
            hasEditedName = true
        }
    }

    /// A name of spaces alone counts as none.
    public var nameError: DisplayText? {
        check.shows(nameFailure, early: hasEditedName)
    }

    private var nameFailure: DisplayText? {
        if trimmedName.isEmpty { return .key(.graceNameRequired) }
        return Self.lengthError(trimmedName, limit: Self.nameMaxLength)
    }

    /// The description is optional; only its length is checked, as soon as it is too long.
    public var detailsError: DisplayText? {
        Self.lengthError(trimmedDetails, limit: Self.descriptionMaxLength)
    }

    var trimmedName: String { InputValidator.dartTrimmed(nameText) }

    var trimmedDetails: String { InputValidator.dartTrimmed(details) }

    /// Counted in UTF-16 code units, as the server's JavaScript counts.
    nonisolated static func lengthError(_ text: String, limit: Int) -> DisplayText? {
        text.utf16.count > limit ? .key(.maximumMaxlengthCharactersOnlyAllowed, [String(limit)]) : nil
    }

    public var canSave: Bool { owner.canUpdate && !isSaving }

    /// True when the form may close.
    public func save() async -> Bool {
        guard canSave else { return false }
        let name = trimmedName
        guard check.attempt(FormCheck.failing((.name, nameFailure != nil), (.details, detailsError != nil))) else { return false }
        isSaving = true
        defer { isSaving = false }
        return await owner.saveGroup(id: group?.id, name: name, description: trimmedDetails)
    }
}
