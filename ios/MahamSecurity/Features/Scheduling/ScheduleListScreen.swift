import MahamCore
import MahamFeatures
import SwiftUI

/// "Schedule List": who works where and when, for the company or one site, in an employees
/// tab and a site supervisors tab, searched and filtered, with the actions the role allows
/// on each card. A site supervisor reads the employees' schedules at their sites.
struct ScheduleListScreen: View {
    var initialSite: SiteOption? = nil

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ScheduleListModel?

    var body: some View {
        Group {
            if let model {
                ScheduleListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.schedulingListTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeScheduleListModel(initialSite: initialSite)
            }
        }
    }
}

/// The filter sheet, opened with a copy of the applied filters.
private struct ScheduleFilterRequest: Identifiable {
    let id = UUID()
    let draft: ScheduleFilterDraft
}

private struct ScheduleListContent: View {
    let model: ScheduleListModel

    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var searchText: String = ""
    @State private var filter: ScheduleFilterRequest?
    @State private var confirmation: ConfirmationRequest?
    @State private var periodChange: PeriodChangeArguments?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addSchedule), systemImage: "plus", perform: { model.add() })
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
            VStack(spacing: 0) {
                header
                list
            }
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                        .disabled(model.isPreparingFilter)
                }
            }
            .safeAreaInset(edge: .bottom) {
                if model.canAdd {
                    BottomActionButton(title: localizer(.addSchedule), systemImage: "plus") {
                        model.add()
                    }
                }
            }
            .overlay {
                if model.busyScheduleID != nil || model.isPreparingFilter {
                    BlockingLoaderView()
                }
            }
            .mahamConfirmation($confirmation)
            .sheet(item: $filter) { (request: ScheduleFilterRequest) in
                ScheduleFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: $periodChange, onDismiss: reappeared) { (arguments: PeriodChangeArguments) in
                PeriodChangeSheet(arguments: arguments)
            }
            .task {
                await model.start()
            }
            .onAppear(perform: reappeared)
        } else {
            PlanningAccessDenied()
        }
    }

    /// The two tabs, then "Change Period" for the accounts that may change one.
    @ViewBuilder
    private var header: some View {
        if model.showsWorkforceTabs {
            CountedTabBar(
                tabs: Workforce.allCases,
                selection: model.workforce,
                title: { (workforce: Workforce) in localizer(workforce.tabTitle) },
                count: { (_: Workforce) in nil },
                onSelect: { (workforce: Workforce) in
                    Task {
                        await model.selectWorkforce(workforce)
                    }
                }
            )
        }
        if model.canChangePeriods {
            MahamButton(localizer(.changePeriod), systemImage: "calendar.badge.clock", kind: .secondary) {
                periodChange = model.periodChangeForAny()
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noScheduleListFound),
            emptySystemImage: "calendar",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (schedule: CompanySchedule) in
            ScheduleCardView(card: model.card(for: schedule)) { (action: ScheduleAction) in
                handle(action, on: schedule)
            }
        }
    }

    private func reappeared() {
        Task {
            await model.reappeared()
        }
    }

    private func openFilter() {
        Task {
            let draft: ScheduleFilterDraft = await model.makeFilterDraft()
            filter = ScheduleFilterRequest(draft: draft)
        }
    }

    private func apply(_ draft: ScheduleFilterDraft) {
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

    /// "Edit" opens the form and "Change Period" its sheet; cancelling and deleting ask
    /// first.
    private func handle(_ action: ScheduleAction, on schedule: CompanySchedule) {
        switch action {
        case .edit:
            model.edit(schedule)
        case .changePeriod:
            periodChange = model.periodChange(for: schedule)
        case .cancel, .delete:
            guard let question: EmployeeQuestion = model.question(for: action) else { return }
            confirmation = ConfirmationRequest(
                title: localizer.composed(question.title),
                message: localizer.composed(question.message),
                confirmTitle: localizer(question.confirmTitle),
                isDestructive: question.isDestructive
            ) {
                Task {
                    await model.perform(action, on: schedule)
                }
            }
        }
    }
}

