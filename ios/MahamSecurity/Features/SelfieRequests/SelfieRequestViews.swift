import MahamCore
import MahamFeatures
import SwiftUI

/// One request on the list: the employee and the status, the site and the shift, who sent
/// it, the reasons, the selfie, the times, the steps, the outcome and the actions.
struct SelfieRequestCardView: View {
    let card: SelfieRequestCard
    let onOpen: () -> Void
    let onApprove: () -> Void
    let onReject: () -> Void
    let onRevoke: () -> Void
    let onPhoto: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Button(action: onOpen) {
                    SelfieRequestCardSummary(card: card)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(!card.canOpen)
                .accessibilityHint(card.canOpen ? localizer(.selfieReminderDetails) : "")
                if let path = card.selfiePath {
                    SelfiePhotoButton(path: path, onOpen: onPhoto)
                }
                if let steps = card.steps {
                    SelfieStepLines(steps: steps, isEscalated: card.isEscalatedToCompany, showsRecommendation: card.showsSiteRecommendation)
                }
                if let outcome = card.outcome {
                    SelfieOutcomeLines(outcome: outcome)
                }
                if !actions.isEmpty {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.canRevoke {
            items.append(TaskActionItem(id: "revoke", title: localizer(.approvalRevokeCurrentFinal), tint: .danger, perform: onRevoke))
        }
        if card.canReview {
            items.append(TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, perform: onReject))
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), perform: onApprove))
        }
        return items
    }
}

/// Everything above the steps of a card.
private struct SelfieRequestCardSummary: View {
    let card: SelfieRequestCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            SelfieRequestHeader(name: card.employeeName, status: card.status)
            if let siteName = card.siteName {
                Label(siteName, systemImage: "mappin.and.ellipse")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            if let shift = card.shift {
                Label(shift, systemImage: "clock")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            InfoRow(localizer(.sentBy), value: localizer(card.sentBy))
            if let reason = card.guardReason {
                InfoRow(localizer(.selfieReminderGuardReason), value: reason)
            }
            if let notes = card.siteReviewNotes {
                InfoRow(localizer(.selfieReminderSiteReviewReason), value: notes)
            }
            MahamRowDivider()
            HStack(alignment: .top) {
                timeColumn(localizer(.sentAt), card.sentAt, alignment: .leading, color: MahamColor.textPrimary)
                Spacer(minLength: MahamSpacing.small)
                timeColumn(localizer(.deadline), card.deadline, alignment: .trailing, color: MahamColor.error)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func timeColumn(_ title: String, _ value: String, alignment: HorizontalAlignment, color: Color) -> some View {
        VStack(alignment: alignment, spacing: 2) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.body)
                .foregroundStyle(color)
        }
        .accessibilityElement(children: .combine)
    }
}

/// The employee's name and the request's badge.
struct SelfieRequestHeader: View {
    let name: String?
    let status: Int?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            Text(name ?? localizer(.unknownGuard))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
            TaskBadge(text: localizer(badge.title), tint: badge.tint)
        }
    }

    private var badge: (title: LKey, tint: TaskTint) {
        SelfieRequestText.status(status)
    }
}

/// The site supervisor's step and the company's step, with the notes between them.
struct SelfieStepLines: View {
    let steps: SelfieRequestSteps
    let isEscalated: Bool
    let showsRecommendation: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            line(localizer(.siteSupervisorApproval), steps.site)
            if isEscalated {
                note(localizer(.selfieReminderEscalatedToCompany))
            }
            if showsRecommendation {
                note(localizer(.selfieReminderSiteRecommendation))
            }
            line(localizer(.companyApproval), steps.company)
        }
    }

    private func line(_ title: String, _ status: Int) -> some View {
        let step: (title: LKey, tint: TaskTint) = SelfieRequestText.step(status)
        return HStack(spacing: MahamSpacing.small) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
            TaskBadge(text: localizer(step.title), tint: step.tint)
        }
        .accessibilityElement(children: .combine)
    }

    private func note(_ text: String) -> some View {
        Text(text)
            .font(MahamFont.caption.weight(.semibold))
            .foregroundStyle(MahamColor.textPrimary)
    }
}

/// How a resolved request ended.
private struct SelfieOutcomeLines: View {
    let outcome: SelfieRequestOutcome

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.selfieReminderDecision), value: localizer(outcome.decision))
            InfoRow(localizer(.selfieReminderReviewAction), value: localizer(outcome.action))
            if let ownership = outcome.ownership {
                TaskBadge(text: localizer(ownership.title), tint: ownership.tint)
            }
            InfoRow(localizer(.selfieReminderPenaltyAmount), value: outcome.penaltyAmount)
            InfoRow(localizer(.selfieReminderCompanyReviewReason), value: outcome.companyReason)
            InfoRow(localizer(.selfieReminderReviewedAt), value: outcome.reviewedAt)
        }
    }
}

