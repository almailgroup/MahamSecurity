import Foundation
import Observation
import MahamCore

/// Who may do what with instructions, and the rules of the instruction form. The server
/// checks the same keys (`instructionRouter`): every call needs `instruction_list`, and
/// each action its own key. A site supervisor reads the instructions of their sites.
public enum InstructionRules {
    public static let list = AccessRule.managers(.key(.instructionList))
    /// The add button needs the list key as well, as the server does.
    public static let add = AccessRule.company(.all([.instructionList, .instructionAdd]))
    /// The form itself (Flutter `PermissionGuard`).
    public static let addForm = AccessRule.company(.key(.instructionAdd))
    public static let update = AccessRule.company(.key(.instructionUpdate))
    public static let delete = AccessRule.company(.key(.instructionDelete))

    /// The title takes at least one letter (Flutter) and at most 255 characters, the
    /// server's limit.
    public nonisolated static let titleRule = ExtraInputRule(minLength: 2, maxLength: 255, requiresLetter: true)
    /// Measured on the plain text of the rich text (Flutter `ExtraInput.dirty(minLength: 10)`).
    public nonisolated static let descriptionRule = ExtraInputRule(minLength: 10, maxLength: 500)
}

/// Tells the instruction lists that an instruction was saved on the form above them.
@MainActor
@Observable
public final class InstructionChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What the instruction form is opened for.
public enum InstructionFormArguments: Sendable, Hashable {
    case add
    case edit(Instruction)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}
