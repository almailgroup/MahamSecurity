import MahamCore
import MahamFeatures
import SwiftUI

/// "Notes": the notes of the company, of site supervisors and of employees, a tab for each
/// kind of author the account may read. Notes are written and changed in a sheet. Opened
/// from a site's details, it shows the notes written at that site.
struct NotesScreen: View {
    let initialSite: SiteOption?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: NoteListModel?

    init(initialSite: SiteOption? = nil) {
        self.initialSite = initialSite
    }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.notes))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeNoteListModel(initialSite: initialSite)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            NotesContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// What the note form is opened for: a new note, or one of the user's own.
private struct NoteFormRequest: Identifiable {
    let id = UUID()
    let note: Note?
}

private struct NotesContent: View {
    let model: NoteListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var form: NoteFormRequest?
    @State private var confirmation: ConfirmationRequest?
    @State private var viewer: AttachmentRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addCompanyNoteLabel), systemImage: "plus", perform: { form = NoteFormRequest(note: nil) })
    }

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canView {
            notes
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.busyNoteID != nil {
                        BlockingLoaderView()
                    }
                }
                .sheet(item: $form) { (request: NoteFormRequest) in
                    NoteFormSheet(note: request.note) {
                        form = nil
                        Task {
                            await model.saved()
                        }
                    }
                }
                .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var notes: some View {
        VStack(spacing: 0) {
            if model.showsTabs {
                CountedTabBar(
                    tabs: model.tabs,
                    selection: model.selectedTab,
                    title: { (tab: AccountType) in localizer(NoteListModel.title(of: tab)) },
                    count: { (_: AccountType) -> Int? in nil },
                    onSelect: select
                )
            }
            list
        }
        .searchable(
            text: $searchText,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: Text(localizer(.search))
        )
        .autocorrectionDisabled()
        .task(id: searchText) {
            await model.search(searchText)
        }
        .safeAreaInset(edge: .bottom) {
            if model.canAdd {
                BottomActionButton(title: localizer(.addCompanyNoteLabel), systemImage: "plus") {
                    form = NoteFormRequest(note: nil)
                }
            }
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noNotesFound),
            emptyMessage: model.emptyMessage.map { (key: LKey) in localizer(key) },
            emptySystemImage: "note.text",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (entry: NoteEntry) in
            NoteCardView(
                card: model.card(for: entry),
                onEdit: { form = NoteFormRequest(note: entry.note) },
                onDelete: { askToDelete(entry) },
                onOpen: { (attachment: TaskAttachment) in viewer = AttachmentRequest(attachment: attachment) }
            )
        }
    }

    private func select(_ tab: AccountType) {
        Task {
            await model.select(tab)
        }
    }

    private func askToDelete(_ entry: NoteEntry) {
        let title: String = entry.note.title ?? ""
        confirmation = ConfirmationRequest(
            title: localizer(.deleteNoteTitle),
            message: localizer(.deleteNoteConfirmLabel) + "\n\"" + title + "\"",
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(entry)
            }
        }
    }
}

/// One note: title, its labels, the start of its text and its files, with edit and delete
/// for the author.
private struct NoteCardView: View {
    let card: NoteCard
    let onEdit: () -> Void
    let onDelete: () -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                header
                if let text = card.text {
                    MahamRowDivider()
                    Text(text)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .lineLimit(3)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                if !card.attachments.isEmpty {
                    MahamRowDivider()
                    Label(localizer(.attachmentCount, String(card.attachments.count)), systemImage: "paperclip")
                        .font(MahamFont.caption.weight(.medium))
                        .foregroundStyle(MahamColor.textSecondary)
                    AttachmentGrid(attachments: card.attachments, onOpen: onOpen)
                }
                if !actionItems.isEmpty {
                    MahamCardActions(items: actionItems)
                }
            }
        }
    }

    /// Edit, and apart from it in the error colour, delete: buttons with their words.
    private var actionItems: [MahamActionItem] {
        var items: [MahamActionItem] = []
        if card.canEdit {
            items.append(MahamActionItem(id: "edit", title: localizer(.edit), systemImage: "pencil", perform: onEdit))
        }
        if card.canDelete {
            items.append(MahamActionItem(id: "delete", title: localizer(.delete), systemImage: "trash", isDestructive: true, perform: onDelete))
        }
        return items
    }

    private var header: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            MahamSymbolTile("note.text", fill: MahamColor.surfaceMuted, size: MahamSize.avatarSmall)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(card.title)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(2)
                NoteBadges(badges: card.badges)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// The labels of a note, wrapping onto more lines when they do not fit.
private struct NoteBadges: View {
    let badges: [NoteCard.Badge]

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            ForEach(badges) { (badge: NoteCard.Badge) in
                Label(badge.text, systemImage: symbol(of: badge.kind))
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, MahamSpacing.small)
                    .padding(.vertical, 2)
                    .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            }
        }
    }

    private func symbol(of kind: NoteCard.Badge.Kind) -> String {
        switch kind {
        case .date:
            return "calendar"
        case .site:
            return "building.2"
        case .employee:
            return "person.text.rectangle"
        case .author(let type):
            switch type {
            case .companyRole: return "person.2"
            case .company: return "building.columns"
            case .guard: return "person.text.rectangle"
            case .admin, .subAdmin: return "checkmark.shield"
            case .siteManagement, .siteSupervisor, .unknown: return "person"
            }
        }
    }
}

/// Writing a note or changing one: title, text and files.
private struct NoteFormSheet: View {
    let note: Note?
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: NoteFormModel?

    var body: some View {
        MahamSheet(localizer(note == nil ? .addCompanyNoteLabel : .editCompanyNoteLabel), detents: [.large]) {
            if let model {
                NoteForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeNoteFormModel(note: note)
            }
        }
    }
}

private struct NoteForm: View {
    @Bindable var model: NoteFormModel
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.title) + " *",
                text: $model.title,
                prompt: localizer(.pleaseEnterTitle).lowercased() + "...",
                error: localizer.text(model.titleError)
            )
            .textInputAutocapitalization(.sentences)
            MahamTextArea(
                localizer(.description),
                text: $model.description,
                prompt: localizer(.pleaseEnterDescription).lowercased() + "...",
                error: localizer.text(model.descriptionError),
                isRequired: true
            )
            filesField
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                KeyboardControl.dismiss()
                Task {
                    await model.save()
                }
            }
            .padding(.top, MahamSpacing.small)
        }
        .disabled(model.isSaving)
        .interactiveDismissDisabled(model.isSaving)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .onChange(of: model.isSaved) { _, isSaved in
            if isSaved {
                onSaved()
            }
        }
    }

    private var filesField: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            DocumentFilesField(
                title: localizer(.documentsAttachments),
                storedFiles: StoredFileItem.items(model.storedDocuments, configuration: app.configuration),
                pickedFiles: model.newFiles,
                onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                onAdd: askForFiles
            )
            Text(localizer(.maxFiles, String(NoteFormModel.maxFiles)) + " · " + localizer(.filesSupported, "PNG, JPG, JPEG, WEBP, PDF"))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}
