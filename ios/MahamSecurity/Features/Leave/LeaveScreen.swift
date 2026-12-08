import MahamCore
import MahamFeatures
import SwiftUI

/// "Leave" from the menus, Home and notifications: the company's leave list, a guard's own
/// leave, or a site supervisor's two tabs. Opened for one site, the company's list keeps to
/// that site.
struct LeaveScreen: View {
    var initialSite: SiteOption?
    /// Opened from a count: the employees' list starts on the pending leaves.
    var opensOnPending = false

    @Environment(SessionStore.self) private var session
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(kind?.title ?? .leave))
            .navigationBarTitleDisplayMode(.inline)
    }

    private var kind: LeaveScreenKind? {
        LeaveScreenKind(for: session.accountType)
    }

    @ViewBuilder
    private var content: some View {
        switch kind {
        case .company?:
            CompanyLeaveScreen(initialSite: initialSite, opensOnPending: opensOnPending)
        case .own?:
            OwnLeaveScreen()
        case .siteSupervisor?:
            SiteSupervisorLeaveScreen(opensOnPending: opensOnPending)
        case nil:
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

/// The owner's and the staff's "Leave list".
private struct CompanyLeaveScreen: View {
    let initialSite: SiteOption?
    let opensOnPending: Bool

    @Environment(AppEnvironment.self) private var app
    @State private var model: LeaveListModel?

    var body: some View {
        Group {
            if let model {
                LeaveListTab(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeLeaveListModel(initialSite: initialSite, opensOnPending: opensOnPending)
            }
        }
    }
}

/// The two tabs of a site supervisor's "Leave".
private enum SupervisorLeaveTab: Hashable {
    case employees
    case own
}

/// "Employee Leave": the leaves of the employees at the supervisor's sites. "Site
/// Supervisor Leave": the supervisor's own.
private struct SiteSupervisorLeaveScreen: View {
    let opensOnPending: Bool

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var employees: LeaveListModel?
    @State private var own: OwnLeaveListModel?
    @State private var tab: SupervisorLeaveTab = .employees

    var body: some View {
        Group {
            if let employees, let own {
                VStack(spacing: 0) {
                    LeaveTabBar(items: tabItems, selection: $tab)
                    if tab == .employees {
                        LeaveListTab(model: employees)
                    } else {
                        OwnLeaveContent(model: own)
                    }
                }
            } else {
                LoadingStateView()
            }
        }
        .task {
            if employees == nil {
                employees = app.makeLeaveListModel(initialSite: nil, opensOnPending: opensOnPending)
                own = app.makeOwnLeaveListModel(kind: .pending)
            }
        }
    }

    private var tabItems: [LeaveTabItem<SupervisorLeaveTab>] {
        let summary: DashboardSummary? = app.pendingCounts.summary
        return [
            LeaveTabItem(
                tab: .employees,
                title: localizer(.employee) + " " + localizer(.leave),
                count: summary?[.pendingLeaveRequests]
            ),
            LeaveTabItem(
                tab: .own,
                title: localizer(.siteSupervisor) + " " + localizer(.leave),
                count: summary?[.pendingLeaveRequestsSiteSupervisors]
            ),
        ]
    }
}

/// One tab of a leave tab bar, with the count of what waits in it.
struct LeaveTabItem<Tab: Hashable>: Identifiable {
    let tab: Tab
    let title: String
    let count: Int?

    var id: Tab { tab }
}

/// Tabs drawn as chips, each with its waiting count: side by side while their words fit on
/// one line, stacked otherwise.
struct LeaveTabBar<Tab: Hashable>: View {
    let items: [LeaveTabItem<Tab>]
    @Binding var selection: Tab

    var body: some View {
        MahamButtonRow {
            chips
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    private var chips: some View {
        ForEach(items) { (item: LeaveTabItem<Tab>) in
            MahamChip(
                item.title,
                badge: BadgeCount.text(for: item.count ?? 0),
                isSelected: selection == item.tab,
                fillsWidth: true
            ) {
                selection = item.tab
            }
        }
    }
}

/// What the leave filter sheet is opened with.
struct LeaveFilterRequest: Identifiable {
    let id = UUID()
    let draft: LeaveFilterDraft
}

/// Which leave a rejection reason is typed for.
struct LeaveRejectRequest: Identifiable {
    let id: String
}

/// The company's leaves, or a site supervisor's employees' leaves: tabs, search, filter,
/// export, apply on behalf, and each leave's card with its actions.
struct LeaveListTab: View {
    let model: LeaveListModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: LeaveFilterRequest?
    @State private var confirmation: ConfirmationRequest?
    @State private var rejection: LeaveRejectRequest?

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
        guarded
            .task {
                await model.start()
            }
            .onAppear {
                Task {
                    await model.reappeared()
                    await app.pendingCounts.refresh()
                }
            }
    }

    @ViewBuilder
    private var guarded: some View {
        if model.canView {
            VStack(spacing: 0) {
                if model.showsWorkforceTabs {
                    LeaveTabBar(items: workforceItems, selection: workforce)
                }
                if let status = model.statusFilterTitle {
                    AppliedFilterBar(title: localizer(status)) {
                        Task {
                            await model.clearFilters()
                        }
                    }
                }
                list
            }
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
                    BottomActionButton(title: localizer(.applyLeave), systemImage: "calendar.badge.plus", size: .key) {
                        model.add()
                    }
                }
            }
            .mahamConfirmation($confirmation)
            .overlay {
                if model.busyLeaveID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $filter) { (request: LeaveFilterRequest) in
                LeaveFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: $rejection) { (request: LeaveRejectRequest) in
                LeaveRejectSheet(recentReasons: model.recentReasons) { (reason: String) in
                    reject(entryID: request.id, reason: reason)
                }
            }
            .sheet(item: exportedFile) { (file: ExportedFile) in
                ShareSheet(items: [file.url])
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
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
            filter = LeaveFilterRequest(draft: model.makeFilterDraft())
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noLeaveListFound),
            emptySystemImage: "calendar.badge.exclamationmark",
            filtering: listFiltering
        ) { (entry: LeaveEntry) in
            LeaveCardView(
                card: model.card(for: entry),
                imageURL: app.configuration.mediaURL(forPath: model.card(for: entry).profileImagePath),
                onOpen: { model.open(entry) },
                onEdit: { model.edit(entry) },
                onCancel: { askToCancel(entry) },
                onReject: { rejection = LeaveRejectRequest(id: entry.id) },
                onApprove: { askToApprove(entry) }
            )
        }
    }

    private var workforceItems: [LeaveTabItem<Workforce>] {
        let summary: DashboardSummary? = app.pendingCounts.summary
        return [
            LeaveTabItem(tab: .employees, title: localizer(.employees), count: summary?[.pendingLeaveRequests]),
            LeaveTabItem(
                tab: .siteSupervisors,
                title: localizer(.siteSupervisors),
                count: summary?[.pendingLeaveRequestsSiteSupervisors]
            ),
        ]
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

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func findEntry(id: String) -> LeaveEntry? {
        model.list.items.first { (candidate: LeaveEntry) in candidate.id == id }
    }

    private func askToApprove(_ entry: LeaveEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.approve),
            message: localizer(.approveDesc),
            confirmTitle: localizer(.approve)
        ) {
            Task {
                await model.approve(entry)
            }
        }
    }

    private func askToCancel(_ entry: LeaveEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.cancelLeave),
            message: localizer(.areYouSureYouWantToCancelThisLeave),
            confirmTitle: localizer(.cancelLeave),
            isDestructive: true
        ) {
            Task {
                await model.cancel(entry)
            }
        }
    }

    private func reject(entryID: String, reason: String) {
        rejection = nil
        guard let entry = findEntry(id: entryID) else { return }
        Task {
            await model.reject(entry, reason: reason)
        }
    }

    private func apply(_ draft: LeaveFilterDraft) {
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

/// One leave on the company's list: the person, the two steps, the leave and its days,
/// and the actions the viewer may take.
struct LeaveCardView: View {
    let card: LeaveCard
    let imageURL: URL?
    let onOpen: () -> Void
    let onEdit: () -> Void
    let onCancel: () -> Void
    let onReject: () -> Void
    let onApprove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Button(action: onOpen) {
                    LeaveCardSummary(card: card, imageURL: imageURL)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(!card.canOpen)
                .accessibilityHint(card.canOpen ? localizer(.viewInfo) : "")
                if card.hasActions {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .brand, perform: onEdit))
        }
        if card.showsCancel {
            items.append(TaskActionItem(id: "cancel", title: localizer(.cancel), tint: .danger, perform: onCancel))
        }
        if card.showsDecision {
            items.append(TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true, perform: onReject))
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(LeaveColors.approved), isKey: true, perform: onApprove))
        }
        return items
    }
}

