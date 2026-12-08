import MahamCore
import MahamFeatures
import SwiftUI

/// "Employee List": the company's employees, or one site's, searched and filtered, with
/// the actions the role allows on each card.
struct EmployeeListScreen: View {
    let initialSite: SiteOption?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeListModel?

    init(initialSite: SiteOption? = nil) {
        self.initialSite = initialSite
    }

    var body: some View {
        Group {
            if let model {
                EmployeeListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.employeeListTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeEmployeeListModel(initialSite: initialSite)
            }
        }
    }
}

/// What the employee filter sheet is opened with.
private struct EmployeeFilterRequest: Identifiable {
    let id = UUID()
    let draft: EmployeeFilterDraft
}

private struct EmployeeListContent: View {
    let model: EmployeeListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: EmployeeFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addEmployee), systemImage: "plus", perform: { model.add() })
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
                        ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addEmployee), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if isBusy {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: EmployeeFilterRequest) in
                    EmployeeFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .accountPasswordGate(model.passwordGate)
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

    private var isBusy: Bool {
        model.busyEmployeeID != nil || model.isPreparingFilter || model.passwordGate.isVerifying
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.emptyEmployeeTitle),
            emptySystemImage: "person.3",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (employee: Employee) in
            EmployeeCardView(
                card: model.card(for: employee),
                onOpen: { model.openDetails(employee) },
                onAction: { (action: EmployeeAction) in handle(action, on: employee) }
            )
        }
    }

    /// An action that changes something asks first; the others open their screen.
    private func handle(_ action: EmployeeAction, on employee: Employee) {
        guard let question: EmployeeQuestion = model.question(for: action, on: employee) else {
            model.open(action, for: employee)
            return
        }
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.perform(action, on: employee)
            }
        }
    }

    private func openFilter() {
        Task {
            let draft: EmployeeFilterDraft = await model.makeFilterDraft()
            filter = EmployeeFilterRequest(draft: draft)
        }
    }

    private func apply(_ draft: EmployeeFilterDraft) {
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

/// One employee: picture, name, number and status, how to reach them, and the actions.
private struct EmployeeCardView: View {
    let card: EmployeeCard
    let onOpen: () -> Void
    let onAction: (EmployeeAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                if card.opensDetails {
                    Button(action: onOpen) {
                        EmployeeCardSummary(card: card)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint(localizer(.employeeDetails))
                } else {
                    EmployeeCardSummary(card: card)
                }
                if !card.primaryActions.isEmpty {
                    TaskActionBar(actions: items(card.primaryActions))
                }
                if !card.secondaryActions.isEmpty {
                    TaskActionBar(actions: items(card.secondaryActions))
                }
            }
        }
    }

    private func items(_ actions: [EmployeeAction]) -> [TaskActionItem] {
        actions.map { (action: EmployeeAction) in
            TaskActionItem(
                id: action.id,
                title: localizer(EmployeeActionText.title(action, card: card)),
                tint: EmployeeActionText.tint(action, card: card),
                perform: { onAction(action) }
            )
        }
    }
}

private struct EmployeeCardSummary: View {
    let card: EmployeeCard

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                AvatarView(name: card.name, imageURL: app.configuration.mediaURL(forPath: card.imagePath))
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(card.name)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .multilineTextAlignment(.leading)
                    if let number = card.employeeNumber {
                        Text(localizer(.employeeIdLabel) + ": " + number)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                    StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            ForEach(card.lines, id: \.self) { (line: EmployeeCardLine) in
                EmployeeCardLineView(line: line)
            }
        }
    }
}

/// A line under the name, with the symbol of what it is.
private struct EmployeeCardLineView: View {
    let line: EmployeeCardLine

    var body: some View {
        Label {
            Text(line.kind == .phone ? DirectionalText.leftToRight(line.text) : line.text)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .lineLimit(3)
        } icon: {
            Image(systemName: Self.symbol(line.kind))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }

    nonisolated static func symbol(_ kind: EmployeeCardLine.Kind) -> String {
        switch kind {
        case .email: return "envelope"
        case .phone: return "phone"
        case .notes: return "info.circle"
        case .date: return "calendar"
        case .nationality: return "flag"
        case .employeeType: return "person.text.rectangle"
        case .site: return "building.2"
        }
    }
}

/// The words and colours of the card's actions, as the Flutter card has them.
enum EmployeeActionText {
    nonisolated static func title(_ action: EmployeeAction, card: EmployeeCard) -> LKey {
        switch action {
        case .peerVerification: return .peerVerification
        case .selfieReminder: return .sendSelfieReminderTooltip
        case .documentNotification: return .sendNotification
        case .toggleStatus: return card.toggleTitle
        case .edit: return .edit
        case .changePassword: return .changePassword
        case .delete: return .delete
        }
    }

    nonisolated static func tint(_ action: EmployeeAction, card: EmployeeCard) -> TaskTint {
        switch action {
        case .peerVerification, .selfieReminder, .edit, .changePassword: return .brand
        case .documentNotification: return .hex(0xD97706)
        case .toggleStatus: return card.isActive ? .danger : .hex(TaskColors.green)
        case .delete: return .danger
        }
    }
}

/// The employee filters: documents that have expired, the site, the type and the status.
/// Nothing reaches the list until "Apply".
private struct EmployeeFilterSheet: View {
    let onApply: (EmployeeFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: EmployeeFilterDraft
    @Environment(Localizer.self) private var localizer

    init(draft: EmployeeFilterDraft, onApply: @escaping (EmployeeFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.employeeList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                Toggle(isOn: $draft.filters.expiredOnly) {
                    Text(localizer(.employeeFilterExpired))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                .toggleStyle(MahamSwitchToggleStyle())
                if draft.showsSiteFilter {
                    siteField
                }
                typeField
                statusField
                FilterSheetActions(canClear: draft.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var siteField: some View {
        LabeledField(localizer(.site)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: EmployeeSiteOption) in
                        OptionChoice(id: site.id, label: site.label)
                    },
                    selectedID: draft.filters.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.filters.siteID = id
                }
            } label: {
                FieldValueLabel(text: draft.siteTitle ?? localizer(.all), placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var typeField: some View {
        LabeledField(localizer(.employeeType)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectEmployeeType),
                    options: draft.types.compactMap { (type: EmployeeType) -> OptionChoice? in
                        type.displayTitle.isEmpty ? nil : OptionChoice(id: type.id, label: type.displayTitle)
                    },
                    selectedID: draft.filters.employeeTypeID,
                    emptyTitle: localizer(.noDataFound),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.filters.employeeTypeID = id
                }
            } label: {
                FieldValueLabel(text: draft.typeTitle ?? localizer(.all), placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var statusField: some View {
        LabeledField(localizer(.selectStatus)) {
            MahamSegmentedPicker(localizer(.selectStatus), selection: $draft.filters.status, options: ActiveStatusFilter.allCases) { (option: ActiveStatusFilter) in
                localizer(option.title)
            }
        }
    }
}
