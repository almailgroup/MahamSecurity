import Foundation
import Observation
import MahamCore

/// Creating or renaming a group (Flutter `_GroupFormSheet`): a name, which is required, and
/// a description, both sent trimmed.
@MainActor
@Observable
public final class GraceGroupFormModel {
    /// The group being changed; nil for a new one.
    public let group: GraceGroup?
    public let workforce: GraceWorkforce
    public private(set) var isSaving = false
    public var details: String

    private var nameText: String
    private var hasEditedName = false
    private var hasTriedSaving = false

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
        guard hasEditedName || hasTriedSaving else { return nil }
        return trimmedName.isEmpty ? .key(.graceNameRequired) : nil
    }

    var trimmedName: String { InputValidator.dartTrimmed(nameText) }

    public var canSave: Bool { owner.canUpdate && !isSaving }

    /// True when the form may close.
    public func save() async -> Bool {
        guard canSave else { return false }
        hasTriedSaving = true
        let name = trimmedName
        guard !name.isEmpty else { return false }
        isSaving = true
        defer { isSaving = false }
        return await owner.saveGroup(id: group?.id, name: name, description: InputValidator.dartTrimmed(details))
    }
}