/// Everything on a company leave card above its actions.
private struct LeaveCardSummary: View {
    let card: LeaveCard
    let imageURL: URL?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            header
            LeaveStepTilesView(steps: card.steps)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                InfoRow(localizer(.leaveType), value: typeText)
                if let siteName = card.siteName {
                    InfoRow(localizer(.siteName), value: siteName)
                }
                InfoRow(localizer(.dateRange), value: card.dateRange)
            }
            TaskBadgeRow(badges: badges)
            LeaveCardNotes(
                reason: card.reason,
                rejectionReason: card.rejectionReason,
                raisedBy: card.raisedBy,
                decider: card.decider
            )
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var header: some View {
        HStack(spacing: MahamSpacing.medium) {
            AvatarView(name: localizer(card.personName), imageURL: imageURL)
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(card.personName))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let email = card.personEmail {
                    Text(email)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var typeText: String {
        let name: String = localizer(card.typeName)
        guard let code = card.typeCode else { return name }
        return name + " (" + code + ")"
    }

    private var badges: [TaskBadgeItem] {
        var items: [TaskBadgeItem] = [
            TaskBadgeItem(id: "days", text: card.dayCount.number + " " + localizer(card.dayCount.word), tint: .brand),
        ]
        if let duration = card.singleDayDuration {
            items.append(TaskBadgeItem(id: "duration", text: localizer(duration.title), tint: .muted))
        }
        if card.attachmentCount > 0 {
            items.append(TaskBadgeItem(
                id: "files",
                text: localizer(.attachmentCount, String(card.attachmentCount)),
                tint: .muted
            ))
        }
        return items
    }
}

/// The site step and the company step, or "Cancelled".
struct LeaveStepTilesView: View {
    let steps: LeaveStepTiles

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch steps {
        case .cancelled:
            TaskBadge(text: localizer(LeaveStatus.cancelled.title), tint: LeaveStatus.cancelled.tint)
        case .companyOnly(let company):
            tile(localizer(.companyStatus), company)
        case .both(let site, let company):
            if dynamicTypeSize.isAccessibilitySize {
                VStack(spacing: MahamSpacing.small) {
                    tile(localizer(.siteStatus), site)
                    tile(localizer(.companyStatus), company)
                }
            } else {
                HStack(alignment: .top, spacing: MahamSpacing.small) {
                    tile(localizer(.siteStatus), site)
                    tile(localizer(.companyStatus), company)
                }
            }
        }
    }

    private func tile(_ title: String, _ status: LeaveStepStatus) -> some View {
        TaskStateTile(title: title, value: localizer(status.title), tint: status.tint)
    }
}

