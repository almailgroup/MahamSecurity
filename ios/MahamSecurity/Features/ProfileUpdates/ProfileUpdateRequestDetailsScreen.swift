import MahamCore
import MahamFeatures
import SwiftUI

/// One profile update request in full: who asked, the site, each change with its current
/// and new value, the rejection reason, and approve and reject while the viewer's step is
/// open.
struct ProfileUpdateRequestDetailsScreen: View {
    let requestID: String
    /// The list's row, shown while the request is fetched again.
    var initial: ProfileUpdateRequest?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ProfileUpdateDetailsModel?

    var body: some View {
        Group {
            if let model {
                ProfileUpdateDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.profileUpdateRequests))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeProfileUpdateDetailsModel(requestID: requestID, initial: initial)
            }
        }
    }
}

private struct ProfileUpdateDetailsContent: View {
    let model: ProfileUpdateDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?
    @State private var showsReject: Bool = false
    @State private var picture: PictureRequest?

    var body: some View {
        if model.canView {
            content
                .task {
                    await model.loadIfNeeded()
                }
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.isSubmitting {
                        BlockingLoaderView()
                    }
                }
                .sheet(isPresented: $showsReject) {
                    rejectSheet
                }
                .fullScreenCover(item: $picture) { (request: PictureRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var content: some View {
        if let summary = model.summary {
            details(summary)
        } else {
            switch model.phase {
            case .failed(let failure):
                ErrorStateView(failure) {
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

    private func details(_ summary: ProfileUpdateSummary) -> some View {
        MahamScreen(onRefresh: { await model.load() }) {
            ProfileUpdateSummaryCard(summary: summary, onOpenPicture: showPicture)
            if !model.rows.isEmpty {
                ProfileUpdateChangesCard(rows: model.rows, onOpenPicture: showPicture)
            }
            if let reason = model.rejectionReason {
                ProfileUpdateRejectionBox(reason: reason)
            }
        }
        .safeAreaInset(edge: .bottom) {
            if model.canDecide {
                DecisionButtons(onApprove: askToApprove, onReject: { showsReject = true })
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.vertical, MahamSpacing.small)
            }
        }
    }

    private var rejectSheet: some View {
        RejectReasonSheet(
            title: localizer(.rejectProfileRequestTitle),
            fieldLabel: localizer(.rejectionReasonRequired),
            prompt: localizer(.rejectionReasonHint),
            validate: { (reason: String) -> DisplayText? in ProfileUpdateDetailsModel.rejectionError(for: reason) },
            onSubmit: { (reason: String) in
                showsReject = false
                Task {
                    await model.reject(reason: reason)
                }
            },
            header: {
                if let summary = model.summary {
                    ProfileUpdateSummaryCard(summary: summary, onOpenPicture: nil)
                }
            }
        )
    }

    private func askToApprove() {
        confirmation = ConfirmationRequest(
            title: localizer(.approveRequestTitle),
            message: localizer(.approveRequestDescription),
            confirmTitle: localizer(.approve)
        ) {
            Task {
                await model.approve()
            }
        }
    }

    private func showPicture(_ url: URL, name: String) {
        picture = PictureRequest(attachment: TaskAttachment(id: url.absoluteString, name: name, url: url, kind: .image, previewURL: url))
    }
}

/// A picture to open full screen.
private struct PictureRequest: Identifiable {
    let id = UUID()
    let attachment: TaskAttachment
}

/// The employee, the site, the day of the request and how each step stands.
private struct ProfileUpdateSummaryCard: View {
    let summary: ProfileUpdateSummary
    let onOpenPicture: ((URL, String) -> Void)?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(spacing: MahamSpacing.medium) {
                    avatar
                    Text(summary.name)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                MahamRowDivider()
                InfoRow(localizer(.site), value: summary.siteName, systemImage: "building.2")
                InfoRow(localizer(.requestedOn), value: summary.requestedText, systemImage: "calendar")
                MahamRowDivider()
                ProfileUpdateStatusRow(siteStatus: summary.siteStatus, companyStatus: summary.companyStatus)
            }
        }
    }

    @ViewBuilder
    private var avatar: some View {
        if let url = summary.imageURL, let onOpenPicture {
            Button {
                onOpenPicture(url, summary.name)
            } label: {
                AvatarView(name: summary.name, imageURL: url)
                    .frame(minWidth: MahamSize.minimumTapTarget, minHeight: MahamSize.minimumTapTarget)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(summary.name)
        } else {
            AvatarView(name: summary.name, imageURL: summary.imageURL)
        }
    }
}

/// "Requested Changes": each field with its current and new value.
private struct ProfileUpdateChangesCard: View {
    let rows: [ProfileUpdateChangeRow]
    let onOpenPicture: (URL, String) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(localizer(.requestedChangesCaps).capitalized)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                ForEach(rows) { (row: ProfileUpdateChangeRow) in
                    MahamRowDivider()
                    ProfileUpdateChangeView(row: row, onOpenPicture: onOpenPicture)
                }
            }
        }
    }
}

/// One change: the field, and its current value beside the new one.
private struct ProfileUpdateChangeView: View {
    let row: ProfileUpdateChangeRow
    let onOpenPicture: (URL, String) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(row.title))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            if row.isPicture {
                pictures
            } else {
                values
            }
        }
    }

    private var values: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                valueBox(localizer(.currentLabel), text: localizer(row.current), isNew: false)
                arrow
                valueBox(localizer(.newLabel), text: localizer(row.requested), isNew: true)
            }
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                valueBox(localizer(.currentLabel), text: localizer(row.current), isNew: false)
                valueBox(localizer(.newLabel), text: localizer(row.requested), isNew: true)
            }
        }
    }

    private var pictures: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            picture(localizer(.currentLabel), url: row.currentPicture)
            arrow
            picture(localizer(.newLabel), url: row.requestedPicture)
        }
        .frame(maxWidth: .infinity)
    }

    private var arrow: some View {
        Image(systemName: "arrow.forward")
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.brand)
            .padding(.top, MahamSpacing.medium)
            .accessibilityHidden(true)
    }

    private func valueBox(_ label: String, text: String, isNew: Bool) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.small)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.small)
                .strokeBorder(isNew ? MahamColor.success : MahamColor.outline, lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }

    private func picture(_ label: String, url: URL?) -> some View {
        VStack(spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Button {
                if let url {
                    onOpenPicture(url, localizer(row.title))
                }
            } label: {
                AvatarView(name: localizer(row.title), imageURL: url, size: 80)
            }
            .buttonStyle(.plain)
            .disabled(url == nil)
            .accessibilityLabel(label + " " + localizer(row.title))
        }
        .frame(maxWidth: .infinity)
    }
}

/// Why the request was rejected.
private struct ProfileUpdateRejectionBox: View {
    let reason: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(localizer(.rejectionReason))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.error)
            Text(reason)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.error.opacity(0.08), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.error.opacity(0.3), lineWidth: 1)
        }
    }
}
