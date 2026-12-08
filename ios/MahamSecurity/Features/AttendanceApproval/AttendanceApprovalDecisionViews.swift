import MahamCore
import MahamFeatures
import SwiftUI

/// Which request an approve or a reject sheet is opened for.
struct ApprovalDecisionRequest: Identifiable {
    let id = UUID()
    let approval: AttendanceApproval
    let approves: Bool
}

/// Which request the revoke sheet is opened for.
struct ApprovalRevokeRequest: Identifiable {
    let id = UUID()
    let approval: AttendanceApproval
}

/// Approving or rejecting a request from its list or its details.
struct AttendanceApprovalDecisionSheet: View {
    let onDone: () -> Void

    @State private var model: AttendanceApprovalDecisionModel
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: AttendanceApprovalDecisionModel, onDone: @escaping () -> Void) {
        self.onDone = onDone
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(model.title), detents: [.large]) {
            AttendanceApprovalDecisionForm(model: model, onCancel: { dismiss() }, onDone: onDone)
        }
        .interactiveDismissDisabled(model.isSubmitting)
        .task {
            await model.load()
        }
    }
}

/// "Approve Attendance" or "Rejection Reason" as a screen of its own, opened from a day
/// of attendance. It closes once the answer was taken.
struct AttendanceApprovalDecisionScreen: View {
    let arguments: AttendanceApprovalDecisionArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceApprovalDecisionModel?

    var body: some View {
        Group {
            if let model {
                MahamScreen {
                    AttendanceApprovalDecisionForm(model: model, onCancel: { navigation.pop() }, onDone: {})
                }
                .task {
                    await model.load()
                }
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.approves ? .attendanceApprovalApproveTitle : .rejectionReason))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAttendanceApprovalDecisionModel(arguments: arguments)
            }
        }
    }
}

/// The request with the other actions of its shift, then the approval note or the
/// rejection's action, penalty and reason, and the buttons.
private struct AttendanceApprovalDecisionForm: View {
    let model: AttendanceApprovalDecisionModel
    let onCancel: () -> Void
    let onDone: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch model.phase {
        case .idle, .loading:
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.listRow)
                .accessibilityLabel(localizer(.loading))
        case .failed(let summary):
            ErrorStateView(summary) {
                Task {
                    await model.load()
                }
            }
        case .loaded:
            content
        }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            if let summary = model.summary(languageCode: localizer.language.code) {
                ApprovalRequestSummaryCard(summary: summary, approval: model.approval)
            }
            ExistingActionsList(rows: model.existingActionRows(languageCode: localizer.language.code))
            if model.canAnswer {
                if model.approves {
                    RequestNote(text: localizer(.attendanceApprovalApproveRecordNote))
                    if model.showsScopeNote {
                        RequestNote(text: localizer(.attendanceApprovalApprovalScopeNote))
                    }
                } else {
                    ApprovalRejectFields(model: model)
                }
            }
            buttons
        }
        .formCheckFeedback(model.check)
    }

    private var buttons: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            if model.canAnswer {
                if model.approves {
                    MahamButton(localizer(.approve), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting, action: submit)
                } else {
                    MahamButton(localizer(.reject), systemImage: "xmark", size: .key, role: .destructive, isLoading: model.isSubmitting, action: submit)
                }
            }
            MahamButton(localizer(.cancel), kind: .secondary, size: .key, action: onCancel)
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

/// The request being answered: its kind, the person, the shift, and the two times.
private struct ApprovalRequestSummaryCard: View {
    let summary: ApprovalRequestSummary
    let approval: AttendanceApproval?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(localizer(.attendanceApprovalRequestDetails))
                    .font(MahamFont.caption.weight(.bold))
                    .foregroundStyle(MahamColor.textSecondary)
                TaskBadge(text: localizer(summary.type), tint: .brand)
                InfoRow(localizer(.employee), value: summary.employeeName)
                InfoRow(localizer(.shift), value: summary.shift)
                InfoRow(localizer(.attendanceApprovalScheduledTime), value: summary.scheduled)
                InfoRow(localizer(.attendanceApprovalActualTime), value: summary.actual)
                if let approval {
                    ApprovalStepLines(
                        site: AttendanceRequestText.approvalStatus(approval.siteStatus),
                        company: AttendanceRequestText.approvalStatus(approval.companyStatus)
                    )
                }
            }
        }
    }
}

/// What a rejection does to the day, a penalty's option and amount, and the reason.
private struct ApprovalRejectFields: View {
    let model: AttendanceApprovalDecisionModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.attendanceApprovalRejectionAction) + " *") {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    ForEach(AttendanceRejectionAction.allCases, id: \.self) { (action: AttendanceRejectionAction) in
                        RadioChoiceRow(title: localizer(action.title), isSelected: model.action == action) {
                            Task {
                                await model.choose(action)
                            }
                        }
                    }
                }
            }
            if model.showsScopeNote {
                RequestNote(text: localizer(.attendanceApprovalActionScopeNote))
            }
            if model.action == .penalty {
                penaltyFields
            }
            RecentReasonChips(reasons: model.recentReasons, text: reason)
            MahamTextArea(
                localizer(.reason),
                text: reason,
                prompt: localizer(.attendanceApprovalEnterRejectionReason),
                error: localizer.text(model.reasonError),
                maxLength: AttendanceApprovalRules.maximumReasonLength,
                isRequired: true
            )
            .formField(AttendanceApprovalDecisionModel.Field.reason)
        }
    }

    @ViewBuilder
    private var penaltyFields: some View {
        LabeledField(localizer(.penaltyOption) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                optionPicker
                if let error = localizer.text(model.optionError) {
                    FieldErrorText(text: error)
                }
            }
        }
        .formField(AttendanceApprovalDecisionModel.Field.option)
        MahamTextField(
            localizer(.attendanceApprovalPenaltyAmountRequired) + " *",
            text: amount,
            prompt: localizer(.attendanceApprovalEnterPenaltyAmount),
            error: localizer.text(model.amountError)
        )
        .keyboardType(.decimalPad)
        .disabled(!model.isAmountEnabled)
        .formField(AttendanceApprovalDecisionModel.Field.amount)
    }

    @ViewBuilder
    private var optionPicker: some View {
        if model.isLoadingOptions {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                .accessibilityLabel(localizer(.loading))
        } else {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectPenaltyOption),
                    options: optionChoices,
                    selectedID: model.penaltyOption?.id,
                    emptyTitle: localizer(.noRecordFound)
                ) { (id: String?) in
                    if let option = model.penaltyOptions.first(where: { (candidate: PenaltyOption) in candidate.id == id }) {
                        model.choose(option)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: model.penaltyOption?.pickerLabel(languageCode: localizer.language.code),
                    placeholder: localizer(.selectPenaltyOption)
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var optionChoices: [OptionChoice] {
        model.penaltyOptions.map { (option: PenaltyOption) in
            OptionChoice(id: option.id, label: option.pickerLabel(languageCode: localizer.language.code))
        }
    }

    private var amount: Binding<String> {
        Binding(
            get: { model.amount },
            set: { (value: String) in model.amount = value }
        )
    }

    private var reason: Binding<String> {
        Binding(
            get: { model.reason },
            set: { (value: String) in model.reason = value }
        )
    }
}
