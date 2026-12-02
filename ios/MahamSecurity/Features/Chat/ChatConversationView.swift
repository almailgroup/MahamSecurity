import MahamCore
import MahamFeatures
import SwiftUI

/// One conversation: its messages oldest first, scrolled to the newest, and below them the
/// composer, or why the conversation is closed.
struct ChatConversationView: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer
    @State private var attachment: AttachmentRequest?

    var body: some View {
        messages
            .safeAreaInset(edge: .bottom, spacing: 0) {
                ChatComposerArea(model: model)
            }
            .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
                AttachmentViewer(attachment: request.attachment)
            }
    }

    @ViewBuilder
    private var messages: some View {
        if model.messagesStatus == .loading && model.messages.isEmpty {
            LoadingStateView()
        } else if model.messagesStatus == .error && model.messages.isEmpty {
            StateMessageView(
                systemImage: "exclamationmark.triangle.fill",
                tone: .danger,
                title: localizer(.chatLoadMessagesFailed),
                message: localizer(.chatTryAgain),
                actionTitle: localizer(.retry),
                action: { model.retryMessages() }
            )
        } else if model.messages.isEmpty {
            EmptyStateView(
                title: localizer(.chatNoMessages),
                message: localizer(.chatStartWith, localizer(model.conversationTitle)),
                systemImage: "bubble.left"
            )
        } else {
            ChatMessageList(model: model, onOpen: open)
        }
    }

    private func open(_ tile: ChatMediaTile) {
        guard let url: URL = tile.url else { return }
        let kind: TaskAttachment.Kind
        switch tile.kind {
        case .image: kind = .image
        case .video: kind = .video
        case .pdf, .document, .audio, .other: kind = .document
        }
        attachment = AttachmentRequest(attachment: TaskAttachment(
            id: tile.id,
            name: localizer(tile.title),
            url: url,
            kind: kind,
            previewURL: kind == .video ? tile.thumbnailURL : url
        ))
    }
}

/// The messages, which scroll to the newest when one arrives and to a quoted one on
/// request.
private struct ChatMessageList: View {
    let model: ChatModel
    let onOpen: (ChatMediaTile) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let items: [ChatConversationItem] = model.conversationItems(you: localizer(.chatYou))
        ScrollViewReader { (proxy: ScrollViewProxy) in
            ScrollView {
                LazyVStack(spacing: MahamSpacing.small) {
                    ForEach(items) { (item: ChatConversationItem) in
                        ChatItemView(item: item, model: model, onOpen: onOpen)
                            .id(item.id)
                    }
                }
                .padding(.horizontal, MahamSpacing.medium)
                .padding(.vertical, MahamSpacing.medium)
            }
            .defaultScrollAnchor(.bottom)
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: model.messages.count) { _, _ in
                scrollToEnd(proxy, items: model.conversationItems(you: localizer(.chatYou)))
            }
            .onChange(of: model.scrollRequest) { _, request in
                if let id = request.messageID {
                    withAnimation {
                        proxy.scrollTo(id, anchor: .center)
                    }
                } else {
                    scrollToEnd(proxy, items: items)
                }
            }
        }
    }

    private func scrollToEnd(_ proxy: ScrollViewProxy, items: [ChatConversationItem]) {
        guard let last: ChatConversationItem = items.last else { return }
        withAnimation {
            proxy.scrollTo(last.id, anchor: .bottom)
        }
    }
}

/// A day's chip, a group's system line, or a message.
private struct ChatItemView: View {
    let item: ChatConversationItem
    let model: ChatModel
    let onOpen: (ChatMediaTile) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch item {
        case .day(_, let text):
            Text(localizer(text))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .padding(.horizontal, MahamSpacing.medium)
                .padding(.vertical, MahamSpacing.xSmall)
                .background(MahamColor.surfaceMuted, in: Capsule())
                .frame(maxWidth: .infinity)
                .padding(.vertical, MahamSpacing.xSmall)
        case .system(_, let text):
            Text(localizer(text))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.horizontal, MahamSpacing.large)
        case .message(let bubble):
            ChatBubbleView(bubble: bubble, model: model, onOpen: onOpen)
        }
    }
}

/// Everything under the messages: the reply or edit banner, the files and the position
/// waiting to be sent, and the composer or the closed conversation's notice.
private struct ChatComposerArea: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            if let banner = model.composeBanner {
                ChatComposeBanner(title: localizer(banner.title), preview: banner.preview) {
                    model.cancelComposeExtra()
                }
            }
            if !model.pendingMedia.isEmpty {
                ChatPendingStrip(model: model)
            }
            if let stopped = model.stoppedText {
                Text(localizer(stopped))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(MahamSpacing.medium)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(MahamColor.error.opacity(0.1), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            } else {
                ChatComposer(model: model)
            }
        }
        .padding(.horizontal, MahamSpacing.medium)
        .padding(.vertical, MahamSpacing.small)
        .background(MahamColor.surface)
    }
}

