import Foundation

/// The "show all errors" switch of a form whose main button stays tappable.
///
/// A grey button that does nothing tells a guard nothing. So the main button of a form
/// ("Create", "Save", "Apply", "Submit", "Send") stays tappable while the form is
/// unfinished, and a tap on it shows what is missing: every missing or wrong field shows
/// its message under the field, the screen scrolls to the first one and the phone gives a
/// warning tap. Nothing is sent. Once every field passes, the tap sends the form.
///
/// A button stays disabled only while the person may not act (no permission) or while
/// something loads or is sent.
///
/// ```swift
/// public enum Field: Hashable, Sendable { case title, site }
/// public private(set) var check = FormCheck<Field>()
///
/// public var titleError: DisplayText? { check.shows(titleFailure, early: isTitleEdited) }
///
/// public func save() async {
///     guard !isSaving, check.attempt(FormCheck.failing((.title, titleFailure != nil), (.site, site == nil))) else { return }
///     ...
/// }
/// ```
///
/// The screen marks each field with `formField(_:)` and reacts to `incompleteTap` with
/// `formCheckFeedback(_:)`, which scrolls and plays the haptic.
public struct FormCheck<Field: Hashable & Sendable>: Sendable, Equatable {
    /// One tap on the main button while the form was unfinished.
    public struct IncompleteTap: Sendable, Hashable {
        /// Counts the taps, so that a second tap on the same field still scrolls and is
        /// felt.
        public let number: Int
        /// The first field, top to bottom, that still needs something.
        public let firstInvalidField: Field
    }

    /// True from the first tap on the main button: from then on every field that fails
    /// shows its message, and keeps showing it until it passes.
    public private(set) var showsAllErrors: Bool = false
    /// The last tap on the unfinished form; nil until there is one.
    public private(set) var incompleteTap: IncompleteTap?

    public init() {}

    /// The field the screen scrolls to after the last tap on the unfinished form.
    public var firstInvalidField: Field? {
        incompleteTap?.firstInvalidField
    }

    /// The main button's tap.
    ///
    /// - Parameter invalidFields: the fields that fail now, in the order they appear on
    ///   the screen, top to bottom.
    /// - Returns: true when nothing fails and the form may be sent; false after it has
    ///   asked for every error to show.
    @discardableResult
    public mutating func attempt(_ invalidFields: [Field]) -> Bool {
        showsAllErrors = true
        guard let first = invalidFields.first else { return true }
        incompleteTap = IncompleteTap(number: (incompleteTap?.number ?? 0) + 1, firstInvalidField: first)
        return false
    }

    /// A field's message as the screen shows it: once the main button was tapped, or
    /// earlier when the field shows its own message as it is edited (`early`).
    public func shows<Message>(_ message: Message?, early: Bool = false) -> Message? {
        showsAllErrors || early ? message : nil
    }

    /// Back to a fresh form: no message shows until the next tap.
    public mutating func reset() {
        showsAllErrors = false
        incompleteTap = nil
    }

    /// The fields that fail, in the order given.
    ///
    /// ```swift
    /// FormCheck.failing((.title, title.isEmpty), (.site, site == nil))
    /// ```
    public static func failing(_ checks: (Field, Bool)...) -> [Field] {
        checks.compactMap { (check: (Field, Bool)) -> Field? in check.1 ? check.0 : nil }
    }
}
