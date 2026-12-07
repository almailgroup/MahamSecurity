import MahamCore
import MahamFeatures
import SwiftUI

/// A support ticket's conversation, from a list or a notification.
struct SupportTicketConversationScreen: View {
    enum Source {
        case ticket(SupportTicket)
        case notification(SupportTicketArguments)
    }

    let route: Route
    let source: Source

    @Environment(AppEnvironment.self) private var app
    @State private var model: SupportTicketConversationModel?

    var body: some View {
        Group {
            if let model {
                SupportConversationContent(model: model, route: route)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                switch source {
                case .ticket(let ticket):
                    model = app.makeSupportTicketConversationModel(ticket: ticket)
                case .notification(let arguments):
                    model = app.makeSupportTicketConversationModel(arguments: arguments)
                }
            }
        }
    }
}

private struct SupportConversationContent: View {
    let model: SupportTicketConversationModel
    let route: Route

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?
    @State private var attachment: AttachmentRequest?

    var body: some View {
        Group {
            if model.canView {
                messages
                    .safeAreaInset(edge: .bottom, spacing: 0) {
                        SupportConversationFooter(model: model)
                    }
            } else {
                AccessDeniedView(goBack: { navigation.pop() })
            }
        }
        .navigationTitle(model.title)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                if let status = model.shownStatus {
                    SupportStatusChip(status: status)
                }
                if model.showsCloseAction {
                    closeMenu
                }
            }
        }
        .mahamConfirmation($confirmation)
        .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
        .overlay {
            if model.isClosing {
                BlockingLoaderView()
            }
        }
        .task {
            guard model.canView else { return }
            await model.start()
        }
        .onDisappear {
            if !navigation.isOnStack(route) {
                model.close()
            }
        }
    }

    @ViewBuilder
    private var messages: some View {
        if model.isLoading && model.messages.isEmpty {
            LoadingStateView()
        } else {
            SupportMessageList(model: model) { (file: TaskAttachment) in
                attachment = AttachmentRequest(attachment: file)
            }
        }
    }

    private var closeMenu: some View {
        Menu {
            Button(role: .destructive) {
                askToClose()
            } label: {
                Label(localizer(.close), systemImage: "xmark.circle")
            }
        } label: {
            Image(systemName: "ellipsis.circle")
        }
        .accessibilityLabel(localizer(.moreActions))
    }

    private func askToClose() {
        confirmation = ConfirmationRequest(
            title: localizer(.close),
            message: localizer(.areYouSureYouWantToCloseThisTicket),
            confirmTitle: localizer(.close),
            isDestructive: true
        ) {
            Task {
                await model.closeTicket()
            }
        }
    }
}

/// The messages oldest first, scrolled to the newest, loading older ones at the top.
private struct SupportMessageList: View {
    let model: SupportTicketConversationModel
    let onOpen: (TaskAttachment) -> Void

    var body: some View {
        let rows: [SupportMessageRow] = model.rows
        ScrollViewReader { (proxy: ScrollViewProxy) in
            ScrollView {
                LazyVStack(spacing: MahamSpacing.xSmall) {
                    if model.isLoading && !model.messages.isEmpty {
                        ProgressView()
                            .padding(MahamSpacing.small)
                    }
                    ForEach(rows) { (row: SupportMessageRow) in
                        SupportMessageView(row: row, onOpen: onOpen)
                            .id(row.id)
                            .onAppear {
                                if row.id == rows.first?.id {
                                    Task {
                                        await model.loadMore()
                                    }
                                }
                            }
                    }
                }
                .padding(MahamSpacing.medium)
            }
            .defaultScrollAnchor(.bottom)
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: model.messages.first?.id) { _, _ in
                if let last: SupportMessageRow = model.rows.last {
                    withAnimation {
                        proxy.scrollTo(last.id, anchor: .bottom)
                    }
                }
            }
        }
    }
}

/// One message: the day's header, the sender's initial on the far side, the text and the
/// files, each with the time.
private struct SupportMessageView: View {
    let row: SupportMessageRow
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.xSmall) {
            if let header = localizer.text(row.dayHeader) {
                Text(header)
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.onBrand)
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.vertical, MahamSpacing.xSmall)
                    .background(MahamColor.brand.opacity(0.8), in: Capsule())
                    .padding(.vertical, MahamSpacing.small)
            }
            HStack(alignment: .bottom, spacing: MahamSpacing.small) {
                if row.isOnViewerSide {
                    Spacer(minLength: MahamSpacing.xxxLarge)
                } else {
                    AvatarView(name: row.senderName, imageURL: row.senderImageURL, size: 32)
                }
                bubbles
                if row.isOnViewerSide {
                    AvatarView(name: row.senderName, imageURL: row.senderImageURL, size: 32)
                } else {
                    Spacer(minLength: MahamSpacing.xxxLarge)
                }
            }
        }
    }

    private var bubbles: some View {
        VStack(alignment: row.isOnViewerSide ? .trailing : .leading, spacing: MahamSpacing.small) {
            if let text = row.text {
                VStack(alignment: .trailing, spacing: 2) {
                    Text(text)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.onBrand)
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    time
                }
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, MahamSpacing.medium)
                .padding(.vertical, MahamSpacing.small)
                .background(MahamColor.brand.opacity(row.isOnViewerSide ? 1 : 0.9), in: RoundedRectangle.mahamRounded(MahamRadius.large))
            }
            ForEach(row.attachments) { (file: TaskAttachment) in
                Button {
                    onOpen(file)
                } label: {
                    SupportFileBubble(file: file, time: row.time)
                }
                .buttonStyle(.plain)
                .disabled(file.url == nil)
                .accessibilityLabel(file.name)
            }
        }
    }

    private var time: some View {
        Text(row.time)
            .font(.caption2)
            .foregroundStyle(MahamColor.onBrand.opacity(0.85))
    }
}

