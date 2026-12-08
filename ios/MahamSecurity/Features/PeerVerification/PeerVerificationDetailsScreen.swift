import MahamCore
import MahamFeatures
import SwiftUI

/// One check in full: the photo for those who may see it, the people, the site, the times,
/// the status and the notes, with "Close" and "Assign again" when they apply.
struct PeerVerificationDetailsScreen: View {
    let record: PeerVerification

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PeerVerificationDetailsModel?

    var body: some View {
        Group {
            if let model {
                PeerVerificationDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.viewDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePeerVerificationDetailsModel(record: record)
            }
        }
    }
}

private struct PeerVerificationDetailsContent: View {
    let model: PeerVerificationDetailsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var showsClose: Bool = false
    @State private var photo: AttachmentRequest?

    var body: some View {
        if model.canView {
            content
                .safeAreaInset(edge: .bottom) {
                    if model.canClose || model.canReassign {
                        actions
                    }
                }
                .sheet(isPresented: $showsClose) {
                    PeerVerificationCloseSheet(model: model)
                }
                .fullScreenCover(item: $photo) { (request: AttachmentRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
                .overlay {
                    if model.isClosing {
                        BlockingLoaderView()
                    }
                }
                .onAppear {
                    model.reappeared()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        let details: PeerVerificationDetails = model.details(languageCode: localizer.language.code)
        return MahamScreen {
            if let url = app.configuration.attendancePhotoURL(details.photoPath) {
                photoButton(url)
            }
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    detail(localizer(.employee), details.employee)
                    detail(localizer(.peerVerificationColleague), details.colleagues)
                    detail(localizer(.assignedBy), details.assignedBy)
                    detail(localizer(.siteName), details.site)
                    detail(localizer(.deadline), details.deadline)
                    detail(localizer(.peerVerificationPhotoTime), details.photoTime)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(localizer(.status))
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                        statusLine(details)
                    }
                    if let note = details.submitNote {
                        detail(localizer(.note), note)
                    }
                    if let note = details.reviewNote {
                        detail(localizer(.peerVerificationReviewNote), note)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private func statusLine(_ details: PeerVerificationDetails) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            TaskBadge(text: localizer(details.status.title), tint: details.status.tint)
            if let failure = details.failure {
                Text(localizer(failure.title))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }

    private func photoButton(_ url: URL) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.peerVerificationPhoto))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Button {
                photo = AttachmentRequest(attachment: TaskAttachment(
                    id: model.record.id,
                    name: localizer(.peerVerificationPhoto),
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
                            .font(.system(size: MahamIconSize.illustration))
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                .frame(width: 180, height: 180)
                .background(MahamColor.surfaceMuted)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.peerVerificationPhoto))
        }
    }

    private func detail(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            if model.canReassign {
                MahamButton(localizer(.assignPeerVerificationAgain), systemImage: "arrow.clockwise", size: .key) {
                    model.reassign()
                }
            }
            if model.canClose {
                MahamButton(localizer(.close), systemImage: "xmark.circle", kind: .secondary, size: .key) {
                    showsClose = true
                }
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
    }
}

/// "Close", with an optional review note of at most 500 characters.
private struct PeerVerificationCloseSheet: View {
    let model: PeerVerificationDetailsModel

    @State private var note: String = ""
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.close)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextArea(
                    localizer(.peerVerificationReviewNote),
                    text: $note,
                    prompt: localizer(.peerVerificationReviewNote),
                    maxLength: PeerVerificationRules.noteLimit
                )
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.close), systemImage: "xmark.circle", size: .key, isLoading: model.isClosing) {
                        let text: String = note
                        dismiss()
                        Task {
                            await model.close(note: text)
                        }
                    }
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                }
            }
        }
    }
}
