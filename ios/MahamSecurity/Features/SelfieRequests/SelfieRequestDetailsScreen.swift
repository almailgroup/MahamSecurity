import MahamCore
import MahamFeatures
import SwiftUI

/// One requested selfie in full: the other actions of its shift, the request, the steps, the
/// reasons, the selfie, the decision and the history. The company may revoke the day's final
/// action here.
struct SelfieRequestDetailsScreen: View {
    let request: SelfieRequest

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SelfieRequestDetailsModel?

    var body: some View {
        Group {
            if let model {
                SelfieRequestDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.selfieReminderDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSelfieRequestDetailsModel(request: request)
            }
        }
    }
}

private struct SelfieRequestDetailsContent: View {
    let model: SelfieRequestDetailsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var revoke: SelfieRevokeRequest?
    @State private var photo: AttachmentRequest?

    var body: some View {
        if model.canView {
            content
                .safeAreaInset(edge: .bottom) {
                    if model.canRevoke {
                        MahamButton(localizer(.approvalRevokeCurrentFinal), systemImage: "arrow.uturn.backward", size: .key, role: .destructive) {
                            revoke = SelfieRevokeRequest(request: model.request)
                        }
                        .padding(.horizontal, MahamSpacing.normal)
                        .padding(.vertical, MahamSpacing.small)
                        .frame(maxWidth: MahamSize.readableWidth)
                    }
                }
                .sheet(item: $revoke) { (request: SelfieRevokeRequest) in
                    PenaltyRevokeSheet(model: app.makeSelfieRevokeModel(request: request.request)) {
                        revoke = nil
                        model.revoked()
                    }
                }
                .fullScreenCover(item: $photo) { (request: AttachmentRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
                .task {
                    await model.load()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        let details: SelfieRequestDetails = model.details(languageCode: localizer.language.code)
        return MahamScreen {
            if model.showsExistingActions {
                SelfieExistingActionsPanel(model: model)
            }
            SelfieRequestSummaryCard(details: details)
            SelfieRequestReviewSection(details: details) { (attachment: TaskAttachment) in
                photo = AttachmentRequest(attachment: attachment)
            }
            SelfieRequestHistorySection(model: model)
        }
    }
}

/// The request: who, where, which shift, who sent it, and when.
private struct SelfieRequestSummaryCard: View {
    let details: SelfieRequestDetails

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                SelfieRequestHeader(name: details.employeeName, status: details.status)
                if let site = details.siteName {
                    InfoRow(localizer(.siteName), value: site)
                }
                if let shift = details.shift {
                    InfoRow(localizer(.shift), value: shift)
                }
                InfoRow(localizer(.sentBy), value: localizer(details.sentBy))
                InfoRow(localizer(.sentAt), value: details.sentAt)
                InfoRow(localizer(.deadline), value: details.deadline)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// The steps, the recommendation, the reasons, the selfie and the decision.
private struct SelfieRequestReviewSection: View {
    let details: SelfieRequestDetails
    let onPhoto: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if let steps = details.steps {
                SelfieStepLines(steps: steps, isEscalated: details.isEscalatedToCompany, showsRecommendation: false)
            }
            if let recommendation = details.siteRecommendation {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(localizer(.selfieReminderSiteRecommendation))
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textPrimary)
                    InfoRow(localizer(.selfieReminderDecision), value: localizer(recommendation.decision))
                    if let action = recommendation.action {
                        InfoRow(localizer(.selfieReminderReviewAction), value: localizer(action))
                    }
                }
            }
            if let notes = details.siteReviewNotes {
                block(localizer(.selfieReminderSiteReviewReason), notes)
            }
            if let reason = details.guardReason {
                block(localizer(.selfieReminderGuardReason), reason)
            }
            if let path = details.selfiePath {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(localizer(.selfieReminderUploadedSelfie))
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textPrimary)
                    SelfiePhotoButton(path: path, size: 160, onOpen: onPhoto)
                }
            }
            if let decision = details.decision {
                SelfieDecisionCard(decision: decision)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func block(_ title: String, _ text: String) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

private struct SelfieDecisionCard: View {
    let decision: SelfieDecisionLines

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                InfoRow(localizer(.selfieReminderDecision), value: localizer(decision.decision))
                if let action = decision.action {
                    InfoRow(localizer(.selfieReminderReviewAction), value: localizer(action))
                }
                if let ownership = decision.ownership {
                    TaskBadge(text: localizer(ownership.title), tint: ownership.tint)
                }
                if let amount = decision.penaltyAmount {
                    InfoRow(localizer(.selfieReminderPenaltyAmount), value: amount)
                }
                if let reason = decision.companyReason {
                    InfoRow(localizer(.selfieReminderCompanyReviewReason), value: reason)
                }
                InfoRow(localizer(.selfieReminderReviewedAt), value: decision.reviewedAt)
            }
        }
    }
}

