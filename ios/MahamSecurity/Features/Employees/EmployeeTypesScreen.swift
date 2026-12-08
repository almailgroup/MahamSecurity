import MahamCore
import MahamFeatures
import SwiftUI

/// "Employee Type": the company's employee categories, searched, filtered by status,
/// added, renamed, switched on or off and deleted as the role allows.
struct EmployeeTypesScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeTypeListModel?

    var body: some View {
        Group {
            if let model {
                EmployeeTypesContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.employeeTypeTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeEmployeeTypeListModel()
            }
        }
    }
}

/// The type form, for a new type (nil) or one to rename.
private struct EmployeeTypeFormRequest: Identifiable {
    let id = UUID()
    let type: EmployeeType?
}

/// The status filter sheet, opened with the applied status.
private struct EmployeeTypeFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct EmployeeTypesContent: View {
    let model: EmployeeTypeListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var form: EmployeeTypeFormRequest?
    @State private var filter: EmployeeTypeFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.createEmployeeType), systemImage: "plus", perform: { form = EmployeeTypeFormRequest(type: nil) })
    }

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.isFilterApplied {
            Task {
                await model.selectStatus(.all)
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
                            filter = EmployeeTypeFilterRequest(status: model.statusFilter)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.createEmployeeType), systemImage: "plus") {
                            form = EmployeeTypeFormRequest(type: nil)
                        }
                    }
                }
                .overlay {
                    if model.busyTypeID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $form) { (request: EmployeeTypeFormRequest) in
                    EmployeeTypeFormSheet(type: request.type) { (title: String) in
                        form = nil
                        saved(request.type, title: title)
                    }
                }
                .sheet(item: $filter) { (request: EmployeeTypeFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.employeeTypeTitle), applied: request.status) { (chosen: ActiveStatusFilter) in
                        filter = nil
                        Task {
                            await model.selectStatus(chosen)
                        }
                    }
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noEmployeeTypeYet),
            emptySystemImage: "person.text.rectangle",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (type: EmployeeType) in
            EmployeeTypeCardView(
                card: model.card(for: type),
                onToggle: { askToToggle(type) },
                onEdit: { form = EmployeeTypeFormRequest(type: type) },
                onDelete: { askToDelete(type) }
            )
        }
    }

    /// A new type is read again with the list; a renamed one changes in place.
    private func saved(_ type: EmployeeType?, title: String) {
        if let type {
            model.renamed(type, to: title)
        } else {
            Task {
                await model.added()
            }
        }
    }

    private func askToToggle(_ type: EmployeeType) {
        let question: ActiveToggleQuestion = model.toggleQuestion(for: type)
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: type.isActiveStatus
        ) {
            Task {
                await model.toggle(type)
            }
        }
    }

    private func askToDelete(_ type: EmployeeType) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(type)
            }
        }
    }
}

/// One type: its title, whether it is active, and the actions.
private struct EmployeeTypeCardView: View {
    let card: EmployeeTypeCard
    let onToggle: () -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(spacing: MahamSpacing.medium) {
                    MahamSymbolTile("person.text.rectangle", fill: MahamColor.brand.opacity(0.1), size: 40)
                    Text(card.title)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
                }
                if card.hasActions {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsToggle {
            items.append(TaskActionItem(
                id: "toggle",
                title: localizer(card.toggleTitle),
                tint: card.isActive ? .danger : .hex(TaskColors.green),
                perform: onToggle
            ))
        }
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .brand, perform: onEdit))
        }
        if card.showsDelete {
            items.append(TaskActionItem(id: "delete", title: localizer(.delete), tint: .danger, perform: onDelete))
        }
        return items
    }
}

/// The type form: its name.
private struct EmployeeTypeFormSheet: View {
    let type: EmployeeType?
    let onSaved: (String) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeTypeFormModel?

    var body: some View {
        MahamSheet(localizer(type == nil ? .createEmployeeType : .updateEmployeeType)) {
            if let model {
                EmployeeTypeForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeEmployeeTypeFormModel(type: type)
            }
        }
    }
}

private struct EmployeeTypeForm: View {
    let model: EmployeeTypeFormModel
    let onSaved: (String) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.employeeType) + " *",
                text: title,
                prompt: localizer(.enterEmployeeType),
                error: localizer.text(model.titleError),
                maxLength: EmployeeRules.typeTitleRange.upperBound
            )
            .submitLabel(.done)
            .onSubmit(save)
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving, action: save)
                .disabled(!model.canSave)
                .padding(.top, MahamSpacing.small)
        }
        .interactiveDismissDisabled(model.isSaving)
        .onChange(of: model.savedTitle) { _, savedTitle in
            if let savedTitle {
                onSaved(savedTitle)
            }
        }
    }

    private var title: Binding<String> {
        Binding(get: { model.title }, set: { (text: String) in model.title = text })
    }

    private func save() {
        Task {
            await model.save()
        }
    }
}
