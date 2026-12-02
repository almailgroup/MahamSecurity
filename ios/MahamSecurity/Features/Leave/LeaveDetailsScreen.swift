import MahamCore
import MahamFeatures
import SwiftUI

/// One leave in full ("Leave Request"): the person, the leave, its reason, files and
/// activity, and the actions the viewer may take on it.
struct LeaveDetailsScreen: View {
    let leaveID: String

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: LeaveDetailsModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.leaveRequest))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeLeaveDetailsModel(leaveID: leaveID)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            LeaveDetailsContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct LeaveDetailsContent: View {
    let model: LeaveDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?
    @State private var rejection: LeaveRejectRequest?
    @State private var attachment: AttachmentRequest?

    var body: some View {
        if model.canView {
            loaded
                .task {
                    await model.start()
                }
                .onAppear {
                    Task {
                        await model.reappeared()
                    }
                }
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        if model.showsEdit {
                            Button {
                                model.edit()
                            } label: {
                                Image(systemName: "square.and.pencil")
                            }
                            .accessibilityLabel(localizer(.editLeave))
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.hasBottomActions {
                        LeaveDetailsActions(
                            model: model,
                            onCancel: askToCancel,
                            onReject: { rejection = LeaveRejectRequest(id: model.leaveID) },
                            onApprove: askToApprove
                        )
                    }
                }
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.isWorking {
                        BlockingLoaderView()
                    }
                }
                .sheet(item: $rejection) { (_: LeaveRejectRequest) in
                    LeaveRejectSheet { (reason: String) in
                        reject(reason)
                    }
                }
                .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var loaded: some View {
        LoadPhaseView(model.phase, retry: reload) {
            if let details = model.details {
                LeaveDetailsBody(details: details, attachments: model.attachments) { (file: TaskAttachment) in
                    attachment = AttachmentRequest(attachment: file)
                }
            }
        }
    }

    private func reload() {
        Task {
            await model.reload()
        }
    }

    private func askToApprove() {
        confirmation = ConfirmationRequest(
            title: localizer(.approve),
            message: localizer(.approveDesc),
            confirmTitle: localizer(.approve)
        ) {
            Task {
                await model.approve()
            }
        }
    }

    private func askToCancel() {
        confirmation = ConfirmationRequest(
            title: localizer(.cancelLeave),
            message: localizer(.areYouSureYouWantToCancelThisLeave),
            confirmTitle: localizer(.cancelLeave),
            isDestructive: true
        ) {
            Task {
                await model.cancel()
            }
        }
    }

    private func reject(_ reason: String) {
        rejection = nil
        Task {
            await model.reject(reason: reason)
        }
    }
}

/// The person's own "Cancel leave", or the company's Cancel beside Reject and Approve.
private struct LeaveDetailsActions: View {
    let model: LeaveDetailsModel
    let onCancel: () -> Void
    let onReject: () -> Void
    let onApprove: () -> Void

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(Localizer.self) private var localizer

    var body: some View {
        Group {
            if model.showsOwnerCancel {
                MahamButton(localizer(.cancelLeave), systemImage: "xmark", role: .destructive, action: onCancel)
            } else if dynamicTypeSize.isAccessibilitySize {
                VStack(spacing: MahamSpacing.small) {
                    buttons
                }
            } else {
                HStack(spacing: MahamSpacing.small) {
                    buttons
                }
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    @ViewBuilder
    private var buttons: some View {
        if model.showsCompanyCancel {
            MahamButton(localizer(.cancelLeave), kind: .secondary, role: .destructive, action: onCancel)
        }
        if model.showsDecision {
            MahamButton(localizer(.reject), kind: .secondary, role: .destructive, action: onReject)
            MahamButton(localizer(.approve), action: onApprove)
        }
    }
}

/// The sections of a leave.
private struct LeaveDetailsBody: View {
    let details: LeaveDetails
    let attachments: [TaskAttachment]
    let onOpenFile: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                if let name = details.personName {
                    MahamCard {
                        VStack(alignment: .leading, spacing: MahamSpacing.small) {
                            CardHeading(localizer(.userInformation), systemImage: "person")
                            InfoRow(localizer(.userNameLabel), value: name)
                            InfoRow(localizer(.userEmailLabel), value: details.personEmail ?? "-")
                        }
                    }
                }
                LeaveInformationCard(details: details)
                MahamCard {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        CardHeading(localizer(.leaveReasonHeader), systemImage: "text.alignleft")
                        Text(details.reason)
                            .font(MahamFont.body)
                            .foregroundStyle(MahamColor.textPrimary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                if !attachments.isEmpty {
                    MahamCard {
                        VStack(alignment: .leading, spacing: MahamSpacing.small) {
                            CardHeading(localizer(.uploadedDocuments), systemImage: "paperclip")
                            AttachmentGrid(attachments: attachments, onOpen: onOpenFile)
                        }
                    }
                }
                MahamCard {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        CardHeading(localizer(.activity), systemImage: "clock.arrow.circlepath")
                        LeaveTimelineView(steps: details.timeline)
                    }
                }
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
    }
}

/// Status, steps, site, type, who applied, duration, days and dates.
private struct LeaveInformationCard: View {
    let details: LeaveDetails

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                CardHeading(localizer(.leaveInformation), systemImage: "calendar")
                status
                leaveRows
                timeRows
            }
        }
    }

    private var leaveRows: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if let siteName = details.siteName {
                InfoRow(localizer(.siteName), value: siteName)
            }
            InfoRow(localizer(.leaveTypeLabel), value: typeText)
            InfoRow(localizer(.appliedByLabel), value: details.appliedBy)
            InfoRow(localizer(.appliedByRoleLabel), value: localizer(details.appliedByRole))
        }
    }

    private var timeRows: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            InfoRow(localizer(.durationLabel), value: localizer(details.duration.title))
            InfoRow(localizer(.totalDaysLabel), value: details.dayCount.number + " " + localizer(.days))
            InfoRow(localizer(.appliedOnLabel), value: details.appliedOn)
            InfoRow(localizer(.leaveDateLabel), value: details.leaveDates)
        }
    }

    private var status: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            HStack(spacing: MahamSpacing.small) {
                Text(localizer(.leaveStatusLabel) + ":")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskBadge(text: localizer(details.status.title), tint: details.status.tint)
            }
            if let steps = details.steps {
                Text(localizer(.siteApproval) + ": " + localizer(steps.site.title))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                Text(localizer(.companyApproval) + ": " + localizer(steps.company.title))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var typeText: String {
        let name: String = localizer(details.typeName)
        guard let code = details.typeCode else { return name }
        return name + " (" + code + ")"
    }
}

