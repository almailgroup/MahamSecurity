import MahamCore
import MahamFeatures
import SwiftUI

/// The chat (`/home/chat`): the inbox, and in place of it a conversation, the contacts or
/// a group's screens, as the Flutter chat switches between them on one screen. The back
/// button returns through them the way the Flutter app does; on the inbox it leaves.
struct ChatScreen: View {
    let route: Route
    let initial: ChatOpenArguments?

    @Environment(AppEnvironment.self) private var app
    @State private var model: ChatModel?

    var body: some View {
        Group {
            if let model {
                ChatFlowView(model: model, route: route)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .task {
            if model == nil {
                model = app.makeChatModel(initial: initial)
            }
        }
    }
}

private struct ChatFlowView: View {
    let model: ChatModel
    let route: Route

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @Environment(\.scenePhase) private var scenePhase
    @State private var confirmation: ConfirmationRequest?
    @State private var profile: ChatProfileRequest?

    var body: some View {
        pane
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .navigationBarBackButtonHidden(model.pane != .inbox)
            .toolbar {
                ChatToolbar(model: model, localizer: localizer, onConfirm: ask, onProfile: showProfile)
            }
            .mahamConfirmation($confirmation)
            .sheet(item: $profile) { (request: ChatProfileRequest) in
                ChatProfileSheet(profile: request.profile)
            }
            .task {
                await model.start()
            }
            .onDisappear {
                // Covered by another screen or tab, the chat keeps its place; taken off the
                // stack, it leaves its conversation. A conversation from a notification is
                // handed to this screen rather than to a second one (`NavigationState.open`).
                if !navigation.isOnStack(route) {
                    model.close()
                }
            }
            .onChange(of: scenePhase) { _, phase in
                if phase == .active {
                    Task {
                        await model.becameActive()
                    }
                }
            }
    }

    @ViewBuilder
    private var pane: some View {
        switch model.pane {
        case .inbox:
            ChatInboxView(model: model)
                .safeAreaInset(edge: .bottom) {
                    ChatNewActions(model: model)
                }
        case .contacts:
            ChatContactsView(model: model)
        case .thread:
            ChatConversationView(model: model)
        case .createGroup:
            ChatGroupFormView(model: model, isAddingMembers: false)
        case .addMembers:
            ChatGroupFormView(model: model, isAddingMembers: true)
        case .groupMembers:
            ChatGroupInfoView(model: model, onConfirm: ask)
        case .editGroup:
            ChatEditGroupView(model: model)
        }
    }

    private var title: String {
        switch model.pane {
        case .inbox: return localizer(.chat)
        case .contacts: return localizer(.chatNew)
        case .thread: return localizer(model.conversationTitle)
        case .createGroup: return localizer(.chatCreateGroup)
        case .addMembers: return localizer(.chatGroupAddMembers)
        case .groupMembers: return localizer(.chatGroupInfo)
        case .editGroup: return localizer(.chatGroupEdit)
        }
    }

    private func ask(_ request: ConfirmationRequest) {
        confirmation = request
    }

    private func showProfile() {
        guard let peer: ChatPeerProfile = model.peerProfile else { return }
        profile = ChatProfileRequest(profile: peer)
    }
}

/// The peer whose profile sheet is open.
struct ChatProfileRequest: Identifiable {
    let id = UUID()
    let profile: ChatPeerProfile
}

/// The back button of the inner parts, the title of a conversation, and each part's own
/// actions.
private struct ChatToolbar: ToolbarContent {
    let model: ChatModel
    let localizer: Localizer
    let onConfirm: (ConfirmationRequest) -> Void
    let onProfile: () -> Void

    var body: some ToolbarContent {
        if model.pane != .inbox {
            ToolbarItem(placement: .topBarLeading) {
                MahamToolbarButton(localizer(.goBack), systemImage: "chevron.backward") {
                    model.back()
                }
            }
        }
        if model.pane == .thread {
            ToolbarItem(placement: .principal) {
                ChatConversationTitle(model: model)
            }
            ToolbarItem(placement: .topBarTrailing) {
                ChatConversationMenu(model: model, onConfirm: onConfirm, onProfile: onProfile)
            }
        }
    }
}

/// "New chat", and for those who may, "Create group": full-width buttons at the bottom of
/// the inbox, side by side while their words fit and stacked otherwise.
private struct ChatNewActions: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.betweenButtons) {
                buttons
            }
            VStack(spacing: MahamSpacing.betweenButtons) {
                buttons
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var buttons: some View {
        MahamButton(localizer(.chatNew), systemImage: "square.and.pencil") {
            model.openNewChat()
        }
        if model.canCreateGroup {
            MahamButton(localizer(.chatCreateGroup), systemImage: "person.3", kind: .secondary) {
                model.openCreateGroup()
            }
        }
    }
}

/// The conversation's picture, name and second line; a group's opens its details.
private struct ChatConversationTitle: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button {
            if model.isGroupChat {
                model.openGroupMembers()
            }
        } label: {
            HStack(spacing: MahamSpacing.small) {
                AvatarView(name: localizer(model.conversationTitle), imageURL: model.conversationImageURL, size: MahamSize.avatarSmall)
                VStack(alignment: .leading, spacing: 0) {
                    Text(localizer(model.conversationTitle))
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .lineLimit(1)
                    if let subtitle = localizer.text(model.conversationSubtitle) {
                        Text(subtitle)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                            .lineLimit(1)
                    }
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
    }
}

/// The conversation's "more" menu (Flutter `_actions` of the thread).
private struct ChatConversationMenu: View {
    let model: ChatModel
    let onConfirm: (ConfirmationRequest) -> Void
    let onProfile: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Menu {
            if model.isGroupChat {
                groupItems
            } else {
                directItems
            }
        } label: {
            MahamToolbarLabel(title: localizer(.moreActions), systemImage: "ellipsis.circle")
        }
        .accessibilityLabel(localizer(.moreActions))
    }

    @ViewBuilder
    private var groupItems: some View {
        Button {
            model.openGroupMembers()
        } label: {
            Label(localizer(.chatGroupMembers), systemImage: "person.3")
        }
        if model.isGroupAdmin {
            Button {
                model.openEditGroup()
            } label: {
                Label(localizer(.chatGroupEdit), systemImage: "pencil")
            }
        }
        if !model.messages.isEmpty {
            clearItem
        }
        if model.isGroupAdmin {
            Button(role: .destructive) {
                confirm(.chatGroupDeleteTitle, .chatGroupDeleteConfirm) { model.deleteGroup() }
            } label: {
                Label(localizer(.chatGroupDelete), systemImage: "trash")
            }
        } else {
            Button(role: .destructive) {
                confirm(.chatGroupLeaveTitle, .chatGroupLeaveConfirm) { model.leaveGroup() }
            } label: {
                Label(localizer(.chatGroupLeave), systemImage: "rectangle.portrait.and.arrow.forward")
            }
        }
    }

    @ViewBuilder
    private var directItems: some View {
        Button(action: onProfile) {
            Label(localizer(.chatViewProfile), systemImage: "person")
        }
        if !model.messages.isEmpty {
            clearItem
        }
        Button(role: .destructive) {
            confirm(.chatDeleteTitle, .chatDeleteConfirm) { model.deleteConversation() }
        } label: {
            Label(localizer(.chatDelete), systemImage: "trash")
        }
    }

    private var clearItem: some View {
        Button(role: .destructive) {
            confirm(.chatClearTitle, .chatClearConfirm) { model.clearChat() }
        } label: {
            Label(localizer(.chatClear), systemImage: "eraser")
        }
    }

    private func confirm(_ title: LKey, _ message: LKey, action: @escaping () -> Void) {
        onConfirm(ConfirmationRequest(
            title: localizer(title),
            message: localizer(message),
            confirmTitle: localizer(.ok),
            isDestructive: true,
            onConfirm: action
        ))
    }
}

/// "View Profile": the peer's picture, name, account type, email and mobile number.
private struct ChatProfileSheet: View {
    let profile: ChatPeerProfile