/// One schedule: the person and the status, the site, the shift with its hours and days,
/// the instructions, then the actions.
private struct ScheduleCardView: View {
    let card: ScheduleCard
    let onAction: (ScheduleAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                person
                MahamRowDivider()
                section(localizer(.siteDetails)) {
                    if let siteName = card.siteName {
                        SiteLine(text: siteName, systemImage: "building.2")
                    }
                    if let mobile = card.siteMobile {
                        SiteLine(text: mobile, systemImage: "phone")
                            .phoneNumberLayout()
                    }
                }
                section(localizer(.shiftDetails)) {
                    if let shiftName = card.shiftName {
                        SiteLine(text: shiftName, systemImage: "clock")
                    }
                    if let hours = card.hours {
                        SiteLine(text: hours, systemImage: "clock.arrow.circlepath")
                            .environment(\.layoutDirection, .leftToRight)
                    }
                    if let dates = card.dates {
                        SiteLine(text: dates, systemImage: "calendar")
                            .environment(\.layoutDirection, .leftToRight)
                    }
                }
                if !card.instructions.isEmpty {
                    section(localizer(.instruction)) {
                        ForEach(card.instructions) { (line: ScheduleCard.InstructionLine) in
                            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                                Text(line.title)
                                    .font(MahamFont.label)
                                    .foregroundStyle(MahamColor.textPrimary)
                                if let text = line.text {
                                    RichTextView(document: text, lineLimit: 4)
                                }
                            }
                        }
                    }
                }
                if !card.actions.isEmpty {
                    MahamCardActions(items: card.actions.map(item))
                }
            }
        }
    }

    private var person: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            MahamSymbolTile("person.badge.clock.fill")
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(card.personName)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                Text(localizer(card.personRole))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                if let mobile = card.personMobile {
                    SiteLine(text: mobile, systemImage: "phone")
                        .phoneNumberLayout()
                }
                StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    private func section<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityAddTraits(.isHeader)
            content()
        }
    }

    private func item(_ action: ScheduleAction) -> MahamActionItem {
        MahamActionItem(
            id: action.id,
            title: localizer(action.title),
            systemImage: ScheduleActionSymbol.name(action),
            isDestructive: action.isDestructive,
            perform: { onAction(action) }
        )
    }
}

/// The symbol next to each action's word.
enum ScheduleActionSymbol {
    nonisolated static func name(_ action: ScheduleAction) -> String {
        switch action {
        case .edit: return "pencil"
        case .changePeriod: return "calendar.badge.clock"
        case .delete: return "trash"
        case .cancel: return "xmark.circle"
        }
    }
}

/// The filters of the schedule list: status, site, person and days. Nothing reaches the
/// list until "Apply".
private struct ScheduleFilterSheet: View {
    let onApply: (ScheduleFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: ScheduleFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: ScheduleFilterDraft, onApply: @escaping (ScheduleFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.scheduleList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                if draft.showsStatusFilter {
                    TaskMenuPicker(
                        localizer(.selectStatus),
                        selection: status,
                        choices: [ScheduleStatusFilter.active, ScheduleStatusFilter.cancelled],
                        allTitle: localizer(.all)
                    ) { (option: ScheduleStatusFilter) in localizer(option.title) }
                }
                if draft.showsSiteFilter {
                    sitePicker
                }
                personPicker
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.selectSite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: EmployeeSiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectSite(id)
                }
            } label: {
                FieldValueLabel(text: draft.siteTitle, placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var personPicker: some View {
        LabeledField(localizer(draft.workforce.personHint)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(draft.workforce.personHint),
                    options: draft.personChoices.map { (person: SchedulePerson) in OptionChoice(id: person.id, label: person.label) },
                    selectedID: draft.assigneeID,
                    emptyTitle: localizer(draft.workforce == .siteSupervisors ? .noSiteSupervisorListFound : .noEmployeeAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectPerson(id)
                }
            } label: {
                FieldValueLabel(text: draft.personTitle, placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var status: Binding<ScheduleStatusFilter?> {
        Binding(
            get: { draft.status == .all ? nil : draft.status },
            set: { (chosen: ScheduleStatusFilter?) in draft.selectStatus(chosen ?? .all) }
        )
    }
}