/// "Action history" of this request.
private struct SelfieRequestHistorySection: View {
    let model: SelfieRequestDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.selfieReminderActionHistory))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(localizer(.selfieReminderHistoryThisReminder))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            lines
        }
    }

    @ViewBuilder
    private var lines: some View {
        let entries: [SelfieHistoryLine] = model.historyLines(languageCode: localizer.language.code)
        if model.isLoadingHistory {
            ProgressView()
                .frame(maxWidth: .infinity)
                .accessibilityLabel(localizer(.loading))
        } else if entries.isEmpty {
            Text(localizer(.selfieReminderActionHistoryEmpty))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            ForEach(entries) { (entry: SelfieHistoryLine) in
                SelfieHistoryLineView(entry: entry)
            }
        }
    }
}

private struct SelfieHistoryLineView: View {
    let entry: SelfieHistoryLine

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(entry.time)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                Text(eventText)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                if let amount = entry.penaltyAmount {
                    Text(localizer(.selfieReminderPenaltyAmount) + ": " + amount)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if let remark = entry.remark {
                    Text(remark)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let changedBy = entry.changedBy {
                    Text(localizer(.selfieReminderChangedBy) + " " + changedBy)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var eventText: String {
        let event: String = localizer(entry.event)
        guard let action = entry.action else { return event }
        return event + " \u{00B7} " + localizer(action)
    }
}

/// "Existing actions found": the other actions of the shift, as rows that open and close.
private struct SelfieExistingActionsPanel: View {
    let model: SelfieRequestDetailsModel

    @Environment(Localizer.self) private var localizer
    @State private var isExpanded: Bool = true

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            if model.isLoadingHistory {
                VStack(spacing: MahamSpacing.small) {
                    ProgressView()
                    Text(localizer(.selfieExistingActionsLoading))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                .frame(maxWidth: .infinity)
            } else {
                DisclosureGroup(isExpanded: $isExpanded) {
                    rows
                } label: {
                    Label(localizer(.attendanceApprovalExistingActionsFound), systemImage: "list.clipboard")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                .tint(MahamColor.textSecondary)
            }
        }
    }

    private var rows: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Label(localizer(model.existingActionsWarning), systemImage: "exclamationmark.triangle")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, MahamSpacing.small)
            ForEach(model.existingActionRows(languageCode: localizer.language.code)) { (row: SelfieExistingActionRow) in
                SelfieExistingActionView(row: row)
            }
        }
    }
}

/// One of the shift's other actions. The Flutter table's seven columns read as lines here,
/// which fit a phone at every text size. The attendance approval screens show theirs alike.
struct SelfieExistingActionView: View {
    let row: SelfieExistingActionRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            HStack(spacing: MahamSpacing.small) {
                Text("#" + row.number)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textPrimary)
                TaskBadge(text: localizer(row.requestType), tint: .brand)
            }
            InfoRow(localizer(.selfieExistingActionScheduledTime), value: row.scheduledTime)
            InfoRow(localizer(.selfieExistingActionActualTime), value: localizer(row.actualTimeLabel) + ": " + row.actualTime)
            InfoRow(localizer(.attendanceApprovalActionColumn), value: localizer(row.action))
            InfoRow(localizer(.selfieExistingActionBy), value: actorText)
            InfoRow(localizer(.selfieExistingActionDateTime), value: row.performedAt)
        }
        .padding(MahamSpacing.small)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }

    private var actorText: String {
        guard let role = row.actorRole else { return row.actorName }
        return row.actorName + " (" + localizer(role) + ")"
    }
}