/// A file of a message: the picture, or the video's or document's name.
private struct SupportFileBubble: View {
    let file: TaskAttachment
    let time: String

    var body: some View {
        VStack(alignment: .trailing, spacing: 2) {
            if file.kind == .image, let url = file.previewURL {
                AsyncImage(url: url) { (phase: AsyncImagePhase) in
                    if let image = phase.image {
                        image
                            .resizable()
                            .scaledToFill()
                    } else {
                        MahamColor.surfaceMuted
                    }
                }
                .frame(width: 200, height: 190)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.normal))
            } else {
                HStack(spacing: MahamSpacing.small) {
                    Image(systemName: file.kind == .video ? "play.rectangle.fill" : "doc.richtext")
                        .font(MahamFont.heading)
                    Text(file.name)
                        .font(MahamFont.caption)
                        .lineLimit(3)
                        .multilineTextAlignment(.leading)
                }
                .foregroundStyle(MahamColor.onBrand)
                .frame(maxWidth: 220, alignment: .leading)
            }
            Text(time)
                .font(.caption2)
                .foregroundStyle(MahamColor.onBrand.opacity(0.85))
        }
        .padding(MahamSpacing.small)
        .background(MahamColor.brand, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }
}

/// Below the messages: the composer, "Open again" for a guard's closed ticket, or the
/// notice that the viewer only reads.
private struct SupportConversationFooter: View {
    let model: SupportTicketConversationModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch model.footer {
        case .none:
            EmptyView()
        case .openAgain:
            MahamButton(localizer(.openAgain), systemImage: "arrow.clockwise", size: .key) {
                model.openAgain()
            }
            .padding(MahamSpacing.normal)
            .background(MahamColor.surface)
        case .viewOnly:
            Text(localizer(.ticketApprovedViewOnly))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(MahamSpacing.normal)
                .background(MahamColor.surface)
        case .composer:
            SupportComposer(model: model)
        }
    }
}

private struct SupportComposer: View {
    let model: SupportTicketConversationModel

    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            if !model.files.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: MahamSpacing.small) {
                        ForEach(model.files) { (file: PickedFile) in
                            PickedFileTile(name: file.fileName, imageData: file.isImage ? file.data : nil) {
                                model.removeFile(id: file.id)
                            }
                        }
                    }
                }
            }
            HStack(alignment: .bottom, spacing: MahamSpacing.small) {
                HStack(alignment: .bottom, spacing: 0) {
                    TextField(localizer(.typeSomething), text: text, axis: .vertical)
                        .lineLimit(1...4)
                        .font(MahamFont.body)
                        .padding(.vertical, MahamSpacing.small)
                    Button {
                        pickRequest = FilePickRequest(
                            sources: [.camera, .library, .files],
                            allowsPDF: true,
                            selectionLimit: max(1, SupportTicketFiles.messageRules.maxCount - model.files.count),
                            allowsVideos: true
                        )
                    } label: {
                        Image(systemName: "paperclip")
                            .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                    }
                    .buttonStyle(.plain)
                    .disabled(!model.canAddFiles)
                    .accessibilityLabel(localizer(.uploadFile))
                }
                .padding(.leading, MahamSpacing.normal)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.xLarge))
                Button {
                    Task {
                        await model.send()
                    }
                } label: {
                    ZStack {
                        if model.isSending {
                            ProgressView()
                                .tint(MahamColor.onBrand)
                        } else {
                            Image(systemName: "paperplane.fill")
                                .foregroundStyle(MahamColor.onBrand)
                        }
                    }
                    .frame(width: 52, height: 52)
                    .background(MahamColor.brand, in: Circle())
                }
                .buttonStyle(.plain)
                .disabled(model.isSending)
                .accessibilityLabel(localizer(.send))
            }
        }
        .padding(.horizontal, MahamSpacing.medium)
        .padding(.vertical, MahamSpacing.small)
        .background(MahamColor.surface)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    private var text: Binding<String> {
        Binding(get: { model.text }, set: { (value: String) in model.text = value })
    }
}
