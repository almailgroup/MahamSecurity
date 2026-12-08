import MahamCore
import MahamFeatures
import SwiftUI

/// "Leave Policy" under the profile menu: the company's leave policies, searched by name
/// and filtered by leave year. A card opens the policy; "Add Leave Policy" opens the form
/// for those who may change policies.
struct LeavePolicyListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: LeavePolicyListModel?

    var body: some View {
        Group {
            if let model {
                LeavePolicyListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.leavePolicy))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeLeavePolicyListModel()
            }
        }
    }
}

/// The leave year sheet, opened with the applied year.
private struct LeaveYearFilterRequest: Identifiable {
    let id = UUID()
    let yearType: LeaveYearType?
}

private struct LeavePolicyListContent: View {
    let model: LeavePolicyListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: LeaveYearFilterRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canManage else { return nil }
        return EmptyStateAction(title: localizer(.addLeavePolicy), systemImage: "plus", perform: { model.add() })
    }

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.yearFilter != nil, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.yearFilter != nil {
            Task {
                await model.filter(by: nil)
            }
        }
    }

    var body: some View {
        if model.canView {
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.yearFilter != nil) {
                            filter = LeaveYearFilterRequest(yearType: model.yearFilter)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canManage {
                        BottomActionButton(title: localizer(.addLeavePolicy), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .sheet(item: $filter) { (request: LeaveYearFilterRequest) in
                    LeaveYearFilterSheet(applied: request.yearType) { (chosen: LeaveYearType?) in
                        filter = nil
                        Task {
                            await model.filter(by: chosen)
                        }
                    }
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

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noLeavePolicyFound),
            emptyMessage: model.emptyMessage.map { (key: LKey) in localizer(key) },
            emptySystemImage: "doc.text",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (policy: CompanyLeavePolicy) in
            Button {
                model.open(policy)
            } label: {
                LeavePolicyCardView(card: model.card(for: policy))
            }
            .buttonStyle(.plain)
            .accessibilityHint(localizer(.leavePolicyDetails))
        }
    }
}

/// One policy: its number and name with the year, who it is for, its days and, for a
/// financial year, the year's first day.
private struct LeavePolicyCardView: View {
    let card: LeavePolicyCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    Text(card.number)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.brandText)
                        .frame(minWidth: MahamSize.avatar, minHeight: MahamSize.avatar)
                        .background(MahamColor.brand.opacity(0.12), in: RoundedRectangle(cornerRadius: MahamRadius.medium))
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(card.name)
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        if let yearTitle = card.yearTitle {
                            StatusChip(localizer(yearTitle), tone: .info, systemImage: "calendar")
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.forward")
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                        .flipsForRightToLeftLayoutDirection(true)
                        .accessibilityHidden(true)
                }
                Divider()
                LeavePolicyFact(title: localizer(.appliesTo), value: localizer(card.audienceTitle), systemImage: "person.2")
                LeavePolicyFact(title: localizer(.totalLeave), value: card.totalDays, systemImage: "calendar.badge.clock")
                if let startDate = card.startDate {
                    LeavePolicyFact(title: localizer(.startDate), value: startDate, systemImage: "calendar")
                }
            }
        }
    }
}

/// A fact of a policy: what it is, then its value, both read together by VoiceOver.
struct LeavePolicyFact: View {
    let title: String
    let value: String
    let systemImage: String

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                label
                Spacer(minLength: MahamSpacing.small)
                valueText
            }
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                label
                valueText
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var label: some View {
        Label {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: systemImage)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }

    private var valueText: some View {
        Text(value)
            .font(MahamFont.bodyStrong)
            .foregroundStyle(MahamColor.textPrimary)
            .multilineTextAlignment(.trailing)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// "Filter" for the policy list: one choice of leave year, applied with "Apply".
private struct LeaveYearFilterSheet: View {
    let onApply: (LeaveYearType?) -> Void

    @State private var yearType: LeaveYearType?
    private let canClear: Bool

    @Environment(Localizer.self) private var localizer

    init(applied: LeaveYearType?, onApply: @escaping (LeaveYearType?) -> Void) {
        self.onApply = onApply
        canClear = applied != nil
        _yearType = State(initialValue: applied)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.leavePolicy))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                LabeledField(localizer(.leaveYearType)) {
                    MahamMenuPicker(localizer(.leaveYearType), selection: $yearType, options: LeavePolicyListModel.yearFilters) { (option: LeaveYearType?) in
                        option.map { (year: LeaveYearType) in localizer(year.title) } ?? localizer(.all)
                    }
                }
                FilterSheetActions(
                    canClear: canClear,
                    onApply: { onApply(yearType) },
                    onClear: { onApply(nil) }
                )
            }
        }
    }
}