/// The selfie as a small picture that opens full screen.
struct SelfiePhotoButton: View {
    let path: String
    var size: CGFloat = 56
    let onOpen: (TaskAttachment) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if let url = app.configuration.attendancePhotoURL(path) {
            Button {
                onOpen(TaskAttachment(
                    id: path,
                    name: localizer(.selfieReminderUploadedSelfie),
                    url: url,
                    kind: .image,
                    previewURL: url
                ))
            } label: {
                AsyncImage(url: url) { (phase: AsyncImagePhase) in
                    if let image = phase.image {
                        image
                            .resizable()
                            .scaledToFill()
                    } else {
                        Image(systemName: "photo")
                            .foregroundStyle(MahamColor.brand)
                    }
                }
                .frame(width: size, height: size)
                .background(MahamColor.surfaceMuted)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.small))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.selfieReminderUploadedSelfie))
        }
    }
}

/// The guard's reason and the site supervisor's notes, shown above a decision.
private struct SelfieSubmittedReasons: View {
    let guardReason: String?
    let siteNotes: String?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if let guardReason {
                reason(localizer(.selfieReminderGuardReason), guardReason)
            }
            if let siteNotes {
                reason(localizer(.selfieReminderSiteReviewReason), siteNotes)
            }
        }
    }

    private func reason(_ title: String, _ text: String) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

// MARK: - Approve and reject

/// Approve with a reason, or reject with an action, a penalty when chosen, and notes.
struct SelfieReviewSheet: View {
    let onDone: () -> Void

