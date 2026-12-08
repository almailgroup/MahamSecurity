import MahamCore
import MahamFeatures
import SwiftUI

/// "Approve Request": a request to delete or edit a visit is confirmed as asked; any other
/// keeps or changes the site's action, with the times unless the day is an absence and
/// the amount of a penalty.
struct ManualEntryApproveSheet: View {
    let onDone: () -> Void

    @State private var model: ManualEntryApproveModel
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: ManualEntryApproveModel, onDone: @escaping () -> Void) {
        self.onDone = onDone
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(.approveRequest), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                RequestNote(text: localizer(model.isDeleteRequest ? .manualEntryApproveDeleteQuestion : .manualEntryApproveReviewNote))
                ManualEntryApproveSummary(model: model)
                if !model.isConfirmationOnly {
                    ManualEntryApproveFields(model: model)
                }
                buttons
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSubmitting)
    }

    private var buttons: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(
                localizer(model.isDeleteRequest ? .approve : .submit),
                systemImage: "checkmark",
                size: .key,
                isLoading: model.isSubmitting,
                action: submit
            )
            MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                dismiss()
            }
            .disabled(model.isSubmitting)
        }
        .padding(.top, MahamSpacing.small)
    }

    private func submit() {
        Task {
            if await model.submit() {
                onDone()
            }
        }
    }
}

/// The employee, the day, the shift and what the site asked for.
private struct ManualEntryApproveSummary: View {
    let model: ManualEntryApproveModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let summary = model.summary(languageCode: localizer.language.code)
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                InfoRow(localizer(.employee), value: summary.employee)
                InfoRow(localizer(.date), value: summary.day)
                InfoRow(localizer(.manualEntryCardShiftTime), value: summary.shift)
                InfoRow(localizer(.manualEntrySiteAction), value: localizer(summary.siteAction))
            }
        }
    }
}

/// The company's action, the times and a penalty's amount.
private struct ManualEntryApproveFields: View {
    let model: ManualEntryApproveModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.manualEntryCompanyAction) + " *") {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    ForEach(model.actionChoices, id: \.self) { (action: ManualEntryAction?) in
                        RadioChoiceRow(title: localizer(ManualEntryChoice.title(of: action)), isSelected: model.action == action) {
                            model.choose(action)
                        }
                    }
                }
            }
            if model.showsTimes {
                ManualEntryTimeFields(
                    checkIn: model.checkIn,
                    checkOut: model.checkOut,
                    clock: model.clock,
                    error: localizer.text(model.timesError),
                    onCheckIn: { (time: ShiftTime) in model.setCheckIn(time) },
                    onCheckOut: { (time: ShiftTime) in model.setCheckOut(time) }
                )
                .formField(ManualEntryApproveModel.Field.times)
            }
            if model.showsPenalty {
                MahamTextField(
                    localizer(.attendanceApprovalPenaltyAmountRequired) + " *",
                    text: amount,
                    prompt: localizer(.attendanceApprovalEnterPenaltyAmount),
                    error: localizer.text(model.amountError)
                )
                .keyboardType(.decimalPad)
                .formField(ManualEntryApproveModel.Field.amount)
            }
        }
    }

    private var amount: Binding<String> {
        Binding(
            get: { model.amount },
            set: { (value: String) in model.amount = value }
        )
    }
}

/// "Rejection Reason": why the company turns the request down.
struct ManualEntryRejectSheet: View {
    let onDone: () -> Void

    @State private var model: ManualEntryRejectModel
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: ManualEntryRejectModel, onDone: @escaping () -> Void) {
        self.onDone = onDone
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(.rejectionReason), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextArea(
                    localizer(.reason),
                    text: reason,
                    prompt: localizer(.attendanceApprovalEnterRejectionReason),
                    error: localizer.text(model.reasonError),
                    maxLength: AttendanceApprovalRules.maximumReasonLength,
                    isRequired: true
                )
                .formField(ManualEntryRejectModel.Field.reason)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(
                        localizer(.reject),
                        systemImage: "xmark",
                        size: .key,
                        role: .destructive,
                        isLoading: model.isSubmitting,
                        action: submit
                    )
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                    .disabled(model.isSubmitting)
                }
                .padding(.top, MahamSpacing.small)
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSubmitting)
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

/// The check-in and the check-out of a manual entry, with the one error both share.
struct ManualEntryTimeFields: View {
    let checkIn: ShiftTime?
    let checkOut: ShiftTime?
    let clock: CompanyClock
    let error: String?
    let onCheckIn: (ShiftTime) -> Void
    let onCheckOut: (ShiftTime) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            OptionalTimeField(
                label: localizer(.checkinTime),
                time: checkIn,
                placeholder: localizer(.selectTime),
                clock: clock,
                onPick: onCheckIn
            )
            OptionalTimeField(
                label: localizer(.checkoutTime),
                time: checkOut,
                placeholder: localizer(.selectTime),
                clock: clock,
                error: error,
                onPick: onCheckOut
            )
        }
    }
}

/// How the manual entry forms name each of their action choices.
enum ManualEntryChoice {
    /// No action is a request for times alone.
    nonisolated static func title(of action: ManualEntryAction?) -> LKey {
        action?.choiceTitle ?? .manualEntryActionTimes
    }
}
