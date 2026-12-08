import MahamCore
import MahamFeatures
import SwiftUI

/// The task list ("Task List"). The owner and company staff switch between employees' and
/// site supervisors' tasks; a site supervisor has a "Site" tab with their own days and an
/// "Employee" tab with the tasks of the guards at their sites. Opened for one site, the
/// list keeps to that site.
struct TaskListScreen: View {
    var initialSite: SiteOption?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: TaskListModel?
    @State private var ownDays: AssignedTasksModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.taskList))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeTaskListModel(initialSite: initialSite)
                    ownDays = app.makeAssignedTasksModel(remembersFilters: true)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model, let ownDays {
            TaskListContent(model: model, ownDays: ownDays)
        } else {
            LoadingStateView()
        }
    }
}

/// The two tabs of a site supervisor's task list.
private enum SupervisorTaskTab: Hashable {
    case site
    case employee
}

private struct TaskListContent: View {
    let model: TaskListModel
    let ownDays: AssignedTasksModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @State private var tab: SupervisorTaskTab = .site

    var body: some View {
        guarded
            .task {
                await model.start()
            }
            .onAppear {
                Task {
                    await model.reappeared()
                    if model.showsOwnDaysTab {
                        await ownDays.reappeared()
                        await app.pendingCounts.refresh()
                    }
                }
            }
    }

    @ViewBuilder
    private var guarded: some View {
        if !model.canView {
            AccessDeniedView(goBack: { navigation.pop() })
        } else if model.showsOwnDaysTab {
            VStack(spacing: 0) {
                SupervisorTabBar(selection: $tab, summary: app.pendingCounts.summary)
                if tab == .site {
                    SupervisorOwnDaysTab(model: ownDays)
                } else {
                    TaskListTab(model: model)
                }
            }
        } else {
            VStack(spacing: 0) {
                if model.showsWorkforceTabs {
                    WorkforcePicker(model: model)
                }
                TaskListTab(model: model)
            }
        }
    }
}

/// "Employees" and "Site Supervisors".
private struct WorkforcePicker: View {
    let model: TaskListModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSegmentedPicker(localizer(.taskList), selection: workforce, options: [Workforce.employees, Workforce.siteSupervisors]) { (option: Workforce) in
            option == Workforce.employees ? localizer(.employees) : localizer(.siteSupervisors)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    private var workforce: Binding<Workforce> {
        Binding(
            get: { model.workforce },
            set: { (chosen: Workforce) in
                Task {
                    await model.selectWorkforce(chosen)
                }
            }
        )
    }
}

/// "Site" and "Employee" with the counts of what waits in each.
private struct SupervisorTabBar: View {
    @Binding var selection: SupervisorTaskTab
    let summary: DashboardSummary?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamButtonRow {
            chips
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    @ViewBuilder
    private var chips: some View {
        tabChip(.site, title: localizer(.site), count: summary?[.pendingSiteTasks])
        tabChip(.employee, title: localizer(.employee), count: summary?[.pendingEmployeeTasks])
    }

    private func tabChip(_ tab: SupervisorTaskTab, title: String, count: Int?) -> some View {
        MahamChip(title, badge: BadgeCount.text(for: count ?? 0), isSelected: selection == tab, fillsWidth: true) {
            selection = tab
        }
    }
}

/// A site supervisor's own days, with a filter.
private struct SupervisorOwnDaysTab: View {
    let model: AssignedTasksModel

    @State private var filter: AssignedTaskFilterRequest?

    var body: some View {
        AssignedTaskList(model: model, filtering: ListFiltering(isFilterApplied: model.isFilterApplied, clear: clear))
            .task {
                await model.start()
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    ListFilterButton(isApplied: model.isFilterApplied) {
                        filter = AssignedTaskFilterRequest(draft: model.makeFilterDraft())
                    }
                }
            }
            .sheet(item: $filter) { (request: AssignedTaskFilterRequest) in
                AssignedTaskFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
    }

