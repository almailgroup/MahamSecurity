import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Leave Policy": the policy's name, who it is for, its leave year and its leave
/// types. A policy cannot be changed once created, which the screen says first.
struct LeavePolicyFormScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: LeavePolicyFormModel?

    var body: some View {
        Group {
            if let model {
                LeavePolicyFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.addLeavePolicy))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeLeavePolicyFormModel()
            }
        }
    }
}

private struct LeavePolicyFormContent: View {
    let model: LeavePolicyFormModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var form: LeaveTypeFormRequest?
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        if model.mayOpen {
            MahamScreen(spacing: MahamSpacing.normal) {
                warning
                LeavePolicyDetailsFields(model: model)
                leaveTypes
                    .formField(LeavePolicyFormField.leaveTypes)
            }
            .scrollDismissesKeyboard(.interactively)
            .formCheckFeedback(model.check)
            .safeAreaInset(edge: .bottom) {
                MahamButton(localizer(.addLeavePolicy), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    KeyboardControl.dismiss()
                    Task {
                        await model.save()
                    }
                }
                .disabled(!model.isSaveAvailable)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
            .overlay {
                if model.isSaving {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $form) { (request: LeaveTypeFormRequest) in
                LeaveTypeFormSheet(request: request)
            }
            .mahamConfirmation($confirmation)
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    /// The Flutter form's banner: once created, the policy cannot be changed or removed.
    private var warning: some View {
        Label {
            Text(localizer(.onceCreatedPolicyCannotBeEdited))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(MahamColor.pending)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.pending.opacity(0.12), in: RoundedRectangle(cornerRadius: MahamRadius.medium))
        .overlay {
            RoundedRectangle(cornerRadius: MahamRadius.medium)
                .strokeBorder(MahamColor.pending.opacity(0.4))
        }
    }

    private var leaveTypes: some View {
        LeaveTypeFormSection(title: localizer(.leaveTypes)) {
            MahamButton(localizer(.addType), systemImage: "plus", kind: .secondary) {
                KeyboardControl.dismiss()
                form = LeaveTypeFormRequest(model: LeaveTypeFormModel()) { (leaveType: CompanyLeaveType) in
                    model.addLeaveType(leaveType)
                }
            }
            if model.leaveTypes.isEmpty {
                Text(localizer(.noLeaveTypesAddedYet))
                    .font(MahamFont.body)
                    .foregroundStyle(model.leaveTypesError == nil ? MahamColor.textSecondary : MahamColor.error)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, minHeight: MahamSize.listRow)
            } else {
                ForEach(model.leaveTypes) { (leaveType: CompanyLeaveType) in
                    LeaveTypeCardView(card: model.card(for: leaveType), showsStatus: true) {
                        MahamButton(localizer(.delete), systemImage: "trash", kind: .secondary, size: .compact, role: .destructive) {
                            askToRemove(leaveType)
                        }
                    }
                }
            }
        }
    }

    private func askToRemove(_ leaveType: CompanyLeaveType) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            model.removeLeaveType(id: leaveType.id)
        }
    }
}

/// "Policy Details": the name, who the policy is for, its year and, for a financial year,
/// the first day and the last.
private struct LeavePolicyDetailsFields: View {
    let model: LeavePolicyFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LeaveTypeFormSection(title: localizer(.policyDetails)) {
            MahamTextField(
                localizer(.policyName) + " *",
                text: Binding(get: { model.policyName }, set: { (text: String) in model.policyName = text }),
                prompt: localizer(.enterPolicyName),
                error: localizer.text(model.policyNameError)
            )
            .formField(LeavePolicyFormField.name)
            LabeledField(localizer(.appliesTo) + " *", error: localizer.text(model.audienceError)) {
                MahamSegmentedPicker(
                    localizer(.appliesTo),
                    selection: Binding(get: { model.audience }, set: { (audience: LeavePolicyAudience?) in model.audience = audience }),
                    options: LeavePolicyFormModel.audiences.map { (audience: LeavePolicyAudience) in Optional(audience) }
                ) { (audience: LeavePolicyAudience?) in
                    audience.map { (chosen: LeavePolicyAudience) in localizer(chosen.title) } ?? localizer(.selectAppliesTo)
                }
            }
            .formField(LeavePolicyFormField.audience)
            LabeledField(localizer(.leaveYearType) + " *", error: localizer.text(model.yearTypeError)) {
                MahamSegmentedPicker(
                    localizer(.leaveYearType),
                    selection: Binding(
                        get: { model.yearType },
                        set: { (yearType: LeaveYearType?) in
                            if let yearType {
                                model.selectYearType(yearType)
                            }
                        }
                    ),
                    options: LeavePolicyFormModel.yearTypes.map { (yearType: LeaveYearType) in Optional(yearType) }
                ) { (yearType: LeaveYearType?) in
                    yearType.map { (chosen: LeaveYearType) in localizer(chosen.title) } ?? localizer(.selectYearType)
                }
            }
            .formField(LeavePolicyFormField.yearType)
            if model.asksStartDate {
                LabeledField(localizer(.startDate) + " *", error: localizer.text(model.startDateError)) {
                    OptionalDateField(
                        title: localizer(.startDate),
                        date: model.startDate,
                        range: model.startDateRange,
                        suggested: model.suggestedStartDate,
                        clock: model.clock
                    ) { (date: Date?) in
                        model.setStartDate(date)
                    }
                }
                .formField(LeavePolicyFormField.startDate)
                LabeledField(localizer(.endDateAuto)) {
                    FieldValueLabel(
                        text: model.endDateText,
                        placeholder: localizer(.autoCalculated),
                        systemImage: "calendar",
                        isEnabled: false
                    )
                }
            }
        }
    }
}
