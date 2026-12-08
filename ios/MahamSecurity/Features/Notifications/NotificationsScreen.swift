import MahamCore
import MahamFeatures
import SwiftUI

/// The notification list: grouped by age, loaded page by page, with "Read all" and
/// "Delete all" in the menu and a swipe to delete one. Tapping a notification opens what
/// it is about and marks it read.
struct NotificationsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: NotificationsModel?

    var body: some View {
        content
            .navigationTitle(localizer(.notificationScreenTitle))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeNotificationsModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            NotificationsContent(model: model)
        } else {
            LoadingStateView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background { MahamBackground() }
        }
    }
}

private struct NotificationsContent: View {
    let model: NotificationsModel

    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        phaseContent
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    NotificationsMenu(
                        isShown: model.showsMenu,
                        onReadAll: readAll,
                        onDeleteAll: askToDeleteAll
                    )
                }
            }
            .mahamConfirmation($confirmation)
            .overlay {
                if model.isWorking {
                    BlockingLoaderView()
                }
            }
            .task {
                await model.list.loadIfNeeded()
            }
    }

    @ViewBuilder
    private var phaseContent: some View {
        switch model.list.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary, retry: reload)
        case .loaded:
            if model.list.isEmpty {
                emptyState
            } else {
                NotificationRows(model: model, onDelete: askToDelete)
            }
        }
    }

    /// Inside a scroll view so that an empty list can still be pulled to refresh.
    private var emptyState: some View {
        ScrollView {
            EmptyStateView(
                title: localizer(.emptyNotificationsTitle),
                message: localizer(.emptyNotificationsDescription),
                systemImage: "bell.slash"
            )
            .padding(.top, MahamSpacing.xxxLarge)
        }
        .refreshable {
            await runDetached { await model.list.refresh() }
        }
    }

    private func reload() {
        Task {
            await model.list.reload()
        }
    }

    private func readAll() {
        Task {
            await model.markAllRead()
        }
    }

    private func askToDeleteAll() {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.areYouSureWantToDeleteAllNotification),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.deleteAll()
            }
        }
    }

    private func askToDelete(_ notification: AppNotification) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.areYouSureWantToDeleteNotification),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(notification)
            }
        }
    }
}

/// "Read all" and "Delete all". Offered only while the list has something in it.
private struct NotificationsMenu: View {
    let isShown: Bool
    let onReadAll: () -> Void
    let onDeleteAll: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if isShown {
            Menu {
                Button(action: onReadAll) {
                    Label(localizer(.readAllLabel), systemImage: "envelope.open")
                }
                Button(role: .destructive, action: onDeleteAll) {
                    Label(localizer(.deleteAllLabel), systemImage: "trash")
                }
            } label: {
                MahamToolbarLabel(title: localizer(.moreActions), systemImage: "ellipsis.circle")
            }
            .accessibilityLabel(localizer(.moreActions))
        }
    }
}

