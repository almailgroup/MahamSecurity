import MahamCore
import MahamFeatures
import SwiftUI

/// One asset in full: its facts, photos and history, and the actions the account may
/// take on it.
struct AssetDetailsScreen: View {
    let asset: Asset

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetDetailsModel?

    var body: some View {
        Group {
            if let model {
                AssetDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.assetDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAssetDetailsModel(asset: asset)
            }
        }
    }
}

private struct AssetDetailsContent: View {
    let model: AssetDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var sheet: AssetSheetRequest?
    @State private var viewer: AttachmentRequest?
    @State private var confirmation: ConfirmationRequest?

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
        if model.isLoaded {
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
            AssetFactsCard(model: model) { (photo: TaskAttachment) in
                viewer = AttachmentRequest(attachment: photo)
            }
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    Text(localizer(.assetHistory))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    MahamRowDivider()
                    AssetTimelineView(items: model.history)
                }
            }
        }
        .safeAreaInset(edge: .bottom) {
            AssetDetailsActions(model: model, onAction: perform)
        }
        .overlay {
            if model.isWorking {
                BlockingLoaderView()
            }
        }
        .mahamConfirmation($confirmation)
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
        .sheet(item: $sheet) { (request: AssetSheetRequest) in
            AssetSheetContent(request: request, returnAsksDestination: false) {
                Task {
                    await model.sheetSaved()
                }
            }
        }
    }

    private func perform(_ action: AssetAction) {
        switch action {
        case .viewDetails:
            break
        case .history:
            sheet = .history(model.asset)
        case .edit:
            sheet = .form(model.asset)
        case .assign:
            sheet = .assign(model.asset, isReassignment: false)
        case .returnAsset:
            sheet = .returnAsset(model.asset)
        case .reassign:
            sheet = model.reassignSheet
        case .toggleActive:
            askToToggle()
        case .delete:
            askToDelete()
        }
    }

    private func askToToggle() {
        let question: ActiveToggleQuestion = model.toggleQuestion
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: model.asset.isActiveStatus
        ) {
            Task {
                await model.toggleActive()
            }
        }
    }

    private func askToDelete() {
        confirmation = ConfirmationRequest(
            title: localizer(.assetDeleteTitle),
            message: localizer(.assetDeleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete()
            }
        }
    }
}

/// The actions under the details, once they are loaded.
private struct AssetDetailsActions: View {
    let model: AssetDetailsModel
    let onAction: (AssetAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if !model.actions.isEmpty {
            TaskActionBar(actions: items)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
                .frame(maxWidth: .infinity)
        }
    }

    private var items: [TaskActionItem] {
        model.actions.map { (action: AssetAction) in
            TaskActionItem(
                id: action.id,
                title: localizer(AssetActionText.title(action, isActive: model.asset.isActiveStatus)),
                tint: action.isDestructive ? .danger : .brand,
                perform: { onAction(action) }
            )
        }
    }
}

/// The asset: name, serial number, where it is, and its facts and photos.
private struct AssetFactsCard: View {
    let model: AssetDetailsModel
    let onOpenPhoto: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(model.name)
                            .font(MahamFont.heading)
                            .foregroundStyle(MahamColor.textPrimary)
                        Text(model.serial)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if let holdingTitle = model.holdingTitle {
                        TaskBadge(text: localizer(holdingTitle), tint: model.holdingTint)
                    }
                }
                DetailField(title: localizer(.assetCategory), value: model.category)
                DetailField(title: localizer(.assetCondition), value: model.condition.map { (key: LKey) in localizer(key) } ?? AssetText.dash)
                DetailField(title: localizer(.assetCurrentHolder), value: model.holder ?? localizer(.assetCompanyPool))
                DetailField(title: localizer(.site), value: model.siteName)
                DetailField(title: localizer(.createdByLabel), value: model.addedBy)
                DetailField(title: localizer(.createdDate), value: model.createdText)
                DetailField(title: localizer(.assetDescription), value: model.description)
                if model.hasAssignmentLevel {
                    DetailField(
                        title: localizer(.assetActiveAssignment),
                        value: model.assignmentLevel.map { (key: LKey) in localizer(key) } ?? AssetText.dash
                    )
                }
                if !model.photos.isEmpty {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        Text(localizer(.assetPhotos))
                            .font(MahamFont.label)
                            .foregroundStyle(MahamColor.textSecondary)
                        AttachmentGrid(attachments: model.photos, onOpen: onOpenPhoto)
                    }
                }
            }
        }
    }
}
