import Foundation

/// A picker with a single option asks nothing: the option is chosen as the options load,
/// and the field reads as fixed text with nothing to open. With two or more options the
/// picker is unchanged.
public enum OnlyChoice {
    /// What a field holds once its options have loaded: what was chosen already, else the
    /// only option when there is exactly one, else nothing.
    public static func pick<Option>(_ options: [Option], current: Option?) -> Option? {
        if let current { return current }
        return options.count == 1 ? options[0] : nil
    }

    /// True when the field is shown as fixed text: there is one option and it is the one
    /// chosen. A stored value that is no longer on offer keeps its picker, so it can be
    /// changed.
    public static func isFixed<ID: Equatable>(_ options: [ID], chosen: ID?) -> Bool {
        options.count == 1 && options.first == chosen
    }
}
