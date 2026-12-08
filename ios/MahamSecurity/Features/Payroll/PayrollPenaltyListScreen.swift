import MahamCore
import MahamFeatures
import SwiftUI

/// "Penalty List" of a payroll month: employees' and site supervisors' tabs with what
/// waits in each, and in each workforce the month's penalties, selfie penalties, task
/// penalties, attendance approvals and manual entries, with one search, to decide or
/// revoke before salaries are released.
struct PayrollPenaltyListScreen: View {
    let period: PayrollMonth

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollPenaltyListModel?

    var body: some View {
        Group {
            if let model {
                PayrollPenaltyListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.penaltyList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollPenaltyListModel(period: period)
            }
        }
    }
}

private struct PayrollPenaltyListContent: View {
    let model: PayrollPenaltyListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""

    /// An empty tab says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canUse {
            VStack(spacing: 0) {
                Text(localizer(.payrollPenaltyListHint) + " " + model.monthTitle(languageCode: localizer.language.code))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.top, MahamSpacing.small)
                CountedTabBar(
                    tabs: Workforce.allCases,
                    selection: model.workforce,
                    title: { (tab: Workforce) in localizer(tab.tabTitle) },
                    count: { (tab: Workforce) in model.count(for: tab) },
                    onSelect: { (tab: Workforce) in
                        Task {
                            await model.select(tab)
                        }
                    }
                )
                CountedTabBar(
                    tabs: model.tabs,
                    selection: model.tab,
                    title: { (tab: PayrollPenaltyTab) in localizer(tab.title) },
                    count: { (tab: PayrollPenaltyTab) in model.count(for: tab) },
                    onSelect: { (tab: PayrollPenaltyTab) in
                        Task {
                            await model.select(tab)
                        }
                    }
                )
                tabContent
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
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
    private var tabContent: some View {
        switch model.tab {
        case .penalties:
            PayrollPenaltiesTab(tab: model.penalties, filtering: listFiltering)
        case .selfie:
            PayrollPenaltiesTab(tab: model.selfie, filtering: listFiltering)
        case .tasks:
            PayrollTaskPenaltiesTab(tab: model.tasks, filtering: listFiltering)
        case .approvals:
            PayrollApprovalsTab(tab: model.approvals, filtering: listFiltering)
        case .manualEntries:
            PayrollManualEntriesTab(tab: model.manualEntries, filtering: listFiltering)
        }
    }
}

/// The penalties or the selfie penalties, with the approve, reject and revoke sheets.
private struct PayrollPenaltiesTab: View {
    let tab: PayrollPenaltyTabModel
    let filtering: ListFiltering

    @Environment(Localizer.self) private var localizer
    @State private var decision: PenaltyDecisionRequest?

    var body: some View {
        if tab.canView {
            PaginatedListView(
                tab.list,
                emptyTitle: localizer(.noPenaltiesFound),
                emptySystemImage: "banknote",
                filtering: filtering
            ) { (penalty: Penalty) in
                PenaltyCardView(
                    card: tab.card(for: penalty, languageCode: localizer.language.code),
                    onOpen: { tab.open(penalty) },
                    onDecide: { (kind: PenaltyDecisionRequest.Kind) in
                        decision = PenaltyDecisionRequest(kind: kind, penalty: penalty)
                    }
                )
            }
            .overlay {
                if tab.busyID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $decision) { (request: PenaltyDecisionRequest) in
                PenaltyDecisionSheet(
                    request: request,
                    makeRevokeModel: { tab.makeRevokeModel(for: request.penalty) },
                    onApprove: { (amount: Double) in
                        decision = nil
                        Task {
                            await tab.approve(request.penalty, amount: amount)
                        }
                    },
                    onReject: { (reason: String) in
                        decision = nil
                        Task {
                            await tab.reject(request.penalty, reason: reason)
                        }
                    },
                    onRevoked: {
                        decision = nil
                        Task {
                            await tab.revoked(request.penalty)
                        }
                    }
                )
            }
        } else {
            AccessDeniedView()
        }
    }
}

/// The applied task penalties, with the revoke sheet.
private struct PayrollTaskPenaltiesTab: View {
    let tab: PayrollTaskPenaltyTabModel
    let filtering: ListFiltering

    @Environment(Localizer.self) private var localizer
    @State private var revoke: TaskPenaltyRevokeRequest?