    @State private var model: SelfieReviewModel
    @State private var photo: AttachmentRequest?
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: SelfieReviewModel, onDone: @escaping () -> Void) {
        self.onDone = onDone
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(model.title), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                SelfieSubmittedReasons(guardReason: model.guardReason, siteNotes: model.siteReviewNotes)
                if let path = model.selfiePath {
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(localizer(.selfieReminderUploadedSelfie))
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                        SelfiePhotoButton(path: path, size: 96) { (attachment: TaskAttachment) in
                            photo = AttachmentRequest(attachment: attachment)
                        }
                    }
                }
                if model.decision == .rejected {
                    SelfieRejectFields(model: model)
                }
                MahamTextArea(
                    localizer(notesLabel),
                    text: notes,
                    prompt: localizer(notesPrompt),
                    error: localizer.text(model.notesError),
                    isRequired: true
                )
                VStack(spacing: MahamSpacing.small) {
                    MahamButton(localizer(.submit), isLoading: model.isSubmitting, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary) {
                        dismiss()
                    }
                    .disabled(model.isSubmitting)
                }
            }
        }
        .interactiveDismissDisabled(model.isSubmitting)
        .fullScreenCover(item: $photo) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private var notesLabel: LKey {
        model.decision == .accepted ? .selfieReminderReasonLabel : .notes
    }

    private var notesPrompt: LKey {
        model.decision == .accepted ? .selfieReminderApproveReasonPlaceholder : .selfieReminderEnterReason
    }

    private var notes: Binding<String> {
        Binding(
            get: { model.notes },
            set: { (value: String) in model.notes = value }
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

/// The action of a rejection, and a penalty's option and amount.
private struct SelfieRejectFields: View {
    let model: SelfieReviewModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.selfieReminderReviewAction) + " *") {
                VStack(spacing: MahamSpacing.small) {
                    ForEach(SelfieReviewAction.allCases, id: \.self) { (action: SelfieReviewAction) in
                        actionButton(action)
                    }
                }
            }
            Label(localizer(.attendanceApprovalActionScopeNote), systemImage: "info.circle")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .padding(MahamSpacing.small)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            if model.action == .penalty {
                penaltyFields
            }
        }
    }

    private func actionButton(_ action: SelfieReviewAction) -> some View {
        let isSelected: Bool = model.action == action
        return Button {
            Task {
                await model.choose(action)
            }
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                Image(systemName: isSelected ? "largecircle.fill.circle" : "circle")
                    .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                    .accessibilityHidden(true)
                Text(localizer(action.title))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .frame(minHeight: MahamSize.minimumTapTarget)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(isSelected ? MahamColor.brand : MahamColor.outline, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    @ViewBuilder
    private var penaltyFields: some View {
        LabeledField(localizer(.penaltyOption)) {
            if model.isLoadingOptions {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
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
        MahamTextField(localizer(.penaltyOptionAmount), text: amount, prompt: localizer(.penaltyOptionAmount))
            .keyboardType(.decimalPad)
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
}

// MARK: - Revoke

/// Revoking the day's final action: what happens to the attendance, and why.
struct SelfieRevokeSheet: View {
    let onDone: () -> Void

    @State private var model: SelfieRevokeModel
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: SelfieRevokeModel, onDone: @escaping () -> Void) {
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
                attendanceChoice
                MahamTextArea(
                    localizer(.revokeReason),
                    text: reason,
                    prompt: localizer(.enterRevokeReason),
                    error: localizer.text(model.reasonError),
                    isRequired: true
                )
                VStack(spacing: MahamSpacing.small) {
                    MahamButton(localizer(.revokePenalty), role: .destructive, isLoading: model.isSubmitting, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary) {
                        dismiss()
                    }
                    .disabled(model.isSubmitting)
                }
            }
        }
        .interactiveDismissDisabled(model.isSubmitting)
    }

    private var attendanceChoice: some View {
        LabeledField(localizer(model.question) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                choice(.approve, title: localizer(.approveThisAttendance))
                if !model.approvesOnly {
                    choice(.keepPrevious, title: keepPreviousTitle)
                }
                if let error = localizer.text(model.attendanceError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
    }

    private var keepPreviousTitle: String {
        guard let previous = model.previousActionLabel else { return localizer(.keepPreviousAttendanceAction) }
        return localizer(.keepPreviousAttendanceActionNamed, localizer(previous))
    }

    private func choice(_ value: SelfieRevokeAttendance, title: String) -> some View {
        let isSelected: Bool = model.attendance == value
        return Button {
            model.choose(value)
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                Image(systemName: isSelected ? "largecircle.fill.circle" : "circle")
                    .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                    .accessibilityHidden(true)
                Text(title)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(minHeight: MahamSize.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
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

// MARK: - Send

/// Sending a reminder by hand: to whom, and the choice.
struct SendSelfieReminderSheet: View {
    let onSent: () -> Void

    @State private var model: SendSelfieReminderModel
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(model: SendSelfieReminderModel, onSent: @escaping () -> Void) {
        self.onSent = onSent
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(.selfieReminderSend), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                LabeledField(localizer(.selfieReminderTargetType)) {
                    Picker(localizer(.selfieReminderTargetType), selection: kind) {
                        ForEach(SelfieReminderTargetKind.allCases, id: \.self) { (kind: SelfieReminderTargetKind) in
                            Text(localizer(kind.title)).tag(kind)
                        }
                    }
                    .pickerStyle(.menu)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .frame(minHeight: MahamSize.control)
                    .padding(.horizontal, MahamSpacing.small)
                    .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
                }
                LabeledField(choiceTitle) {
                    choices
                }
                VStack(spacing: MahamSpacing.small) {
                    MahamButton(localizer(.selfieReminderSend), isLoading: model.isSending, action: send)
                    MahamButton(localizer(.cancel), kind: .secondary) {
                        dismiss()
                    }
                }
            }
        }
        .task {
            await model.load()
        }
    }

    private var choiceTitle: String {
        switch model.kind {
        case .employee: return localizer(.selfieReminderSelectGuard)
        case .employeeGroup: return localizer(.selfieReminderSelectGuards)
        case .site: return localizer(.selfieReminderSelectSite)
        case .sites: return localizer(.selfieReminderSelectSites)
        }
    }

    @ViewBuilder
    private var choices: some View {
        if model.isLoading {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
        } else if model.choices.isEmpty {
            Text(localizer(emptyChoices))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            VStack(spacing: 0) {
                ForEach(model.choices) { (choice: SelfieReminderChoice) in
                    row(choice)
                }
            }
            .padding(.vertical, MahamSpacing.xSmall)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }

    private var emptyChoices: LKey {
        model.choosesEmployees ? .selfieReminderNoCheckedInGuards : .noRecordFound
    }

    private func row(_ choice: SelfieReminderChoice) -> some View {
        let isPicked: Bool = model.isPicked(choice.id)
        let symbol: String = model.choosesSeveral
            ? (isPicked ? "checkmark.square.fill" : "square")
            : (isPicked ? "largecircle.fill.circle" : "circle")
        return Button {
            if model.choosesSeveral {
                model.toggle(choice.id)
            } else {
                model.pick(choice.id)
            }
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                Image(systemName: symbol)
                    .foregroundStyle(isPicked ? MahamColor.brand : MahamColor.textSecondary)
                    .accessibilityHidden(true)
                Text(choice.label)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .frame(minHeight: MahamSize.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isPicked ? .isSelected : [])
    }

    private var kind: Binding<SelfieReminderTargetKind> {
        Binding(
            get: { model.kind },
            set: { (chosen: SelfieReminderTargetKind) in
                Task {
                    await model.choose(chosen)
                }
            }
        )
    }

    private func send() {
        Task {
            if await model.send() {
                onSent()
            }
        }
    }
}
