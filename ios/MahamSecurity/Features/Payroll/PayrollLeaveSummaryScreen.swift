import MahamCore
import MahamFeatures
import SwiftUI

/// "Leave Summary" of a payroll month: the month's leaves of the dashboard's workforce, with
/// a search and a status filter. Pending leaves are approved or rejected one by one, or
/// ticked and decided together.
struct PayrollLeaveSummaryScreen: View {
    let period: PayrollMonth

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollLeaveSummaryModel?

    var body: some View {
        Group {
            if let model {
                PayrollLeaveSummaryContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollLeaveSummaryModel(period: period)
            }
        }
    }

    private var title: String {
        guard let model else { return localizer(.leaveSummaryLabel) }
        return localizer(.leaveSummaryLabel) + " - " + model.monthTitle(languageCode: localizer.language.code)
    }
}

private struct PayrollLeaveSummaryContent: View {
    let model: PayrollLeaveSummaryModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var confirmation: ConfirmationRequest?

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canUse {
            VStack(spacing: 0) {
                MahamChipBar(
                    tabs: PayrollLeaveRules.statusChoices,
                    selection: model.status,
                    title: { (status: LeaveStatus?) in localizer(PayrollLeaveRules.filterTitle(status)) },
                    onSelect: { (status: LeaveStatus?) in
                        Task {
                            await model.selectStatus(status)
                        }
                    }
                )
                if model.canSelectAll {
                    PayrollLeaveBulkBar(model: model, onDecide: askBulk)
                }
                PaginatedListView(
                    model.list,
                    emptyTitle: localizer(.noLeaveListFound),
                    emptySystemImage: "calendar",
                    filtering: listFiltering
                ) { (entry: LeaveEntry) in
                    PayrollLeaveRowView(
                        model: model,
                        entry: entry,
                        onApprove: { askApprove(entry) },
                        onReject: { askReject(entry) }
                    )
                }
            }
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
            }
            .overlay {
                if model.isWorking {
                    BlockingLoaderView()
                }
            }
            .mahamConfirmation($confirmation)
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func askApprove(_ entry: LeaveEntry) {
        guard model.canDecideAlone(entry) else { return }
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

    private func askReject(_ entry: LeaveEntry) {
        guard model.prepareReject(entry) else { return }
        confirmation = ConfirmationRequest(
            title: localizer(.reject),
            message: localizer(.areYouSureYouWantToRejectTheLeaveIf),
            confirmTitle: localizer(.reject),
            isDestructive: true
        ) {
            Task {
                await model.reject(entry)
            }
        }
    }

    private func askBulk(approve: Bool) {
        guard model.prepareBulk(approve: approve) else { return }
        confirmation = ConfirmationRequest(
            title: localizer(approve ? .approve : .reject),
            message: localizer(approve ? .approveDesc : .areYouSureYouWantToRejectTheLeaveIf),
            confirmTitle: localizer(approve ? .approve : .reject),
            isDestructive: !approve
        ) {
            Task {
                await model.decideSelected(approve: approve)
            }
        }
    }
}

/// "Select All" over the pending leaves and, once one is ticked, Approve and Reject for the
/// ticked ones.
private struct PayrollLeaveBulkBar: View {
    let model: PayrollLeaveSummaryModel
    let onDecide: (Bool) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Toggle(isOn: Binding(get: { model.isAllSelected }, set: { (_: Bool) in model.toggleAll() })) {
                Text(localizer(.selectAll))
            }
            .toggleStyle(MahamCheckboxToggleStyle())
            if model.showsBulkActions {
                TaskActionBar(actions: actions)
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.bottom, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }

    private var actions: [TaskActionItem] {
        [
            TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(LeaveColors.approved), isKey: true) {
                onDecide(true)
            },
            TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true) {
                onDecide(false)
            },
        ]
    }
}

/// A leave of the month: who, its status, type, days and dates, and for a pending leave the
/// viewer may decide the tick box, the rejection reason and the two buttons.
private struct PayrollLeaveRowView: View {
    let model: PayrollLeaveSummaryModel
    let entry: LeaveEntry
    let onApprove: () -> Void
    let onReject: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let row: PayrollLeaveRow = model.row(for: entry, languageCode: localizer.language.code)
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                if row.canDecide {
                    Toggle(isOn: Binding(get: { model.isSelected(entry) }, set: { (_: Bool) in model.toggle(entry) })) {
                        Text(localizer(.select))
                    }
                    .toggleStyle(MahamCheckboxToggleStyle())
                    .accessibilityLabel(localizer(.select) + ", " + row.name)
                }
                header(row)
                details(row)
                if row.canDecide {
                    decision
                } else if let reason = row.rejectionReason {
                    InfoRow(localizer(.rejectionReason), value: reason)
                }
                if !row.days.isEmpty {
                    dates(row)
                }
            }
        }
    }

    private func header(_ row: PayrollLeaveRow) -> some View {
        HStack(spacing: MahamSpacing.medium) {
            AvatarView(name: row.name, imageURL: app.configuration.mediaURL(forPath: row.profileImage))
            VStack(alignment: .leading, spacing: 2) {
                Text(row.name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let email = row.email {
                    Text(email)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let status = row.status {
                TaskBadge(text: localizer(PayrollLeaveRules.filterTitle(status)), tint: row.statusTint)
            }
        }
    }

    private func details(_ row: PayrollLeaveRow) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.leaveType), value: row.category.map { (key: LKey) in localizer(key) } ?? "-")
            InfoRow(localizer(.totalDays), value: row.totalDays)
            if let approvedDate = row.approvedDate {
                InfoRow(localizer(.approvedDate), value: approvedDate)
            }
        }
    }

    @ViewBuilder
    private var decision: some View {
        MahamTextField(
            localizer(.rejectionReason),
            text: Binding(get: { model.reason(of: entry) }, set: { (text: String) in model.setReason(text, of: entry) }),
            prompt: localizer(.rejectionReasonHint),
            error: localizer.text(model.reasonError(of: entry))
        )
        TaskActionBar(actions: [
            TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(LeaveColors.approved), isKey: true, perform: onApprove),
            TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true, perform: onReject),
        ])
        .disabled(!model.canDecideAlone(entry))
    }

    private func dates(_ row: PayrollLeaveRow) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(localizer(.leaveDate))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            TaskBadgeRow(badges: row.days.map { (day: PayrollLeaveDayChip) in
                TaskBadgeItem(id: String(day.id), text: dayText(day), tint: .brand)
            })
        }
    }

    private func dayText(_ day: PayrollLeaveDayChip) -> String {
        guard let duration = day.duration else { return day.date }
        return day.date + " (" + localizer(duration) + ")"
    }
}
