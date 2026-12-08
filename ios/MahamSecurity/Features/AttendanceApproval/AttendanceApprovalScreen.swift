import MahamCore
import MahamFeatures
import SwiftUI

/// "Attendance Approval": late check-in and early check-out requests of employees and of
/// site supervisors, with a search and a filter. The reviewer whose turn it is approves or
/// rejects on the card; the company revokes the rejection that decides a day.
struct AttendanceApprovalScreen: View {
    /// Opened from a count: the list starts on the requests that wait for the viewer.
    var opensOnPending = false

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceApprovalListModel?

    var body: some View {
        Group {
            if let model {
                AttendanceApprovalList(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.attendanceApproval))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAttendanceApprovalListModel(opensOnPending: opensOnPending)
            }
        }
    }
}

/// What the filter sheet is opened with.
private struct ApprovalFilterRequest: Identifiable {
    let id = UUID()
    let draft: AttendanceApprovalFilterDraft
}

private struct AttendanceApprovalList: View {
    let model: AttendanceApprovalListModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: ApprovalFilterRequest?
    @State private var decision: ApprovalDecisionRequest?
    @State private var revoke: ApprovalRevokeRequest?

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
            content
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = ApprovalFilterRequest(draft: model.makeFilterDraft())
                        }
                    }
                }
                .modifier(AttendanceApprovalListSheets(model: model, filter: $filter, decision: $decision, revoke: $revoke))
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

    private var content: some View {
        VStack(spacing: 0) {
            if model.showsWorkforceTabs {
                CountedTabBar(
                    tabs: Workforce.allCases,
                    selection: model.workforce,
                    title: { (tab: Workforce) in localizer(tab.tabTitle) },
                    count: { (tab: Workforce) in model.pendingCount(tab) },
                    onSelect: { (tab: Workforce) in
                        Task {
                            await model.select(tab)
                        }
                    }
                )
            }
            if let status = model.statusFilterTitle {
                AppliedFilterBar(title: localizer(status)) {
                    Task {
                        await model.clearFilters()
                    }
                }
            }
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noAttendanceApprovals),
                emptyMessage: localizer(.noAttendanceApprovalsDesc),
                emptySystemImage: "clock.badge.exclamationmark",
                filtering: listFiltering
            ) { (approval: AttendanceApproval) in
                let card: AttendanceApprovalCard = model.card(for: approval, languageCode: localizer.language.code)
                AttendanceApprovalCardView(
                    card: card,
                    imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                    onOpen: { model.open(approval) },
                    onApprove: { decision = ApprovalDecisionRequest(approval: approval, approves: true) },
                    onReject: { decision = ApprovalDecisionRequest(approval: approval, approves: false) },
                    onRevoke: { revoke = ApprovalRevokeRequest(approval: approval) }
                )
            }
        }
    }
}

/// The sheets of the list, kept apart so the list's body stays small.
private struct AttendanceApprovalListSheets: ViewModifier {
    let model: AttendanceApprovalListModel
    @Binding var filter: ApprovalFilterRequest?
    @Binding var decision: ApprovalDecisionRequest?
    @Binding var revoke: ApprovalRevokeRequest?

    @Environment(AppEnvironment.self) private var app

    func body(content: Content) -> some View {
        content
            .sheet(item: $filter) { (request: ApprovalFilterRequest) in
                AttendanceApprovalFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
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
    }

    private func changed() {
        Task {
            await model.changed()
        }
    }

    private func apply(_ draft: AttendanceApprovalFilterDraft) {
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

/// The request type, the two steps and the days. Nothing reaches the list until "Apply".
private struct AttendanceApprovalFilterSheet: View {
    let onApply: (AttendanceApprovalFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: AttendanceApprovalFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: AttendanceApprovalFilterDraft, onApply: @escaping (AttendanceApprovalFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                TaskMenuPicker(
                    localizer(.requestType),
                    selection: $draft.type,
                    choices: AttendanceApprovalType.allCases,
                    allTitle: localizer(.all)
                ) { (type: AttendanceApprovalType) in
                    localizer(type.title)
                }
                TaskMenuPicker(
                    localizer(.siteStatus),
                    selection: $draft.siteStatus,
                    choices: draft.siteStatusChoices,
                    allTitle: localizer(.all)
                ) { (status: AttendanceApprovalStatus) in
                    localizer(status.title)
                }
                TaskMenuPicker(
                    localizer(.companyStatus),
                    selection: $draft.companyStatus,
                    choices: draft.companyStatusChoices,
                    allTitle: localizer(.all)
                ) { (status: AttendanceApprovalStatus) in
                    localizer(status.title)
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}
