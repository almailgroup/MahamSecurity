import MahamCore
import MahamFeatures
import SwiftUI

/// "Send Notification" under Settings: the notifications the company sent, newest first
/// and searched by text. A card opens its details; "Resend Notification" sends it again
/// after a question. "Send Notification" at the bottom writes a new one.
struct SentNotificationListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SentNotificationListModel?

    var body: some View {
        Group {
            if let model {
                SentNotificationListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.sendNotification))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSentNotificationListModel()
            }
        }
    }
}

private struct SentNotificationListContent: View {
    let model: SentNotificationListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var confirmation: ConfirmationRequest?
    @State private var shownNotification: SentNotification?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canSend else { return nil }
        return EmptyStateAction(title: localizer(.sendNotification), systemImage: "paperplane", perform: { model.add() })
    }

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canView {
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canSend {
                        BottomActionButton(title: localizer(.sendNotification), systemImage: "paperplane") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyNotificationID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $shownNotification) { (notification: SentNotification) in
                    SentNotificationDetailsSheet(
                        details: model.details(for: notification, languageCode: localizer.language.code)
                    )
                }
                .task {
                    await model.start()
                }
                .onAppear {
                    Task {
                        await model.reappeared()
                    }
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noSendNotificationsFound),
            emptyMessage: localizer(.noSendNotificationsFoundDesc),
            emptySystemImage: "bell.badge",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (notification: SentNotification) in
            SentNotificationCardView(
                card: model.card(for: notification, languageCode: localizer.language.code),
                onOpen: { shownNotification = notification },
                onResend: { confirmResend(notification) }
            )
        }
    }

    private func confirmResend(_ notification: SentNotification) {
        let question: EmployeeQuestion = model.resendQuestion
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.resend(notification)
            }
        }
    }
}

/// One sent notification: its number, title, audience, the start of its text and when it
/// went out. The card opens the details; "View Details" and "Resend Notification" sit
/// below it.
private struct SentNotificationCardView: View {
    let card: SentNotificationCard
    let onOpen: () -> Void
    let onResend: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Button(action: onOpen) {
                    summary
                        .frame(maxWidth: .infinity, minHeight: 64, alignment: .leading)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityHint(localizer(.viewNotification))
                TaskActionBar(actions: actions)
            }
        }
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                Text(card.number)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .padding(.horizontal, MahamSpacing.small)
                    .padding(.vertical, 2)
                    .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
                Text(card.title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            StatusChip(localizer(card.targetTitle), tone: .info, systemImage: "person.3")
            Text(card.description)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
            SiteLine(text: localizer(.sentAt) + ": " + card.sentAt, systemImage: "clock")
        }
        .accessibilityElement(children: .combine)
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = [
            TaskActionItem(id: "view", title: localizer(.viewDetails), tint: .muted, perform: onOpen),
        ]
        if card.canResend {
            items.append(TaskActionItem(id: "resend", title: localizer(.resendNotification), tint: .brand, perform: onResend))
        }
        return items
    }
}

/// "View Notification": who it went to, who it reached, when, and its title and text in
/// each language behind the language tabs.
private struct SentNotificationDetailsSheet: View {
    let details: SentNotificationDetails

    @Environment(Localizer.self) private var localizer
    @State private var language: AppLanguage = .english

    var body: some View {
        MahamSheet(localizer(.viewNotification), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamCard {
                    VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                        InfoRow(localizer(.sendTo), value: localizer(details.targetTitle), systemImage: "person.3")
                        if let names = details.groupNames {
                            InfoRow(localizer(details.groupTitle), value: names, systemImage: "list.bullet")
                        }
                        InfoRow(localizer(.recipients), value: recipients, systemImage: "person.2")
                        InfoRow(localizer(.sentAt), value: details.sentAt, systemImage: "clock")
                    }
                }
                Text(localizer(.contentByLanguage))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                MahamSegmentedPicker(localizer(.contentByLanguage), selection: $language, options: SentNotificationDetails.languages) { (option: AppLanguage) in
                    option.tabLabel
                }
                MahamCard {
                    VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                        InfoRow(localizer(.title), value: details.title(in: language))
                        InfoRow(localizer(.description), value: details.description(in: language))
                    }
                    .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
                }
            }
        }
    }

    private var recipients: String {
        details.recipientsText(countText: localizer(.recipientsCount, String(details.recipientCount)))
    }
}
