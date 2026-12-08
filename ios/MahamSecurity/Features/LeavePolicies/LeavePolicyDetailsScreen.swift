import MahamCore
import MahamFeatures
import SwiftUI

/// "Leave Policy Details": the policy and its leave types. Those who may change policies
/// add types, change them and turn them on or off.
struct LeavePolicyDetailsScreen: View {
    let policy: CompanyLeavePolicy

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: LeavePolicyDetailsModel?

    var body: some View {
        Group {
            if let model {
                LeavePolicyDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.leavePolicyDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeLeavePolicyDetailsModel(policy: policy)
            }
        }
    }
}

/// The leave type filter sheet, opened with the applied choices.
private struct LeaveTypeFilterRequest: Identifiable {
    let id = UUID()
    let status: LeaveTypeStatusFilter
    let pay: LeaveTypePayFilter
}

private struct LeavePolicyDetailsContent: View {
    let model: LeavePolicyDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var filter: LeaveTypeFilterRequest?
    @State private var form: LeaveTypeFormRequest?

    var body: some View {
        if model.canView {
            MahamScreen(spacing: MahamSpacing.normal, onRefresh: { await model.refresh() }) {
                LeavePolicyInfoCard(model: model)
                LeavePolicyTypesSection(
                    model: model,
                    onFilter: { filter = LeaveTypeFilterRequest(status: model.statusFilter, pay: model.payFilter) },
                    onAdd: openAddForm,
                    onEdit: openEditForm
                )
            }
            .scrollDismissesKeyboard(.interactively)
            .overlay {
                if model.isSaving || !model.switchingIDs.isEmpty {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $filter) { (request: LeaveTypeFilterRequest) in
                LeaveTypeFilterSheet(status: request.status, pay: request.pay) { (status: LeaveTypeStatusFilter, pay: LeaveTypePayFilter) in
                    filter = nil
                    model.applyFilters(status: status, pay: pay)
                }
            }
            .sheet(item: $form) { (request: LeaveTypeFormRequest) in
                LeaveTypeFormSheet(request: request)
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func openAddForm() {
        form = LeaveTypeFormRequest(model: model.makeAddForm()) { (leaveType: CompanyLeaveType) in
            Task {
                await model.add(leaveType)
            }
        }
    }

    private func openEditForm(_ leaveType: CompanyLeaveType) {
        form = LeaveTypeFormRequest(model: model.makeEditForm(for: leaveType)) { (changed: CompanyLeaveType) in
            Task {
                await model.update(changed)
            }
        }
    }
}

/// "Policy Details": the policy's name, audience, year and days.
private struct LeavePolicyInfoCard: View {
    let model: LeavePolicyDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LeaveTypeFormSection(title: localizer(.policyDetails)) {
            ForEach(model.infoRows) { (row: LeavePolicyInfoRow) in
                LeavePolicyFact(title: localizer(row.title), value: localizer.composed(row.value), systemImage: Self.symbol(of: row.id))
            }
        }
    }

    nonisolated static func symbol(of rowID: String) -> String {
        switch rowID {
        case "name": return "doc.text"
        case "audience": return "person.2"
        case "year", "start": return "calendar"
        case "types": return "list.bullet"
        default: return "calendar.badge.clock"
        }
    }
}

/// "Leave types in this policy (n)": the search, the filter, "Add Type" and each type.
private struct LeavePolicyTypesSection: View {
    let model: LeavePolicyDetailsModel
    let onFilter: () -> Void
    let onAdd: () -> Void
    let onEdit: (CompanyLeaveType) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            Text(localizer.composed(model.leaveTypesTitle))
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            if model.canManage {
                MahamButton(localizer(.addType), systemImage: "plus", size: .key, action: onAdd)
            }
            MahamTextField(
                localizer(.search),
                text: Binding(get: { model.searchText }, set: { (text: String) in model.searchText = text }),
                prompt: localizer(.search),
                systemImage: "magnifyingglass"
            )
            .autocorrectionDisabled()
            MahamButton(
                localizer(.filter),
                systemImage: model.hasFilters ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle",
                kind: .secondary,
                action: onFilter
            )
            .accessibilityAddTraits(model.hasFilters ? .isSelected : [])
            types
        }
    }

    @ViewBuilder
    private var types: some View {
        if let failure = model.phase.failure {
            ErrorStateView(failure) {
                Task {
                    await model.load()
                }
            }
        } else if model.phase.isLoading && model.leaveTypes.isEmpty {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.listRow)
        } else if model.visibleTypes.isEmpty {
            EmptyStateView(title: localizer(.noLeaveTypesFound), systemImage: "list.bullet.rectangle")
        } else {
            ForEach(model.visibleTypes) { (leaveType: CompanyLeaveType) in
                let card = model.card(for: leaveType)
                LeaveTypeCardView(card: card) {
                    if model.canManage {
                        LeaveTypeManageBar(
                            card: card,
                            isSwitching: model.switchingIDs.contains(leaveType.id),
                            onToggle: {
                                Task {
                                    await model.toggleStatus(of: leaveType.id)
                                }
                            },
                            onEdit: { onEdit(leaveType) }
                        )
                    }
                }
            }
        }
    }
}

/// The status switch and "Edit" of a type, for those who may change policies.
private struct LeaveTypeManageBar: View {
    let card: LeaveTypeCard
    let isSwitching: Bool
    let onToggle: () -> Void
    let onEdit: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.betweenButtons) {
            Divider()
            Toggle(
                localizer(card.isActive ? .active : .inactive),
                isOn: Binding(get: { card.isActive }, set: { (_: Bool) in onToggle() })
            )
            .font(MahamFont.bodyStrong)
            .toggleStyle(MahamSwitchToggleStyle())
            .disabled(isSwitching)
            .accessibilityLabel(localizer(.status))
            .accessibilityValue(localizer(card.isActive ? .active : .inactive))
            MahamButton(localizer(.edit), systemImage: "pencil", kind: .secondary, size: .compact, action: onEdit)
        }
    }
}

/// "Filter" for a policy's leave types: the status and the pay, applied with "Apply".
private struct LeaveTypeFilterSheet: View {
    let onApply: (LeaveTypeStatusFilter, LeaveTypePayFilter) -> Void

    @State private var status: LeaveTypeStatusFilter
    @State private var pay: LeaveTypePayFilter
    private let canClear: Bool

    @Environment(Localizer.self) private var localizer

    init(status: LeaveTypeStatusFilter, pay: LeaveTypePayFilter, onApply: @escaping (LeaveTypeStatusFilter, LeaveTypePayFilter) -> Void) {
        self.onApply = onApply
        canClear = status != .all || pay != .all
        _status = State(initialValue: status)
        _pay = State(initialValue: pay)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.leaveTypes))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                LabeledField(localizer(.status)) {
                    MahamSegmentedPicker(localizer(.status), selection: $status, options: LeaveTypeStatusFilter.allCases) { (option: LeaveTypeStatusFilter) in
                        localizer(option.title)
                    }
                }
                LabeledField(localizer(.paidUnpaid)) {
                    MahamSegmentedPicker(localizer(.paidUnpaid), selection: $pay, options: LeaveTypePayFilter.allCases) { (option: LeaveTypePayFilter) in
                        localizer(option.title)
                    }
                }
                FilterSheetActions(
                    canClear: canClear,
                    onApply: { onApply(status, pay) },
                    onClear: { onApply(.all, .all) }
                )
            }
        }
    }
}
