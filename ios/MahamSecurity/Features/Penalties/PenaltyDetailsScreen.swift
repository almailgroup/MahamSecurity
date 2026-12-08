import MahamCore
import MahamFeatures
import SwiftUI

/// One penalty in full: the status, the person, the penalty itself and its decision, with
/// approve and reject, or revoke, for reviewers.
struct PenaltyDetailsScreen: View {
    let penalty: Penalty

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PenaltyDetailsModel?

    var body: some View {
        Group {
            if let model {
                PenaltyDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.penaltyDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePenaltyDetailsModel(penalty: penalty)
            }
        }
    }
}

private struct PenaltyDetailsContent: View {
    let model: PenaltyDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var viewer: AttachmentRequest?
    @State private var decision: PenaltyDecisionRequest?

    var body: some View {
        if model.canView {
            details
                .task {
                    await model.loadIfNeeded()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var details: some View {
        MahamScreen(onRefresh: { await model.load() }) {
            PenaltyStatusCard(model: model)
            PenaltyPersonCard(model: model)
            PenaltyInformationCard(model: model) { (file: TaskAttachment) in
                viewer = AttachmentRequest(attachment: file)
            }
        }
        .safeAreaInset(edge: .bottom) {
            PenaltyDetailsActions(model: model) { (kind: PenaltyDecisionRequest.Kind) in
                decision = PenaltyDecisionRequest(kind: kind, penalty: model.penalty)
            }
        }
        .overlay {
            if model.isWorking {
                BlockingLoaderView()
            }
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
        .sheet(item: $decision) { (request: PenaltyDecisionRequest) in
            PenaltyDecisionSheet(
                request: request,
                makeRevokeModel: { model.makeRevokeModel() },
                onApprove: { (amount: Double) in
                    decision = nil
                    Task {
                        await model.approve(amount: amount)
                    }
                },
                onReject: { (reason: String) in
                    decision = nil
                    Task {
                        await model.reject(reason: reason)
                    }
                },
                onRevoked: {
                    decision = nil
                    Task {
                        await model.revoked()
                    }
                }
            )
        }
    }
}

/// Reject and Approve while the penalty waits, Revoke once it is approved.
private struct PenaltyDetailsActions: View {
    let model: PenaltyDetailsModel
    let onDecide: (PenaltyDecisionRequest.Kind) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if !actions.isEmpty {
            TaskActionBar(actions: actions)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
                .frame(maxWidth: .infinity)
        }
    }

    private var actions: [TaskActionItem] {
        if model.showsReview {
            return [
                TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true, perform: { onDecide(.reject) }),
                TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), isKey: true, perform: { onDecide(.approve) }),
            ]
        }
        if model.showsRevoke {
            return [TaskActionItem(id: "revoke", title: localizer(.revoke).uppercased(), tint: .danger, perform: { onDecide(.revoke) })]
        }
        return []
    }
}

private struct PenaltyStatusCard: View {
    let model: PenaltyDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            HStack(spacing: MahamSpacing.medium) {
                Text(localizer(.status))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                TaskBadge(text: localizer(model.statusTitle), tint: model.statusTint)
            }
        }
    }
}

private struct PenaltyPersonCard: View {
    let model: PenaltyDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(localizer(.employee))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                MahamRowDivider()
                DetailField(title: localizer(.employee), value: model.personName)
                if let mobile = model.mobile {
                    DetailField(title: localizer(.mobileNumber), value: DirectionalText.leftToRight(mobile))
                }
                if let email = model.email {
                    DetailField(title: localizer(.emailLabel), value: email)
                }
            }
        }
    }
}

private struct PenaltyInformationCard: View {
    let model: PenaltyDetailsModel
    let onOpenFile: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(localizer(.penaltyInformation))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                MahamRowDivider()
                if let optionName = model.optionName(languageCode: localizer.language.code) {
                    DetailField(title: localizer(.penaltyOption), value: optionName)
                }
                DetailField(title: localizer(.site), value: model.siteName)
                DetailField(title: localizer(.createdByLabel), value: model.createdBy)
                DetailField(title: localizer(.createdDate), value: model.createdText)
                DetailField(title: localizer(.penaltyComments), value: model.comments)
                PenaltyPlaceField(state: model.place)
                if !model.attachments.isEmpty {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        Text(localizer(.documentsAttachments))
                            .font(MahamFont.label)
                            .foregroundStyle(MahamColor.textSecondary)
                        AttachmentGrid(attachments: model.attachments, onOpen: onOpenFile)
                    }
                }
                PenaltyAmountField(title: localizer(.penaltyAmountLabel), value: model.amountText)
                if let approved = model.approvedAmountText {
                    PenaltyAmountField(title: localizer(.penaltyCompanyApprovedAmount), value: approved)
                }
                if let reason = model.rejectReason {
                    DetailField(title: localizer(.rejectReason), value: reason)
                }
                PenaltyRevocationFields(model: model)
            }
        }
    }
}

/// Where the penalty was raised: the address, found from the stored position.
private struct PenaltyPlaceField: View {
    let state: PenaltyPlaceState

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch state {
        case .none:
            EmptyView()
        case .looking:
            HStack(spacing: MahamSpacing.small) {
                ProgressView()
                Text(localizer(.locationInformation))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .accessibilityElement(children: .combine)
        case .found(let address):
            DetailField(title: localizer(.locationInformation), value: address)
        }
    }
}

/// An amount in the accent colour, as the Flutter screen stresses it.
private struct PenaltyAmountField: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.brand)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// Who revoked the penalty, when, and why.
private struct PenaltyRevocationFields: View {
    let model: PenaltyDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if let revocation = model.revocation {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(localizer(.revokeDetails))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                DetailField(title: localizer(.revokedByLabel), value: revocation.by)
                DetailField(title: localizer(.revokedAt), value: revocation.at)
                DetailField(title: localizer(.revokeReason), value: revocation.reason)
            }
        }
    }
}