private struct NotificationRows: View {
    let model: NotificationsModel
    let onDelete: (AppNotification) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let text: NotificationText = model.text(languageCode: localizer.language.code) { (key: LKey, arguments: [String]) in
            localizer.text(key, arguments: arguments)
        }
        List {
            ForEach(model.groups) { (group: NotificationsModel.Group) in
                Section {
                    ForEach(group.notifications) { (notification: AppNotification) in
                        row(notification, text: text)
                    }
                } header: {
                    Text(localizer(group.label))
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            footer
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .refreshable {
            await runDetached { await model.list.refresh() }
        }
    }

    private func row(_ notification: AppNotification, text: NotificationText) -> some View {
        NotificationRow(
            notification: notification,
            title: text.title(of: notification),
            message: text.message(of: notification),
            age: localizer.text(model.age(of: notification)),
            imageURL: app.configuration.mediaURL(forPath: notification.sender?.profileImage),
            onOpen: {
                Task {
                    await model.open(notification)
                }
            },
            onExpand: {
                Task {
                    await model.markRead(notification)
                }
            },
            onDelete: {
                onDelete(notification)
            }
        )
        .listRowInsets(EdgeInsets(
            top: MahamSpacing.xSmall,
            leading: MahamSpacing.normal,
            bottom: MahamSpacing.xSmall,
            trailing: MahamSpacing.normal
        ))
        .listRowSeparator(.hidden)
        .listRowBackground(Color.clear)
        .swipeActions(edge: .trailing, allowsFullSwipe: false) {
            Button {
                onDelete(notification)
            } label: {
                Label(localizer(.delete), systemImage: "trash")
            }
            .tint(MahamColor.error)
        }
        .onAppear {
            Task {
                await model.list.rowAppeared(notification)
            }
        }
    }

    @ViewBuilder
    private var footer: some View {
        if model.list.isLoadingMore {
            ProgressView()
                .frame(maxWidth: .infinity)
                .listRowSeparator(.hidden)
                .listRowBackground(Color.clear)
                .accessibilityLabel(localizer(.loading))
        } else if let failure = model.list.loadMoreFailure {
            VStack(spacing: MahamSpacing.xSmall) {
                Text(localizer(failure))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
                MahamButton(localizer(.retry), kind: .text) {
                    Task {
                        await model.list.loadMore()
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .listRowSeparator(.hidden)
            .listRowBackground(Color.clear)
        }
    }
}

/// One notification: who it is from, what it says and how long ago it arrived. A bar on
/// the trailing edge marks one that was not read yet.
private struct NotificationRow: View {
    let notification: AppNotification
    let title: String
    let message: String
    let age: String?
    let imageURL: URL?
    let onOpen: () -> Void
    let onExpand: () -> Void
    let onDelete: () -> Void

    @Environment(Localizer.self) private var localizer
    @State private var isExpanded: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Button(action: onOpen) {
                summary
            }
            .buttonStyle(.plain)
            actions
                .padding(.leading, MahamSize.avatar + MahamSpacing.medium)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surface)
        .overlay(alignment: .trailing) {
            if !notification.isRead {
                Rectangle()
                    .fill(MahamColor.brand)
                    .frame(width: 4)
                    .accessibilityLabel(localizer(.unreadNotification))
            }
        }
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
    }

    private var summary: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            sender
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(message)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(isExpanded ? nil : 2)
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            if let age {
                Text(age)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .frame(minHeight: MahamSize.listRow, alignment: .top)
        .contentShape(Rectangle())
    }

    /// The sender's picture or initials; a bell when the notification names nobody.
    @ViewBuilder
    private var sender: some View {
        let name: String = notification.sender?.name ?? ""
        if name.isEmpty && imageURL == nil {
            Image(systemName: "bell.fill")
                .foregroundStyle(MahamColor.textSecondary)
                .frame(width: MahamSize.avatar, height: MahamSize.avatar)
                .background(MahamColor.surfaceMuted, in: Circle())
                .accessibilityHidden(true)
        } else {
            AvatarView(name: name, imageURL: imageURL)
        }
    }

    /// "Read more" at the leading edge and "Delete" apart at the trailing edge in the error
    /// colour, as compact buttons: side by side while both words fit on one line, stacked
    /// full width otherwise. Swiping the row also offers delete; both ask before deleting.
    @ViewBuilder
    private var actions: some View {
        if NotificationsModel.isLong(message) {
            MahamButtonRow(arrangement: .apart) {
                MahamButton(
                    toggleTitle,
                    systemImage: isExpanded ? "chevron.up" : "chevron.down",
                    kind: .secondary,
                    size: .compact,
                    action: toggle
                )
                deleteButton
            }
        } else {
            HStack(spacing: 0) {
                Spacer(minLength: 0)
                deleteButton
                    .fixedSize()
            }
        }
    }

    private var deleteButton: some View {
        MahamButton(localizer(.delete), systemImage: "trash", kind: .secondary, size: .compact, role: .destructive, action: onDelete)
    }

    private var toggleTitle: String {
        let key: LKey = isExpanded ? .readLess : .readMore
        return localizer(key)
    }

    private func toggle() {
        isExpanded.toggle()
        if isExpanded {
            onExpand()
        }
    }
}
