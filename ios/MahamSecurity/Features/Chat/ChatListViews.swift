import MahamCore
import MahamFeatures
import SwiftUI

/// The inbox: filter chips, the conversations newest first, and the empty and error states.
struct ChatInboxView: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""

    var body: some View {
        content
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .automatic), prompt: Text(localizer(.chatSearchConversations)))
            .autocorrectionDisabled()
            .onChange(of: searchText) { _, text in
                model.setInboxQuery(text)
            }
    }

    @ViewBuilder
    private var content: some View {
        if model.inboxStatus == .loading && model.threads.isEmpty {
            LoadingStateView()
        } else if model.inboxStatus == .error && model.threads.isEmpty {
            StateMessageView(
                systemImage: "exclamationmark.triangle.fill",
                tone: .danger,
                title: localizer(.chatSomethingWrong),
                message: localizer(.chatLoadConversationsFailed),
                actionTitle: localizer(.retry),
                action: { model.loadInbox() }
            )
        } else if model.threads.isEmpty {
            EmptyStateView(
                title: localizer(.chatNoConversations),
                message: localizer(.chatNoConversationsHint),
                systemImage: "bubble.left.and.bubble.right",
                actionTitle: localizer(.chatNew),
                action: { model.openNewChat() }
            )
        } else {
            VStack(spacing: 0) {
                ChatFilterChips(model: model)
                ChatThreadList(model: model)
            }
        }
    }
}

/// "All", "Unread" with its count, "Groups", and the account types.
private struct ChatFilterChips: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        CountedTabBar(
            tabs: model.inboxFilters,
            selection: model.filter,
            title: { (filter: ChatInboxFilter) in localizer(filter.title) },
            count: { (filter: ChatInboxFilter) in filter == .unread ? model.unreadTotal : nil },
            onSelect: { (filter: ChatInboxFilter) in model.setFilter(filter) }
        )
    }
}

private struct ChatThreadList: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let rows: [ChatThreadRow] = model.threadRows(you: localizer(.chatYou))
        if rows.isEmpty {
            emptyFilter
        } else {
            List {
                ForEach(rows) { (row: ChatThreadRow) in
                    Button {
                        model.openThread(row.thread)
                    } label: {
                        ChatThreadRowView(row: row)
                    }
                    .buttonStyle(.plain)
                    .listRowBackground(MahamColor.surface)
                    .onAppear {
                        if row.id == rows.last?.id {
                            model.loadMoreInbox()
                        }
                    }
                }
                if model.inboxLoadingMore {
                    ProgressView()
                        .frame(maxWidth: .infinity)
                        .listRowBackground(Color.clear)
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .refreshable {
                await reload()
            }
        }
    }

    private func reload() async {
        model.loadInbox()
    }

    private var emptyFilter: some View {
        let state: (title: LKey, message: LKey, offersGroup: Bool) = model.filteredEmptyState
        let action: (() -> Void)? = state.offersGroup ? { model.openCreateGroup() } : nil
        return EmptyStateView(
            title: localizer(state.title),
            message: localizer(state.message),
            systemImage: model.filter == .groups ? "person.3" : "magnifyingglass",
            actionTitle: state.offersGroup ? localizer(.chatCreateGroup) : nil,
            action: action
        )
        .frame(maxHeight: .infinity)
    }
}

/// One conversation: picture, name, account type and preview, time and unread count.
private struct ChatThreadRowView: View {
    let row: ChatThreadRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            AvatarView(name: localizer(row.name), imageURL: row.imageURL)
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(row.name))
                    .font(row.isUnread ? MahamFont.bodyStrong : MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
                if !subtitle.isEmpty {
                    Text(subtitle)
                        .font(MahamFont.caption)
                        .fontWeight(row.isUnread ? .semibold : .regular)
                        .foregroundStyle(subtitleColor)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: MahamSpacing.small)
            trailing
        }
        .padding(.vertical, MahamSpacing.xSmall)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private var trailing: some View {
        VStack(alignment: .trailing, spacing: MahamSpacing.xSmall) {
            if let time = localizer.text(row.time) {
                Text(time)
                    .font(MahamFont.caption)
                    .fontWeight(row.isUnread ? .bold : .medium)
                    .foregroundStyle(row.isUnread ? MahamColor.textPrimary : MahamColor.textSecondary)
            }
            if let badge = row.badge {
                CountBadge(badge)
            }
        }
    }

    /// The account type and the preview, joined as the Flutter row does.
    private var subtitle: String {
        let parts: [String] = [localizer.text(row.role), localizer(row.preview).trimmingCharacters(in: .whitespacesAndNewlines)]
            .compactMap { (part: String?) -> String? in part }
            .filter { (part: String) -> Bool in !part.isEmpty }
        return parts.joined(separator: " · ")
    }

    private var subtitleColor: Color {
        if row.isStopped { return MahamColor.error }
        return row.isUnread ? MahamColor.textPrimary : MahamColor.textSecondary
    }
}

