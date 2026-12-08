import MahamCore
import MahamFeatures
import SwiftUI

/// One late check-in or early check-out request in full: the request, then the other
/// actions on its shift or the history of the shift's requests. Approve and reject sit at
/// the bottom while it is the viewer's turn; the company revokes the day's rejection.
struct AttendanceApprovalDetailsScreen: View {
    let approval: AttendanceApproval

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceApprovalDetailsModel?

    var body: some View {
        Group {
            if let model {
                AttendanceApprovalDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.attendanceApprovalRequestDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAttendanceApprovalDetailsModel(approval: approval)
            }
        }
    }
}

private struct AttendanceApprovalDetailsContent: View {
    let model: AttendanceApprovalDetailsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var decision: ApprovalDecisionRequest?
    @State private var revoke: ApprovalRevokeRequest?

    var body: some View {
        if model.canView {
            content
                .safeAreaInset(edge: .bottom) {
                    actionBar
                }
                .sheet(item: $decision) { (request: ApprovalDecisionRequest) in
                    AttendanceApprovalDecisionSheet(model: model.makeDecisionModel(approves: request.approves)) {
                        decision = nil
                        model.finished()
                    }
                }
                .sheet(item: $revoke) { (_: ApprovalRevokeRequest) in
                    PenaltyRevokeSheet(model: model.makeRevokeModel()) {
                        revoke = nil
                        model.finished()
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
        let card: AttendanceApprovalCard = model.card(languageCode: code)
        return MahamScreen(onRefresh: { await model.retry() }) {
            AttendanceApprovalCardView(
                card: card,
                imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                onOpen: nil
            )
            MahamSegmentedPicker(localizer(.attendanceApprovalRequestDetails), selection: tab, options: AttendanceApprovalDetailsModel.Tab.allCases) { (tab: AttendanceApprovalDetailsModel.Tab) in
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
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                if let header = model.shiftHeader(languageCode: languageCode) {
                    ShiftContextCard(header: header)
                }
                ExistingActionsList(rows: model.existingActionRows(languageCode: languageCode))
            }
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
                revoke = ApprovalRevokeRequest(approval: model.approval)
            })
        }
        if model.canAnswer {
            items.append(TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true) {
                decision = ApprovalDecisionRequest(approval: model.approval, approves: false)
            })
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), isKey: true) {
                decision = ApprovalDecisionRequest(approval: model.approval, approves: true)
            })
        }
        return items
    }

    private var tab: Binding<AttendanceApprovalDetailsModel.Tab> {
        Binding(
            get: { model.tab },
            set: { (chosen: AttendanceApprovalDetailsModel.Tab) in model.tab = chosen }
        )
    }

    private func retry() {
        Task {
            await model.retry()
        }
    }
}
