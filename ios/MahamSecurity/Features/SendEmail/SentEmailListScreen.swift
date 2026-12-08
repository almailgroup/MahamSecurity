import MahamCore
import MahamFeatures
import SwiftUI

/// "Send Email" under Settings: the emails the company sent, newest first, searched by text
/// and filtered by audience and days. A card opens the email; "Send Email" at the bottom
/// writes a new one.
struct SentEmailListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SentEmailListModel?

    var body: some View {
        Group {
            if let model {
                SentEmailListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.sendEmail))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSentEmailListModel()
            }
        }
    }
}

/// What the filter sheet is opened with.
private struct SentEmailFilterRequest: Identifiable {
    let id = UUID()
    let draft: SentEmailFilterDraft
}

private struct SentEmailListContent: View {
    let model: SentEmailListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: SentEmailFilterRequest?
    @State private var shownEmail: SentEmail?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canSend else { return nil }
        return EmptyStateAction(title: localizer(.sendEmail), systemImage: "envelope", perform: { model.add() })
    }

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.isFilterApplied {
            Task {
                await model.clearFilters()
            }
        }
    }

    var body: some View {
        if model.canView {
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = SentEmailFilterRequest(draft: model.makeFilterDraft())
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canSend {
                        BottomActionButton(title: localizer(.sendEmail), systemImage: "envelope") {
                            model.add()
                        }
                    }
                }
                .sheet(item: $filter) { (request: SentEmailFilterRequest) in
                    SentEmailFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: $shownEmail) { (email: SentEmail) in
                    SentEmailDetailsSheet(details: model.details(for: email, languageCode: localizer.language.code))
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
            emptyTitle: localizer(.noSendEmailsFound),
            emptyMessage: localizer(.noSendEmailsFoundDesc),
            emptySystemImage: "envelope",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (email: SentEmail) in
            SentEmailCardView(card: model.card(for: email, languageCode: localizer.language.code)) {
                shownEmail = email
            }
        }
    }

    private func apply(_ draft: SentEmailFilterDraft) {
        filter = nil
        Task {
            await model.apply(draft)
        }
    }

    private func clear() {
        filter = nil
        Task {
            await model.clearFilters()
        }
    }
}

/// The audience and the days the list is narrowed to. Nothing reaches the list until
/// "Apply".
private struct SentEmailFilterSheet: View {
    let onApply: (SentEmailFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: SentEmailFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: SentEmailFilterDraft, onApply: @escaping (SentEmailFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.sendEmail))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                LabeledField(localizer(.visibleTo)) {
                    MahamMenuPicker(localizer(.visibleTo), selection: $draft.target, options: SentEmailFilterDraft.targets) { (option: BroadcastTarget?) in
                        localizer(SentEmailFilterDraft.title(of: option))
                    }
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}

/// One sent email: its number, subject, audience, the start of its text, its files and
/// when it went out. The whole card opens the email.
private struct SentEmailCardView: View {
    let card: SentEmailCard
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onOpen) {
            MahamCard {
                summary
                    .frame(maxWidth: .infinity, minHeight: 64, alignment: .leading)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint(localizer(.viewEmail))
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
                Text(card.subject)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            StatusChip(localizer(card.targetTitle), tone: .info, systemImage: "person.3")
            Text(card.preview)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
            if card.attachmentCount > 0 {
                SiteLine(text: localizer(.attachments, String(card.attachmentCount)), systemImage: "paperclip")
            }
            SiteLine(text: localizer(.sentAt) + ": " + card.sentAt, systemImage: "clock")
        }
        .accessibilityElement(children: .combine)
    }
}

/// "View Email": who it went to, who it reached, when, its subject and text in each
/// language behind the language tabs, and its files.
private struct SentEmailDetailsSheet: View {
    let details: SentEmailDetails

    @Environment(Localizer.self) private var localizer
    @State private var language: AppLanguage = .english
    @State private var viewer: AttachmentRequest?

    var body: some View {
        MahamSheet(localizer(.viewEmail), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamCard {
                    VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                        InfoRow(localizer(.visibleTo), value: localizer(details.targetTitle), systemImage: "person.3")
                        if let names = details.groupNames {
                            InfoRow(localizer(details.groupTitle), value: names, systemImage: "list.bullet")
                        }
                        InfoRow(localizer(.recipients), value: localizer(.recipientsCount, String(details.recipientCount)), systemImage: "person.2")
                        if !details.recipientNames.isEmpty {
                            Text(details.recipientNames)
                                .font(MahamFont.body)
                                .foregroundStyle(MahamColor.textPrimary)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(MahamSpacing.medium)
                                .overlay {
                                    RoundedRectangle.mahamRounded(MahamRadius.small)
                                        .strokeBorder(MahamColor.outline, lineWidth: 1)
                                }
                        }
                        InfoRow(localizer(.sentAt), value: details.sentAt, systemImage: "clock")
                    }
                }
                languageContent
                if !details.attachments.isEmpty {
                    attachments
                }
            }
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private var languageContent: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.contentByLanguage))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamSegmentedPicker(localizer(.contentByLanguage), selection: $language, options: SentEmailDetails.languages) { (option: AppLanguage) in
                option.tabLabel
            }
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    InfoRow(localizer(.subject), value: details.subject(in: language))
                        .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(localizer(.description))
                            .font(MahamFont.fieldLabel)
                            .foregroundStyle(MahamColor.textSecondary)
                        if let text = details.description(in: language) {
                            RichTextView(document: text, language: language)
                                .id(language)
                        } else {
                            Text(verbatim: "-")
                                .font(MahamFont.body)
                                .foregroundStyle(MahamColor.textPrimary)
                        }
                    }
                }
            }
        }
    }

    private var attachments: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.attachments, String(details.attachments.count)))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamCard {
                AttachmentGrid(attachments: details.attachments) { (attachment: TaskAttachment) in
                    viewer = AttachmentRequest(attachment: attachment)
                }
            }
        }
    }
}
