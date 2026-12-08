import MahamCore
import MahamFeatures
import SwiftUI

/// One manual entry request in full: the request, the site's request against the
/// company's decision with the reason, then the day's other manual requests or the
/// history of the shift's requests. The answer, the withdrawal and the revoke sit at the
/// bottom for whoever may take them.
struct ManualEntryDetailsScreen: View {
    let request: ManualEntryRequest

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ManualEntryDetailsModel?

    var body: some View {
        Group {
            if let model {
                ManualEntryDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.attendanceApprovalManualEntry))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeManualEntryDetailsModel(request: request)
            }
        }
    }
}

private struct ManualEntryDetailsContent: View {
    let model: ManualEntryDetailsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var decision: ManualEntryDecisionRequest?
    @State private var revoke: ManualEntryRevokeRequest?
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        if model.canView {
            content
                .safeAreaInset(edge: .bottom) {
                    actionBar
                }
                .modifier(ManualEntryDetailsSheets(model: model, decision: $decision, revoke: $revoke))
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.isCancelling {
                        BlockingLoaderView()
                    }
                }
                .task {
                    await model.load()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        let code: String = localizer.language.code
        let card: ManualEntryCard = model.card(languageCode: code)
        return MahamScreen(onRefresh: { await model.retry() }) {
            ManualEntryCardView(
                card: card,
                imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                onOpen: nil
            )
            ManualEntryComparisonCard(comparison: model.comparison)
            MahamSegmentedPicker(localizer(.requestDetails), selection: tab, options: ManualEntryDetailsModel.Tab.allCases) { (tab: ManualEntryDetailsModel.Tab) in
                localizer(tab.title)
            }
            LoadPhaseView(model.phase, retry: retry) {
                tabContent(languageCode: code)
            }
        }
    }

    @ViewBuilder
    private func tabContent(languageCode: String) -> some View {
        switch model.tab {
        case .shiftActions:
            ManualDayRequestsSection(
                header: model.shiftHeader(languageCode: languageCode),
                rows: model.dayRequests(languageCode: languageCode),
                note: localizer(.manualEntryDayRequestsNote)
            )
        case .history:
            ApprovalHistorySection(
                requestLines: model.requestHistory(languageCode: languageCode),
                groups: model.historyGroups(languageCode: languageCode),
                hasShiftHistory: model.hasShiftHistory
            )
        }
    }

    @ViewBuilder
    private var actionBar: some View {
        if !actions.isEmpty {
            TaskActionBar(actions: actions)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
                .frame(maxWidth: .infinity)
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if model.canRevoke {
            items.append(TaskActionItem(id: "revoke", title: localizer(.approvalRevokeCurrentFinal), tint: .danger) {
                revoke = ManualEntryRevokeRequest(request: model.request)
            })
        }
        if model.canCancel {
            items.append(TaskActionItem(id: "cancel", title: localizer(.cancel), tint: .danger, isKey: true, perform: confirmCancel))
        }
        if model.canAnswer {
            items.append(TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true) {
                decision = ManualEntryDecisionRequest(request: model.request, approves: false)
            })
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), isKey: true) {
                decision = ManualEntryDecisionRequest(request: model.request, approves: true)
            })
        }
        return items
    }

    private var tab: Binding<ManualEntryDetailsModel.Tab> {
        Binding(
            get: { model.tab },
            set: { (chosen: ManualEntryDetailsModel.Tab) in model.tab = chosen }
        )
    }

    private func confirmCancel() {
        confirmation = ConfirmationRequest(
            title: localizer(.cancelManualEntryRequestTitle),
            message: localizer(.cancelManualEntryRequestDesc),
            confirmTitle: localizer(.yesLabel),
            isDestructive: true
        ) {
            Task {
                await model.cancel()
            }
        }
    }

    private func retry() {
        Task {
            await model.retry()
        }
    }
}

/// The approve, reject and revoke sheets of the request's screen. Each one that went
/// through takes the screen back to the list, which loads again.
private struct ManualEntryDetailsSheets: ViewModifier {
    let model: ManualEntryDetailsModel
    @Binding var decision: ManualEntryDecisionRequest?
    @Binding var revoke: ManualEntryRevokeRequest?

    func body(content: Content) -> some View {
        content
            .sheet(item: $decision) { (request: ManualEntryDecisionRequest) in
                decisionSheet(request)
            }
            .sheet(item: $revoke) { (_: ManualEntryRevokeRequest) in
                PenaltyRevokeSheet(model: model.makeRevokeModel()) {
                    revoke = nil
                    model.finished()
                }
            }
    }

    @ViewBuilder
    private func decisionSheet(_ request: ManualEntryDecisionRequest) -> some View {
        if request.approves {
            ManualEntryApproveSheet(model: model.makeApproveModel()) {
                decision = nil
                model.finished()
            }
        } else {
            ManualEntryRejectSheet(model: model.makeRejectModel()) {
                decision = nil
                model.finished()
            }
        }
    }
}

/// What the site asked for against what the company applied, when they differ, and the
/// reason the request gave.
private struct ManualEntryComparisonCard: View {
    let comparison: ManualEntryComparison

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if let siteAction = comparison.siteAction {
                    Text(localizer(.manualEntryActionCompareText))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                    side(localizer(.siteRequestedUpper), localizer(siteAction), comparison.siteTimes, tint: .hex(TaskColors.yellow))
                    side(
                        localizer(.companyAppliedUpper),
                        localizer.text(comparison.companyAction) ?? "\u{2014}",
                        comparison.companyTimes,
                        tint: .hex(TaskColors.green)
                    )
                }
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(localizer(.reason))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                    Text(comparison.reason ?? localizer(.manualEntryNoReason))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(MahamSpacing.medium)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            }
        }
    }

    /// One side of the comparison, marked by a badge in its colour so that the colour is
    /// never the only sign of which side it is.
    private func side(_ title: String, _ action: String, _ times: String?, tint: TaskTint) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            TaskBadge(text: title, tint: tint)
            Text(ManualEntryText.action(action, times: times))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .accessibilityElement(children: .combine)
    }
}

/// "Manual entry requests for this day": whose day and which shift, then every manual
/// request filed for it with its status, its action and who filed it.
struct ManualDayRequestsSection: View {
    let header: ShiftContextHeader?
    let rows: [ManualDayRequestRow]
    let note: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            RequestSectionTitle(text: localizer(.manualEntryDayRequestsTitle))
            if let header {
                ShiftContextCard(header: header)
            }
            if rows.isEmpty {
                Text(localizer(.attendanceApprovalNoExistingActionsFound))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            } else {
                RequestNote(text: note)
                ForEach(rows) { (row: ManualDayRequestRow) in
                    ManualDayRequestRowView(row: row)
                }
            }
        }
    }
}

/// One manual request of the day.
private struct ManualDayRequestRowView: View {
    let row: ManualDayRequestRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                    Text(localizer(row.title))
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    TaskBadge(text: localizer(row.status.title), tint: row.status.tint)
                }
                Text(localizer(.attendanceApprovalActionColumn) + ": " + ManualEntryText.action(localizer(row.action), times: row.times))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                if !row.performedAt.isEmpty {
                    Text(row.performedAt)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                Text(localizer(.attendanceApprovalByLower, actorText))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
        }
    }

    private var actorText: String {
        guard let role = row.actorRole else { return row.actorName }
        return row.actorName + " (" + localizer(role) + ")"
    }
}
