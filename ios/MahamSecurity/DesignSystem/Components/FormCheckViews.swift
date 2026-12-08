import MahamFeatures
import SwiftUI

extension View {
    /// What a form does when its main button is tapped while something is missing
    /// (`FormCheck`): it scrolls to the first missing or wrong field and the phone gives a
    /// warning tap. Every field's message shows at the same time, from the model.
    ///
    /// Put it on the form's scrolling container (`MahamScreen`, a `ScrollView`) or on the
    /// content of a `MahamSheet`, and mark each field with `formField(_:)`. The main button
    /// stays tappable: `BottomActionButton` without `isEnabled`, or a `MahamButton` that is
    /// disabled only while the person may not act or while the form is being sent.
    ///
    /// ```swift
    /// MahamScreen {
    ///     MahamTextField(localizer(.title), text: title, error: localizer.text(model.titleError))
    ///         .formField(SiteFormModel.Field.title)
    /// }
    /// .formCheckFeedback(model.check)
    /// .safeAreaInset(edge: .bottom) {
    ///     BottomActionButton(title: localizer(.save), systemImage: "checkmark", isLoading: model.isSaving) {
    ///         Task { await model.save() }
    ///     }
    /// }
    /// ```
    func formCheckFeedback<Field: Hashable & Sendable>(_ check: FormCheck<Field>) -> some View {
        modifier(FormCheckFeedback<Field>(tap: check.incompleteTap))
    }

    /// Marks a field as the place a form scrolls to when it is the first one missing.
    func formField<Field: Hashable & Sendable>(_ field: Field) -> some View {
        id(field)
    }
}

/// Scrolls to the first missing field and plays the warning haptic on every tap on an
/// unfinished form.
private struct FormCheckFeedback<Field: Hashable & Sendable>: ViewModifier {
    let tap: FormCheck<Field>.IncompleteTap?

    func body(content: Content) -> some View {
        ScrollViewReader { (proxy: ScrollViewProxy) in
            content
                .onChange(of: tap) { (_: FormCheck<Field>.IncompleteTap?, newTap: FormCheck<Field>.IncompleteTap?) in
                    guard let newTap else { return }
                    withAnimation(.easeInOut(duration: 0.3)) {
                        proxy.scrollTo(newTap.firstInvalidField, anchor: .top)
                    }
                }
        }
        .sensoryFeedback(trigger: tap) { (_: FormCheck<Field>.IncompleteTap?, newTap: FormCheck<Field>.IncompleteTap?) -> SensoryFeedback? in
            // A form that starts over (no tap) is not felt.
            newTap == nil ? nil : SensoryFeedback.warning
        }
    }
}

/// The red line under a field: what is missing or wrong in it.
struct FieldErrorText: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.error)
            .fixedSize(horizontal: false, vertical: true)
    }
}