    @Environment(Localizer.self) private var localizer
    @State private var photo: AttachmentRequest?

    var body: some View {
        MahamSheet(localizer(.chatViewProfile)) {
            VStack(spacing: MahamSpacing.normal) {
                Button {
                    openPhoto()
                } label: {
                    AvatarView(name: localizer(profile.name), imageURL: profile.imageURL, size: 88)
                }
                .buttonStyle(.plain)
                .disabled(profile.imageURL == nil)
                Text(localizer(profile.name))
                    .font(MahamFont.title)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.center)
                if let role = profile.role {
                    StatusChip(localizer(role), tone: .info)
                }
                details
            }
            .frame(maxWidth: .infinity)
        }
        .fullScreenCover(item: $photo) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    @ViewBuilder
    private var details: some View {
        if profile.email != nil || profile.mobile != nil {
            MahamCard(padding: MahamSpacing.medium) {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    if let email = profile.email {
                        InfoRow(localizer(.email), value: email, systemImage: "envelope")
                    }
                    if let mobile = profile.mobile {
                        InfoRow(localizer(.mobileNumber), value: DirectionalText.leftToRight(mobile), systemImage: "phone")
                    }
                }
            }
        }
    }

    private func openPhoto() {
        guard let url: URL = profile.imageURL else { return }
        photo = AttachmentRequest(attachment: TaskAttachment(id: "profile", name: localizer(profile.name), url: url, kind: .image, previewURL: url))
    }
}
