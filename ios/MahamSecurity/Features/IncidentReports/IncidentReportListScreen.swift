import MahamCore
import MahamFeatures
import SwiftUI

/// "Incident Report List" from the menus and Home: a guard's own reports, a site
/// supervisor's own and employees' reports, or the company's reports by kind. Opened for
/// one site, the list keeps to that site.
struct IncidentReportListScreen: View {
    var initialSite: SiteOption?
    /// Opened from a count: the list starts on the pending reports.
    var opensOnPending = false

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: IncidentReportListModel?

    var body: some View {
        Group {
            if let model {
                IncidentReportListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.incidentReportList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeIncidentReportListModel(initialSite: initialSite, opensOnPending: opensOnPending)
            }
        }
    }
}

/// What the incident report filter sheet is opened with.
struct IncidentReportFilterRequest: Identifiable {
    let id = UUID()
    let draft: IncidentReportFilterDraft
}

/// Which sheet of a report is open.
enum IncidentReportSheet: Identifiable {
    case respond(IncidentReport)
    case assign(IncidentReport)
    case history(IncidentReport)

    var id: String {
        switch self {
        case .respond(let report): return "respond-" + report.id
        case .assign(let report): return "assign-" + report.id
        case .history(let report): return "history-" + report.id
        }
    }
}

private struct IncidentReportListContent: View {
    let model: IncidentReportListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: IncidentReportFilterRequest?
    @State private var sheet: IncidentReportSheet?
    @State private var confirmation: ConfirmationRequest?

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
            searchableContent
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        IncidentReportListToolbar(model: model, onFilter: openFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addIncidentReport), systemImage: "plus", size: .key) {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyReportID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: IncidentReportFilterRequest) in
                    IncidentReportFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: $sheet) { (chosen: IncidentReportSheet) in
                    IncidentReportSheetContent(sheet: chosen) {
                        Task {
                            await model.sheetSaved()
                        }
                    }
                }
                .sheet(item: exportedFile) { (file: ExportedFile) in
                    ShareSheet(items: [file.url])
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

    @ViewBuilder
    private var searchableContent: some View {
        if model.showsSearchAndFilter {
            content
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
        } else {
            content
        }
    }

    private var content: some View {
        VStack(spacing: 0) {
            if model.showsTabs {
                CountedTabBar(
                    tabs: model.tabs,
                    selection: model.selectedTab,
                    title: { (tab: IncidentReportTab) in localizer(tab.title) },
                    count: { (tab: IncidentReportTab) in model.badge(for: tab) },
                    onSelect: { (tab: IncidentReportTab) in
                        Task {
                            await model.selectTab(tab)
                        }
                    }
                )
            }
            list
        }
    }

    private var list: some View {
        VStack(spacing: 0) {
            if let status = model.statusFilterTitle {
                AppliedFilterBar(title: localizer(status), clear: clear)
            }
            items
        }
    }

    private var items: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noIncidentReportsFound),
            emptyMessage: localizer(model.emptyMessage),
            emptySystemImage: "exclamationmark.triangle",
            filtering: listFiltering
        ) { (report: IncidentReport) in
            IncidentReportCardView(card: model.card(for: report, languageCode: localizer.language.code)) { (action: IncidentCardAction) in
                perform(action, on: report)
            }
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func perform(_ action: IncidentCardAction, on report: IncidentReport) {
        switch action {
        case .viewDetails:
            model.open(report)
        case .edit:
            model.edit(report)
        case .delete:
            askToDelete(report)
        case .respond:
            sheet = .respond(report)
        case .assign:
            sheet = .assign(report)
        case .history:
            sheet = .history(report)
        }
    }

    private func openFilter() {
        filter = IncidentReportFilterRequest(draft: model.makeFilterDraft())
    }

    private func askToDelete(_ report: IncidentReport) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(report)
            }
        }
    }

    private func apply(_ draft: IncidentReportFilterDraft) {
        filter = nil
        Task {
            await model.apply(draft)
        }
    }

    private func clear() {
        filter = nil
        searchText = ""
        Task {
            await model.clearFilters()
        }
    }
}

/// The export and the filter of the incident report list.
private struct IncidentReportListToolbar: View {
    let model: IncidentReportListModel
    let onFilter: () -> Void

    var body: some View {
        if model.canExport {
            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                Task {
                    await model.export(format)
                }
            }
        }
        if model.showsSearchAndFilter {
            ListFilterButton(isApplied: model.isFilterApplied, action: onFilter)
        }
    }
}

/// The incident report filters: a range of days, the company status, and a site or an
/// employee.
private struct IncidentReportFilterSheet: View {
    let onApply: (IncidentReportFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: IncidentReportFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: IncidentReportFilterDraft, onApply: @escaping (IncidentReportFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.incidentReports))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskDateRangeFields(dates: $draft.dates)
                statusPicker
                if draft.showsSiteFilter {
                    sitePicker
                }
                if draft.showsEmployeeFilter {
                    employeePicker
                }
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var statusPicker: some View {
        LabeledField(localizer(.selectStatus)) {
            Menu {
                Button(localizer(.all)) {
                    draft.status = nil
                }
                ForEach(draft.statusChoices, id: \.self) { (status: IncidentAction) in
                    Button(localizer(status.title)) {
                        draft.status = status
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(draft.status?.title ?? .all),
                    placeholder: localizer(.all),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.selectSite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.site?.id,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectSite(draft.sites.first { (site: SiteOption) in site.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.site?.label ?? localizer(.all), placeholder: localizer(.selectSite))
            }
            .buttonStyle(.plain)
        }
    }

    private var employeePicker: some View {
        LabeledField(localizer(.employee)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.employee),
                    options: draft.employees.map { (employee: EmployeeOption) in
                        OptionChoice(id: employee.id, label: employee.label)
                    },
                    selectedID: draft.employee?.id,
                    emptyTitle: localizer(.noEmployeeAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectEmployee(draft.employees.first { (employee: EmployeeOption) in employee.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.employee?.label ?? localizer(.all), placeholder: localizer(.employee))
            }
            .buttonStyle(.plain)
        }
    }
}
