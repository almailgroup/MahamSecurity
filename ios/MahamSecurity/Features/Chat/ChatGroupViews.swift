import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// "Create Group" (name, description, members) and "Add Members" (members only).
struct ChatGroupFormView: View {
    let model: ChatModel
    let isAddingMembers: Bool

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""

    var body: some View {
        VStack(spacing: 0) {
            if !isAddingMembers {
                ChatGroupFields(model: model)
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.top, MahamSpacing.small)
            }
            membersHeader
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.top, MahamSpacing.small)
                .formField(ChatGroupField.members)
            ChatEligibleList(model: model)
        }
        // The name and the members' header stay on screen above the list, so the tap is
        // felt rather than scrolled to.
        .formCheckFeedback(model.groupCheck)
        .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.chatSearchMembers)))
        .autocorrectionDisabled()
        .onChange(of: searchText) { _, text in
            model.eligibleSearchChanged(text)
        }
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(isAddingMembers ? .chatGroupAddMembers : .chatCreateGroup), systemImage: "plus", size: .key, isLoading: model.isSubmittingGroup) {
                if isAddingMembers {
                    model.submitAddMembers()
                } else {
                    model.submitCreateGroup()
                }
            }
            .padding(MahamSpacing.normal)
            .background(MahamColor.surface)
        }
    }

    private var membersHeader: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            if !isAddingMembers {
                Text(headerText)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            if let error = model.groupMembersError {
                FieldErrorText(text: localizer(error.text))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var headerText: String {
        let title: String = localizer(.chatSelectMembers)
        return model.selectedMemberIDs.isEmpty ? title : "\(title) (\(model.selectedMemberIDs.count))"
    }
}

/// The group's name and description.
private struct ChatGroupFields: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            MahamTextField(
                localizer(.chatGroupName),
                text: name,
                error: model.groupNameError.map { (error: ChatGroupError) -> String in localizer(error.text) },
                maxLength: ChatModel.groupNameMax
            )
            .formField(ChatGroupField.name)
            MahamTextArea(localizer(.chatGroupDescription), text: description, maxLength: ChatModel.groupDescriptionMax)
        }
    }

    private var name: Binding<String> {
        Binding(get: { model.groupName }, set: { (value: String) in model.groupName = value })
    }

    private var description: Binding<String> {
        Binding(get: { model.groupDescription }, set: { (value: String) in model.groupDescription = value })
    }
}

/// The people who may join, with a tick each.
private struct ChatEligibleList: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let contacts: [ChatContact] = model.visibleEligibleContacts()
        if model.eligibleStatus == .loading && contacts.isEmpty {
            LoadingStateView()
        } else if model.eligibleStatus == .error && contacts.isEmpty {
            StateMessageView(
                systemImage: "exclamationmark.triangle.fill",
                tone: .danger,
                title: localizer(.chatSomethingWrong),
                message: localizer(.chatLoadRecipientsFailed),
                actionTitle: localizer(.retry),
                action: { model.loadEligibleContacts() }
            )
        } else if contacts.isEmpty {
            EmptyStateView(title: localizer(.chatNoPeople), message: localizer(.chatNoPeopleHint), systemImage: "person.crop.circle.badge.questionmark")
        } else {
            ChatContactSections(
                sections: ChatModel.sections(of: contacts),
                isLoadingMore: model.eligibleLoadingMore,
                onReachEnd: { model.loadMoreEligibleContacts() },
                row: { (contact: ChatContact) in
                    Button {
                        model.toggleMember(contact.id)
                    } label: {
                        ChatContactRow(
                            contact: contact,
                            imageURL: model.imageURL(of: contact),
                            trailing: .check(model.selectedMemberIDs.contains(contact.id)),
                            subtitle: Self.subtitle(of: contact)
                        )
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(model.selectedMemberIDs.contains(contact.id) ? .isSelected : [])
                }
            )
        }
    }

    /// The contact's site management and email, as the Flutter list shows them.
    private static func subtitle(of contact: ChatContact) -> String {
        [contact.siteManagementName?.trimmingCharacters(in: .whitespacesAndNewlines), contact.email]
            .compactMap { (part: String?) -> String? in part }
            .filter { (part: String) -> Bool in !part.isEmpty }
            .joined(separator: " · ")
    }
}

/// A group's details: picture, name, member count, description and members.
struct ChatGroupInfoView: View {
    let model: ChatModel
    let onConfirm: (ConfirmationRequest) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.groupMembersStatus == .loading && model.groupMembers.isEmpty {
            LoadingStateView()
        } else if model.groupMembersStatus == .error && model.groupMembers.isEmpty {
            StateMessageView(
                systemImage: "exclamationmark.triangle.fill",
                tone: .danger,
                title: localizer(.chatSomethingWrong),
                message: localizer(.chatTryAgain),
                actionTitle: localizer(.retry),
                action: { model.openGroupMembers() }
            )
        } else {
            MahamScreen {
                ChatGroupHeader(model: model)
                ChatGroupDescriptionCard(model: model)
                Text(localizer(.chatGroupMembers))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                ChatGroupMembersCard(model: model, onConfirm: onConfirm)
            }
        }
    }
}