/// Starting a conversation: the people one may write to, grouped by account type.
struct ChatContactsView: View {
    let model: ChatModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""

    var body: some View {
        content
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.chatSearchPeople)))
            .autocorrectionDisabled()
            .onChange(of: searchText) { _, text in
                model.contactSearchChanged(text)
            }
    }

    @ViewBuilder
    private var content: some View {
        let contacts: [ChatContact] = model.visibleContacts()
        if model.contactsStatus == .loading && contacts.isEmpty {
            LoadingStateView()
        } else if model.contactsStatus == .error && contacts.isEmpty {
            StateMessageView(
                systemImage: "exclamationmark.triangle.fill",
                tone: .danger,
                title: localizer(.chatSomethingWrong),
                message: localizer(.chatLoadRecipientsFailed),
                actionTitle: localizer(.retry),
                action: { model.loadContacts() }
            )
        } else if contacts.isEmpty {
            EmptyStateView(title: localizer(.chatNoPeople), message: localizer(.chatNoPeopleHint), systemImage: "person.crop.circle.badge.questionmark")
        } else {
            ChatContactSections(
                sections: ChatModel.sections(of: contacts),
                isLoadingMore: model.contactsLoadingMore,
                onReachEnd: { model.loadMoreContacts() },
                row: { (contact: ChatContact) in
                    Button {
                        model.startWithContact(contact)
                    } label: {
                        ChatContactRow(contact: contact, imageURL: model.imageURL(of: contact), trailing: .chevron)
                    }
                    .buttonStyle(.plain)
                }
            )
        }
    }
}

/// Contacts under their account types' headings, loading more at the end.
struct ChatContactSections<Row: View>: View {
    let sections: [ChatContactSection]
    let isLoadingMore: Bool
    let onReachEnd: () -> Void
    @ViewBuilder let row: (ChatContact) -> Row

    @Environment(Localizer.self) private var localizer

    var body: some View {
        List {
            ForEach(sections) { (section: ChatContactSection) in
                Section {
                    ForEach(section.contacts) { (contact: ChatContact) in
                        row(contact)
                            .listRowBackground(MahamColor.surface)
                            .onAppear {
                                if contact.id == sections.last?.contacts.last?.id {
                                    onReachEnd()
                                }
                            }
                    }
                } header: {
                    Text(localizer(section.title))
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            if isLoadingMore {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .listRowBackground(Color.clear)
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
    }
}

/// One person in a contact list.
struct ChatContactRow: View {
    enum Trailing {
        case chevron
        case check(Bool)
    }

    let contact: ChatContact
    let imageURL: URL?
    let trailing: Trailing
    var subtitle: String?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.medium) {
            AvatarView(name: name, imageURL: imageURL, size: MahamSize.avatar)
            VStack(alignment: .leading, spacing: 2) {
                Text(name)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
                if let secondLine, !secondLine.isEmpty {
                    Text(secondLine)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: MahamSpacing.small)
            trailingView
        }
        .frame(minHeight: MahamSize.minimumTapTarget)
        .contentShape(Rectangle())
    }

    private var name: String {
        contact.name.isEmpty ? localizer(.chatUnknown) : contact.name
    }

    private var secondLine: String? {
        if let subtitle { return subtitle }
        return ChatFormat.roleLabel(contact.userType).map { (key: LKey) -> String in localizer(key) }
    }

    @ViewBuilder
    private var trailingView: some View {
        switch trailing {
        case .chevron:
            Image(systemName: "chevron.forward")
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
        case .check(let isSelected):
            Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                .font(MahamFont.heading)
                .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                .accessibilityHidden(true)
        }
    }
}
