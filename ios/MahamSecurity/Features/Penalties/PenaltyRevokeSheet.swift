import MahamCore
import MahamFeatures
import SwiftUI

/// Revoking an approved penalty, or the final action of a day: the reason and, when the
/// action decides the day's attendance, what happens to the attendance. The penalties and
/// the selfie requests share it, as in the Flutter app.
struct PenaltyRevokeSheet: View {
    let onDone: () -> Void

    @State private var model: PenaltyRevokeModel
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: PenaltyRevokeModel, onDone: @escaping () -> Void) {
        self.onDone = onDone
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(.revokePenalty), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.revokePenaltyConfirm))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                if model.requiresAttendance {
                    attendanceChoice
                        .formField(PenaltyRevokeModel.Field.attendance)
                }
                MahamTextArea(
                    localizer(.revokeReason),
                    text: reason,
                    prompt: localizer(.enterRevokeReason),
                    error: localizer.text(model.reasonError),
                    isRequired: true
                )
                .formField(PenaltyRevokeModel.Field.reason)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key, role: .destructive, isLoading: model.isSubmitting, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                    .disabled(model.isSubmitting)
                }
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSubmitting)
    }

    private var attendanceChoice: some View {
        LabeledField(localizer(model.question) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                RadioChoiceRow(title: localizer(.approveThisAttendance), isSelected: model.attendance == .approve) {
                    model.choose(.approve)
                }
                if !model.approvesOnly {
                    RadioChoiceRow(title: keepPreviousTitle, isSelected: model.attendance == .keepPrevious) {
                        model.choose(.keepPrevious)
                    }
                }
                if let error = localizer.text(model.attendanceError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    private var keepPreviousTitle: String {
        guard let previous = model.previousActionLabel else { return localizer(.keepPreviousAttendanceAction) }
        return localizer(.keepPreviousAttendanceActionNamed, localizer(previous))
    }

    private var reason: Binding<String> {
        Binding(
            get: { model.reason },
            set: { (value: String) in model.reason = value }
        )
    }

    private func submit() {
        Task {
            if await model.submit() {
                onDone()
            }
        }
    }
}

/// One choice of a set where exactly one is picked, drawn as a radio button.
struct RadioChoiceRow: View {
    let title: String
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.medium) {
                MahamRowSymbol(isSelected ? "largecircle.fill.circle" : "circle", tint: isSelected ? MahamColor.brandText : MahamColor.textSecondary)
                Text(title)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