private struct ChatGroupHeader: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            AvatarView(name: name, imageURL: model.conversationImageURL, size: 92)
            Text(name)
                .font(MahamFont.title)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.center)
            Text(localizer(.chatGroupMemberCount, String(model.activeGroup?.memberCount ?? model.groupMembers.count)))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .frame(maxWidth: .infinity)
    }

    private var name: String {
        let value: String = model.activeGroup?.name ?? ""
        return value.isEmpty ? localizer(.chatUnknown) : value
    }
}

private struct ChatGroupDescriptionCard: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(description.isEmpty ? localizer(.chatGroupNoDescription) : description)
                    .font(MahamFont.body)
                    .foregroundStyle(description.isEmpty ? MahamColor.textSecondary : MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
                if model.isGroupAdmin {
                    MahamButton(localizer(.chatGroupEdit), systemImage: "pencil", kind: .secondary, size: .compact) {
                        model.openEditGroup()
                    }
                }
            }
        }
    }

    private var description: String {
        model.activeGroup?.description?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }
}

private struct ChatGroupMembersCard: View {
    let model: ChatModel
    let onConfirm: (ConfirmationRequest) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(spacing: 0) {
                if model.isGroupAdmin {
                    Button {
                        model.openAddMembers()
                    } label: {
                        MahamListRow(localizer(.chatGroupAddMembers), systemImage: "person.badge.plus")
                    }
                    .buttonStyle(.plain)
                    MahamRowDivider()
                }
                ForEach(model.groupMembers) { (member: ChatContact) in
                    ChatMemberRow(member: member, role: model.memberRole(member), model: model, onConfirm: onConfirm)
                    if member.id != model.groupMembers.last?.id {
                        MahamRowDivider()
                    }
                }
            }
        }
    }
}

private struct ChatMemberRow: View {
    let member: ChatContact
    let role: ChatMemberRole
    let model: ChatModel
    let onConfirm: (ConfirmationRequest) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.medium) {
            Button {
                model.startWithContact(member)
            } label: {
                details
            }
            .buttonStyle(.plain)
            .disabled(!role.opensChat)
            if role.isAdmin {
                StatusChip(localizer(.chatGroupAdmin))
            } else if role.canRemove {
                MahamIconButton(localizer(.remove), systemImage: "person.badge.minus", titlePlacement: .beside, size: .compact, role: .destructive) {
                    askToRemove()
                }
            }
        }
        .padding(.vertical, MahamSpacing.xSmall)
    }

    private var details: some View {
        HStack(spacing: MahamSpacing.medium) {
            AvatarView(name: member.name, imageURL: model.imageURL(of: member))
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: MahamSpacing.xSmall) {
                    Text(member.name)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .lineLimit(1)
                    if role.isMe {
                        StatusChip(localizer(.chatYou))
                    }
                }
                if let roleKey = ChatFormat.roleLabel(member.userType) {
                    Text(localizer(roleKey))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if let email = member.email, !email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    Text(email)
                        .font(.caption2)
                        .foregroundStyle(MahamColor.textSecondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }

    private func askToRemove() {
        onConfirm(ConfirmationRequest(
            title: localizer(.chatGroupRemoveTitle),
            message: localizer(.chatGroupRemoveConfirm, member.name),
            confirmTitle: localizer(.remove),
            isDestructive: true
        ) {
            model.removeGroupMember(member.id)
        })
    }
}

/// "Edit Group": the picture, the name and the description.
struct ChatEditGroupView: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen {
            picture
            if model.hasGroupImage {
                Button(localizer(.chatGroupRemovePhoto), role: .destructive) {
                    model.clearGroupImage()
                }
                .frame(maxWidth: .infinity)
            }
            ChatGroupFields(model: model)
            MahamButton(localizer(.save), systemImage: "checkmark", size: .key, isLoading: model.isSubmittingGroup) {
                Task {
                    await model.submitEditGroup()
                }
            }
        }
        .formCheckFeedback(model.groupCheck)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            if let file = files.first {
                model.setGroupImage(file)
            }
        }
    }

    /// The picture with a camera mark, and under it the worded button that picks another.
    private var picture: some View {
        VStack(spacing: MahamSpacing.medium) {
            ZStack(alignment: .bottomTrailing) {
                groupImage
                Image(systemName: "camera.fill")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.onBrand)
                    .frame(width: 32, height: 32)
                    .background(MahamColor.brand, in: Circle())
                    .accessibilityHidden(true)
            }
            MahamButton(localizer(.gallery), systemImage: "photo", kind: .text) {
                pickRequest = FilePickRequest(sources: [.library], allowsPDF: false, selectionLimit: 1, asksForSource: false)
            }
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var groupImage: some View {
        if let data = model.groupImageFile?.data, let image = UIImage(data: data) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .frame(width: 96, height: 96)
                .clipShape(Circle())
        } else {
            AvatarView(name: model.groupName, imageURL: model.groupImageURL, size: 96)
        }
    }
}