    var body: some View {
        if tab.canView {
            PaginatedListView(
                tab.list,
                emptyTitle: localizer(.noTaskPenaltiesFound),
                emptySystemImage: "exclamationmark.triangle",
                filtering: filtering
            ) { (entry: TaskPenaltyEntry) in
                TaskPenaltyCardView(
                    card: tab.card(for: entry),
                    onOpen: { tab.open(entry) },
                    onRevoke: { revoke = TaskPenaltyRevokeRequest(id: entry.id) }
                )
            }
            .overlay {
                if tab.busyID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $revoke) { (request: TaskPenaltyRevokeRequest) in
                TaskPenaltyRevokeSheet { (reason: String) in
                    revokePenalty(id: request.id, reason: reason)
                }
            }
        } else {
            AccessDeniedView()
        }
    }

    private func revokePenalty(id: String, reason: String) {
        revoke = nil
        guard let entry = tab.list.items.first(where: { (item: TaskPenaltyEntry) in item.id == id }) else { return }
        Task {
            await tab.revoke(entry, reason: reason)
        }
    }
}

/// The late check-in and early check-out requests, with the answer and revoke sheets.
private struct PayrollApprovalsTab: View {
    let tab: PayrollApprovalTabModel
    let filtering: ListFiltering

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var decision: ApprovalDecisionRequest?
    @State private var revoke: ApprovalRevokeRequest?

    var body: some View {
        if tab.canView {
            PaginatedListView(
                tab.list,
                emptyTitle: localizer(.noAttendanceApprovals),
                emptyMessage: localizer(.noAttendanceApprovalsDesc),
                emptySystemImage: "clock.badge.exclamationmark",
                filtering: filtering
            ) { (approval: AttendanceApproval) in
                let card: AttendanceApprovalCard = tab.card(for: approval, languageCode: localizer.language.code)
                AttendanceApprovalCardView(
                    card: card,
                    imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                    onOpen: { tab.open(approval) },
                    onApprove: { decision = ApprovalDecisionRequest(approval: approval, approves: true) },
                    onReject: { decision = ApprovalDecisionRequest(approval: approval, approves: false) },
                    onRevoke: { revoke = ApprovalRevokeRequest(approval: approval) }
                )
            }
            .sheet(item: $decision) { (request: ApprovalDecisionRequest) in
                AttendanceApprovalDecisionSheet(
                    model: app.makeAttendanceApprovalDecisionModel(approval: request.approval, approves: request.approves)
                ) {
                    decision = nil
                    changed()
                }
            }
            .sheet(item: $revoke) { (request: ApprovalRevokeRequest) in
                PenaltyRevokeSheet(model: app.makeApprovalRevokeModel(approval: request.approval)) {
                    revoke = nil
                    changed()
                }
            }
        } else {
            AccessDeniedView()
        }
    }

    private func changed() {
        Task {
            await tab.changed()
        }
    }
}

/// The manual entry requests that act on the day, with the answer and revoke sheets.
private struct PayrollManualEntriesTab: View {
    let tab: PayrollManualEntryTabModel
    let filtering: ListFiltering

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var decision: ManualEntryDecisionRequest?
    @State private var revoke: ManualEntryRevokeRequest?

    var body: some View {
        if tab.canView {
            PaginatedListView(
                tab.list,
                emptyTitle: localizer(.attendanceApprovalManualEntry),
                emptyMessage: localizer(.noAttendanceApprovalsDesc),
                emptySystemImage: "calendar.badge.plus",
                filtering: filtering
            ) { (request: ManualEntryRequest) in
                let card: ManualEntryCard = tab.card(for: request, languageCode: localizer.language.code)
                ManualEntryCardView(
                    card: card,
                    imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                    onOpen: { tab.open(request) },
                    onApprove: { decision = ManualEntryDecisionRequest(request: request, approves: true) },
                    onReject: { decision = ManualEntryDecisionRequest(request: request, approves: false) },
                    onRevoke: { revoke = ManualEntryRevokeRequest(request: request) }
                )
            }
            .sheet(item: $decision) { (request: ManualEntryDecisionRequest) in
                decisionSheet(request)
            }
            .sheet(item: $revoke) { (request: ManualEntryRevokeRequest) in
                PenaltyRevokeSheet(model: app.makeManualEntryRevokeModel(request: request.request)) {
                    revoke = nil
                    changed()
                }
            }
        } else {
            AccessDeniedView()
        }
    }

    @ViewBuilder
    private func decisionSheet(_ request: ManualEntryDecisionRequest) -> some View {
        if request.approves {
            ManualEntryApproveSheet(model: app.makeManualEntryApproveModel(request: request.request)) {
                decision = nil
                changed()
            }
        } else {
            ManualEntryRejectSheet(model: app.makeManualEntryRejectModel(request: request.request)) {
                decision = nil
                changed()
            }
        }
    }

    private func changed() {
        Task {
            await tab.changed()
        }
    }
}