/// The reason, the rejection, who applied and who decided, under a leave card.
struct LeaveCardNotes: View {
    let reason: String?
    let rejectionReason: String?
    let raisedBy: String?
    let decider: LeaveDecider?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if let reason {
                Text(localizer(.reason) + ": " + reason)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(MahamSpacing.small)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            }
            if let rejectionReason {
                Text(localizer(.reasonRejection, rejectionReason))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(MahamSpacing.small)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(MahamColor.error.opacity(0.08), in: RoundedRectangle.mahamRounded(MahamRadius.small))
            }
            if let raisedBy {
                Text(localizer(.leaveRequestRaised) + " · " + raisedBy)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let decider {
                Text(localizer(decider.text))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }
}

/// The overall status, the leave category and a range of days. Nothing reaches the list
/// until "Apply".
struct LeaveFilterSheet: View {
    let onApply: (LeaveFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: LeaveFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: LeaveFilterDraft, onApply: @escaping (LeaveFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.leave) + " " + localizer(.filter))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.selectStatus),
                    selection: $draft.status,
                    choices: LeaveFilterDraft.statuses,
                    allTitle: localizer(.all)
                ) { (status: LeaveStatus) in
                    localizer(status.title)
                }
                TaskMenuPicker(
                    localizer(.selectLeaveType),
                    selection: $draft.category,
                    choices: LeaveFilterDraft.categories,
                    allTitle: localizer(.all)
                ) { (category: LeaveCategory) in
                    localizer(category.title)
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(
                    canClear: draft.dates.canClear,
                    onApply: { onApply(draft) },
                    onClear: onClear
                )
            }
        }
    }
}

/// The reason of a rejection, required, with the last reasons this person rejected with as
/// one-tap choices.
struct LeaveRejectSheet: View {
    let recentReasons: [String]
    let onSubmit: (String) -> Void

    @State private var draft: LeaveRejectDraft = LeaveRejectDraft()

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.reject)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.areYouSureYouWantToRejectTheLeaveIf))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                RecentReasonChips(reasons: recentReasons, text: $draft.reason)
                MahamTextArea(
                    localizer(.rejectReason),
                    text: $draft.reason,
                    prompt: localizer(.enterRejectReason),
                    error: localizer.text(draft.reasonError),
                    isRequired: true
                )
                .formField(LeaveRejectDraft.Field.reason)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.reject), systemImage: "xmark", size: .key, role: .destructive, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                }
            }
            .formCheckFeedback(draft.check)
        }
    }

    private func submit() {
        guard let reason = draft.validate() else { return }
        onSubmit(reason)
    }
}
