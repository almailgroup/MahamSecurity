import MahamCore
import MahamFeatures
import SwiftUI

/// One complaint in full: what was raised with its files, the answer, whom it is
/// assigned to, and its history.
struct ComplaintDetailsScreen: View {
    let complaintID: String
    /// The list's row, shown while the complaint is fetched again.
    var initial: Complaint?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ComplaintDetailsModel?

    var body: some View {
        Group {
            if let model {
                ComplaintDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.complaintDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeComplaintDetailsModel(complaintID: complaintID, initial: initial)
            }
        }
    }
}

private struct ComplaintDetailsContent: View {
    let model: ComplaintDetailsModel

    @Environment(NavigationState.self) private var navigation
    @State private var viewer: AttachmentRequest?
    @State private var approval: ComplaintApprovalRequest?

    var body: some View {
        if model.canView {
            content
                .task {
                    await model.loadIfNeeded()
                }
                .onAppear {
                    Task {
                        await model.reappeared()
                    }
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var content: some View {
        if let card = model.card {
            details(card)
        } else {
            switch model.phase {
            case .failed(let summary):
                ErrorStateView(summary) {
                    Task {
                        await model.load()
                    }
                }
                .frame(maxHeight: .infinity)
            case .idle, .loading, .loaded:
                LoadingStateView()
            }
        }
    }

    private func details(_ card: ComplaintCard) -> some View {
        MahamScreen(onRefresh: { await model.load() }) {
            ComplaintCardView(
                card: card,
                details: ComplaintCardDetails(
                    description: model.description,
                    attachments: model.attachments,
                    reply: model.replyText,
                    replyAttachments: model.replyAttachments
                ),
                onOpen: {},
                onApprove: approve,
                onReply: { model.openReply() },
                onEdit: { model.openEdit() },
                onDelete: {},
                onOpenFile: { (file: TaskAttachment) in viewer = AttachmentRequest(attachment: file) }
            )
            ComplaintHistoryCard(items: model.history, isLoading: model.isLoadingHistory)
            if model.isClosed {
                ClosedComplaintNote()
            }
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
        .sheet(item: $approval) { (request: ComplaintApprovalRequest) in
            ComplaintAssignSheet(complaint: request.complaint, isReassignment: request.isReassignment) {
                Task {
                    await model.approved()
                }
            }
        }
    }

    private func approve() {
        guard let complaint = model.complaint else { return }
        approval = ComplaintApprovalRequest(complaint: complaint, isReassignment: model.approvalIsReassignment)
    }
}

/// "This complaint is closed" under the history.
private struct ClosedComplaintNote: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        Text(localizer(.complaintClosedMessage))
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textSecondary)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.vertical, MahamSpacing.normal)
    }
}

/// "Complaint History": each step with its colour, what happened, and who and when.
private struct ComplaintHistoryCard: View {
    let items: [ComplaintHistoryItem]
    let isLoading: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.complaintHistory), systemImage: "clock.arrow.circlepath")
                if isLoading {
                    ProgressView()
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, MahamSpacing.normal)
                        .accessibilityLabel(localizer(.loading))
                } else if items.isEmpty {
                    Text(localizer(.noHistoryFound))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, MahamSpacing.normal)
                } else {
                    timeline
                }
            }
        }
    }

    private var timeline: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(items) { (item: ComplaintHistoryItem) in
                ComplaintHistoryStep(item: item, isLast: item.id == items.last?.id)
            }
        }
    }
}

private struct ComplaintHistoryStep: View {
    let item: ComplaintHistoryItem
    let isLast: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            marker
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(item.title))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer.composed(item.sentence))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                Text(item.byline)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.bottom, isLast ? 0 : MahamSpacing.medium)
            .accessibilityElement(children: .combine)
        }
    }

    private var marker: some View {
        VStack(spacing: 0) {
            Circle()
                .fill(item.tint.color.opacity(0.3))
                .overlay {
                    Circle().strokeBorder(item.tint.color, lineWidth: 2)
                }
                .frame(width: 15, height: 15)
                .padding(.vertical, MahamSpacing.xSmall)
            if !isLast {
                Rectangle()
                    .fill(MahamColor.textPrimary.opacity(0.15))
                    .frame(width: 1.5)
                    .frame(maxHeight: .infinity)
            }
        }
        .frame(width: 20)
        .accessibilityHidden(true)
    }
}