/// The leave's activity: its status and when it was raised.
private struct LeaveTimelineView: View {
    let steps: [LeaveTimelineStep]

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(steps) { (step: LeaveTimelineStep) in
                LeaveTimelineRow(step: step, isLast: step.id == steps.last?.id)
            }
        }
    }
}

private struct LeaveTimelineRow: View {
    let step: LeaveTimelineStep
    let isLast: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            VStack(spacing: 0) {
                Image(systemName: step.symbol)
                    .font(MahamFont.caption)
                    .foregroundStyle(step.tint.color)
                    .frame(width: 32, height: 32)
                    .background(step.tint.color.opacity(0.1), in: Circle())
                    .accessibilityHidden(true)
                if !isLast {
                    Rectangle()
                        .fill(MahamColor.textPrimary.opacity(0.15))
                        .frame(width: 2)
                        .frame(maxHeight: .infinity)
                }
            }
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                ForEach(step.lines.indices, id: \.self) { (index: Int) in
                    Text(localizer(step.lines[index]))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .padding(.top, MahamSpacing.xSmall)
            .padding(.bottom, isLast ? 0 : MahamSpacing.large)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    private var title: String {
        let text: String = localizer(step.title)
        guard step.capitalizesTitle else { return text }
        return text.prefix(1).uppercased() + text.dropFirst()
    }
}