/// "Reply" or "Edit" with what it is about, and a button that drops it.
private struct ChatComposeBanner: View {
    let title: String
    let preview: String
    let onCancel: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            Rectangle()
                .fill(MahamColor.brand)
                .frame(width: 3)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.brand)
                Text(preview)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(1)
            }
            Spacer(minLength: MahamSpacing.small)
            Button(action: onCancel) {
                Image(systemName: "xmark")
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.cancel))
        }
        .frame(minHeight: MahamSize.minimumTapTarget)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }
}

/// The files picked for the next message, each with a button that takes it out.
private struct ChatPendingStrip: View {
    let model: ChatModel

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(model.pendingMedia) { (item: PendingChatMedia) in
                    PickedFileTile(name: item.name, imageData: item.imageData) {
                        model.removePending(id: item.id)
                    }
                }
            }
        }
    }
}

/// The attachment menu, the text field and the send button.
private struct ChatComposer: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?
    @State private var pickSource: ChatAttachmentSource = .photos
    @State private var showsLocation: Bool = false

    var body: some View {
        HStack(alignment: .bottom, spacing: MahamSpacing.small) {
            attachMenu
            TextField(localizer(.chatWriteMessage), text: text, axis: .vertical)
                .lineLimit(1...4)
                .font(MahamFont.body)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(minHeight: MahamSize.minimumTapTarget)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.xLarge))
            sendButton
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            let source: ChatAttachmentSource = pickSource
            Task {
                await model.attach(files, from: source)
            }
        }
        .sheet(isPresented: $showsLocation) {
            ChatLocationPickerSheet { (location: ChatPendingLocation) in
                showsLocation = false
                model.shareLocation(location)
            }
        }
    }

    private var text: Binding<String> {
        Binding(
            get: { model.messageText },
            set: { (value: String) in model.messageText = value }
        )
    }

    private var attachMenu: some View {
        Menu {
            ForEach(ChatAttachmentSource.allCases, id: \.self) { (source: ChatAttachmentSource) in
                Button {
                    pick(source)
                } label: {
                    Label(localizer(source.title), systemImage: Self.symbol(of: source))
                }
            }
        } label: {
            Image(systemName: "paperclip")
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
        }
        .disabled(!model.canAttach)
        .accessibilityLabel(localizer(.uploadDocuments))
    }

    private var sendButton: some View {
        Button {
            model.send()
        } label: {
            ZStack {
                if model.isUploading {
                    ProgressView()
                        .tint(MahamColor.onBrand)
                } else {
                    Image(systemName: "paperplane.fill")
                        .foregroundStyle(MahamColor.onBrand)
                }
            }
            .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
            .background(MahamColor.brand, in: Circle())
        }
        .buttonStyle(.plain)
        .disabled(!model.canSend)
        .accessibilityLabel(localizer(.send))
    }

    private func pick(_ source: ChatAttachmentSource) {
        guard model.mayPick(from: source) else { return }
        pickSource = source
        let limit: Int = max(1, model.remainingFileSlots)
        switch source {
        case .photos:
            pickRequest = FilePickRequest(sources: [.library], allowsPDF: false, selectionLimit: limit, asksForSource: false)
        case .video:
            pickRequest = FilePickRequest(sources: [.library], allowsPDF: false, selectionLimit: limit, allowsVideos: true, allowsImages: false, asksForSource: false)
        case .camera:
            pickRequest = FilePickRequest(sources: [.camera], allowsPDF: false, selectionLimit: 1, asksForSource: false)
        case .pdf:
            pickRequest = FilePickRequest(sources: [.files], allowsPDF: true, selectionLimit: limit, allowsImages: false, asksForSource: false)
        case .document:
            pickRequest = FilePickRequest(sources: [.files], allowsPDF: false, selectionLimit: limit, allowsWordDocuments: true, allowsImages: false, asksForSource: false)
        case .location:
            showsLocation = true
        }
    }

    private static func symbol(of source: ChatAttachmentSource) -> String {
        switch source {
        case .photos: return "photo"
        case .video: return "video"
        case .camera: return "camera"
        case .pdf: return "doc.richtext"
        case .document: return "doc.text"
        case .location: return "mappin.and.ellipse"
        }
    }
}
