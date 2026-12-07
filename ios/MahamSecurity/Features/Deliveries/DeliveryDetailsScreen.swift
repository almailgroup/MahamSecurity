import MahamCore
import MahamFeatures
import SwiftUI

/// One delivery in full: what it is, where it stands, its history with the proof, and the
/// steps the guard can take.
struct DeliveryDetailsScreen: View {
    let deliveryID: String
    /// The list's row, shown while the delivery is fetched again.
    var initial: Delivery?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: DeliveryDetailsModel?

    var body: some View {
        Group {
            if let model {
                DeliveryDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.deliveryDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeDeliveryDetailsModel(deliveryID: deliveryID, initial: initial)
            }
        }
    }
}

/// Which sheet of the details is open.
private enum DeliverySheet: Identifiable {
    case accept
    case transfer
    case receive

    var id: Self { self }
}

private struct DeliveryDetailsContent: View {
    let model: DeliveryDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var sheet: DeliverySheet?
    @State private var viewer: AttachmentRequest?

    var body: some View {
        if model.canView {
            content
                .task {
                    await model.loadIfNeeded()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var content: some View {
        if model.delivery != nil {
            details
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

    private var details: some View {
        MahamScreen(onRefresh: { await model.load() }) {
            if let summary = model.summary(languageCode: localizer.language.code) {
                DeliverySummaryCard(summary: summary, hints: model.hints)
            }
            DeliveryHistoryCard(entries: model.history(languageCode: localizer.language.code)) { (file: TaskAttachment) in
                viewer = AttachmentRequest(attachment: file)
            }
        }
        .safeAreaInset(edge: .bottom) {
            if model.hasActions {
                DeliveryActionsBar(model: model) { (chosen: DeliverySheet) in
                    sheet = chosen
                }
            }
        }
        .overlay {
            if model.isWorking {
                BlockingLoaderView()
            }
        }
        .sheet(item: $sheet) { (chosen: DeliverySheet) in
            sheetContent(chosen)
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    @ViewBuilder
    private func sheetContent(_ chosen: DeliverySheet) -> some View {
        switch chosen {
        case .accept:
            DeliveryCommentSheet(
                title: localizer(.deliveryAccept),
                saveTitle: localizer(.deliveryAccept),
                isSaving: model.isWorking
            ) { (comment: String) in
                sheet = nil
                Task {
                    await model.accept(comment: comment)
                }
            }
        case .transfer:
            DeliveryTransferSheet(deliveryID: model.deliveryID) { (updated: Delivery) in
                model.transferred(updated)
            }
        case .receive:
            DeliveryProofSheet(purpose: .receive(deliveryID: model.deliveryID)) { (updated: Delivery) in
                model.received(updated)
            }
        }
    }
}

/// The steps the guard can take, at the bottom of the screen.
private struct DeliveryActionsBar: View {
    let model: DeliveryDetailsModel
    let onOpen: (DeliverySheet) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            if model.canAccept {
                MahamButton(localizer(.deliveryAccept), systemImage: "checkmark", size: .key) {
                    onOpen(.accept)
                }
            }
            if model.canTransfer {
                MahamButton(localizer(.deliveryTransfer), systemImage: "arrow.left.arrow.right", kind: .secondary, size: .key) {
                    onOpen(.transfer)
                }
            }
            if model.canReceive {
                MahamButton(localizer(.deliveryMarkReceived), systemImage: "checkmark", size: .key) {
                    onOpen(.receive)
                }
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
    }
}

/// What the delivery is, and the lines that explain what comes next.
private struct DeliverySummaryCard: View {
    let summary: DeliveryDetailsSummary
    let hints: [LKey]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                InfoRow(localizer(.deliveryStatus), value: localizer(summary.statusTitle))
                InfoRow(localizer(.deliveryOrigin), value: localizer(summary.originTitle))
                InfoRow(localizer(.deliveryKind), value: summary.typeTitle)
                InfoRow(localizer(.deliverySite), value: summary.siteName)
                InfoRow(localizer(.deliveryGuard), value: summary.guardName)
                if let expectedAt = summary.expectedAt {
                    InfoRow(localizer(.deliveryExpectedTime), value: expectedAt)
                }
                if let comment = summary.comment {
                    InfoRow(localizer(.deliveryComment), value: comment)
                }
                ForEach(hints, id: \.self) { (hint: LKey) in
                    Text(localizer(hint))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, MahamSpacing.xSmall)
                }
            }
        }
    }
}

/// The history of the delivery, from the oldest step, as a timeline.
private struct DeliveryHistoryCard: View {
    let entries: [DeliveryHistoryEntry]
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.deliveryHistory), systemImage: "clock.arrow.circlepath")
                if entries.isEmpty {
                    Text(localizer(.deliveryNoHistory))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, MahamSpacing.large)
                } else {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(entries) { (entry: DeliveryHistoryEntry) in
                            DeliveryHistoryRow(entry: entry, isLast: entry.id == entries.last?.id, onOpen: onOpen)
                        }
                    }
                }
            }
        }
    }
}

private struct DeliveryHistoryRow: View {
    let entry: DeliveryHistoryEntry
    let isLast: Bool
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            marker
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(entry.title))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let comment = entry.comment {
                    Text(comment)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if !entry.files.isEmpty {
                    AttachmentStrip(attachments: entry.files, onOpen: onOpen)
                        .padding(.vertical, MahamSpacing.xSmall)
                }
                Text(entry.byline)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .padding(.bottom, MahamSpacing.medium)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        // The line under the marker reaches as far down as the step's text.
        .fixedSize(horizontal: false, vertical: true)
    }

    private var marker: some View {
        VStack(spacing: 0) {
            Circle()
                .fill(entry.tint.color.opacity(0.3))
                .overlay {
                    Circle().strokeBorder(entry.tint.color, lineWidth: 2)
                }
                .frame(width: 15, height: 15)
                .padding(.vertical, MahamSpacing.xSmall)
                .accessibilityHidden(true)
            if !isLast {
                Rectangle()
                    .fill(MahamColor.outlineStrong.opacity(0.4))
                    .frame(width: 1.5)
                    .frame(maxHeight: .infinity)
                    .accessibilityHidden(true)
            }
        }
    }
}