    private func apply(_ draft: AssignedTaskFilterDraft) {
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

/// The tasks: search, filter, export, add, and each task's card.
private struct TaskListTab: View {
    let model: TaskListModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: TaskFilterRequest?
    @State private var confirmation: ConfirmationRequest?
    @State private var attachment: AttachmentRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addTask), systemImage: "plus", perform: { model.add() })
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
        list
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
            }
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    toolbarItems
                }
            }
            .safeAreaInset(edge: .bottom) {
                if model.canAdd {
                    BottomActionButton(title: localizer(.addTask), systemImage: "plus", size: .key) {
                        model.add()
                    }
                }
            }
            .mahamConfirmation($confirmation)
            .overlay {
                if model.busyTaskID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $filter) { (request: TaskFilterRequest) in
                TaskFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: exportedFile) { (file: ExportedFile) in
                ShareSheet(items: [file.url])
            }
            .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
                AttachmentViewer(attachment: request.attachment)
            }
    }

    @ViewBuilder
    private var toolbarItems: some View {
        if model.canExport {
            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                Task {
                    await model.export(format)
                }
            }
        }
        ListFilterButton(isApplied: model.isFilterApplied) {
            filter = TaskFilterRequest(draft: model.makeFilterDraft())
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noTaskListFound),
            emptySystemImage: "checklist",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (entry: TaskEntry) in
            TaskCardView(
                card: model.card(for: entry),
                onOpenDays: { model.openDays(entry) },
                onEdit: { model.edit(entry) },
                onDelete: { askToDelete(entry) },
                onOpenFile: { (file: TaskAttachment) in attachment = AttachmentRequest(attachment: file) }
            )
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func askToDelete(_ entry: TaskEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(entry)
            }
        }
    }

    private func apply(_ draft: TaskFilterDraft) {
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

/// One task's card: title, assignee, badges, dates, schedule, files, and its actions.
private struct TaskCardView: View {
    let card: TaskCard
    let onOpenDays: () -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void
    let onOpenFile: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .top, spacing: MahamSpacing.small) {
                    TaskHeading(
                        title: card.title,
                        assigneeName: card.assigneeName,
                        isSiteSupervisorTask: card.isSiteSupervisorTask,
                        badges: badges
                    )
                    if card.canOpenDays {
                        daysButton
                    }
                }
                MahamRowDivider()
                TaskDateRow(startText: card.startText, endText: card.endText)
                TaskCardSchedule(card: card)
                if !card.documents.isEmpty {
                    MahamRowDivider()
                    Text(localizer(.documents))
                        .font(MahamFont.caption.weight(.semibold))
                        .foregroundStyle(MahamColor.textSecondary)
                    AttachmentGrid(attachments: card.documents, onOpen: onOpenFile)
                }
                if !actions.isEmpty {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var badges: [TaskBadgeItem] {
        var items: [TaskBadgeItem] = []
        if let kind = card.kind {
            items.append(TaskBadgeItem(id: "kind", text: localizer(kind.title), tint: .brand))
        }
        if let priority = card.priority {
            items.append(TaskBadgeItem(id: "priority", text: localizer(priority.title), tint: priority.tint))
        }
        if let activity = card.activity {
            items.append(TaskBadgeItem(id: "activity", text: localizer(activity.title), tint: activity.tint))
        }
        return items
    }

    private var daysButton: some View {
        Button(action: onOpenDays) {
            Image(systemName: "info.circle")
                .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.iconButton))
                .foregroundStyle(MahamColor.brand)
                .frame(width: MahamSize.compactControl, height: MahamSize.compactControl)
                .overlay(alignment: .topTrailing) {
                    if let badge = card.pendingApprovalBadge {
                        CountBadge(badge)
                            .offset(x: 6, y: -2)
                    }
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(.taskDetails))
        .accessibilityValue(card.pendingApprovalBadge ?? "")
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsDelete {
            items.append(TaskActionItem(id: "delete", title: localizer(.delete), tint: .danger, perform: onDelete))
        }
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .hex(TaskColors.green), perform: onEdit))
        }
        return items
    }
}

/// The task's schedule, and the marks of a deleted schedule or an inactive assignee.
private struct TaskCardSchedule: View {
    let card: TaskCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if card.scheduleLabel != nil || card.isScheduleDeleted || card.showsInactiveAssignee {
            MahamRowDivider()
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if let label = card.scheduleLabel {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(localizer(.schedule))
                            .font(MahamFont.caption.weight(.semibold))
                            .foregroundStyle(MahamColor.textSecondary)
                        Text(label)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textPrimary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                }
                TaskBadgeRow(badges: marks)
            }
        }
    }

    private var marks: [TaskBadgeItem] {
        var items: [TaskBadgeItem] = []
        if card.isScheduleDeleted {
            items.append(TaskBadgeItem(
                id: "scheduleDeleted",
                text: localizer(.delete) + " " + localizer(.schedule),
                tint: .danger
            ))
        }
        if card.showsInactiveAssignee {
            items.append(TaskBadgeItem(id: "inactive", text: localizer(.inactiveEmployee), tint: .danger))
        }
        return items
    }
}
