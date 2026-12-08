import MahamFeatures
import SwiftUI

/// Draws a `PagedList`: the first load, the error state with retry, the empty state, the
/// rows, pull to refresh, and more rows as the end comes into view. Rows are 12 points
/// apart; a row that opens something wraps its whole card in the button, as below.
///
/// ```swift
/// PaginatedListView(model.employees, emptyTitle: localizer(.noEmployeesFound)) { employee in
///     Button { navigation.push(.employeeDetails(id: employee.id)) } label: {
///         MahamCard { EmployeeRow(employee) }
///     }
///     .buttonStyle(.plain)
/// }
/// .navigationTitle(localizer(.employee))
/// ```
///
/// The view model owns the `PagedList` and calls `reload()` when a filter changes; this
/// view starts the first load by itself.
///
/// An empty list offers the next step. `filtering` tells whether a filter or the search
/// empties it, which then says so and offers "Clear". `emptyAction` is only for a list
/// without a bottom button: a list whose main action ("Add Complaint") is a
/// `BottomActionButton` passes none, so that the action is in one fixed place, not twice.
struct PaginatedListView<Item: Identifiable & Sendable, Row: View>: View where Item.ID: Sendable {
    private let list: PagedList<Item>
    private let emptyTitle: String
    private let emptyMessage: String?
    private let emptySystemImage: String
    private let emptyAction: EmptyStateAction?
    private let filtering: ListFiltering?
    private let row: (Item) -> Row

    @Environment(Localizer.self) private var localizer

    init(
        _ list: PagedList<Item>,
        emptyTitle: String,
        emptyMessage: String? = nil,
        emptySystemImage: String = "tray",
        emptyAction: EmptyStateAction? = nil,
        filtering: ListFiltering? = nil,
        @ViewBuilder row: @escaping (Item) -> Row
    ) {
        self.list = list
        self.emptyTitle = emptyTitle
        self.emptyMessage = emptyMessage
        self.emptySystemImage = emptySystemImage
        self.emptyAction = emptyAction
        self.filtering = filtering
        self.row = row
    }

    var body: some View {
        phaseContent
            .background { MahamBackground() }
            .task {
                await list.loadIfNeeded()
            }
    }

    @ViewBuilder
    private var phaseContent: some View {
        switch list.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary, retry: reload)
                .frame(maxHeight: .infinity)
        case .loaded:
            loadedContent
        }
    }

    private var loadedContent: some View {
        ScrollView {
            if list.isEmpty {
                // Inside the scroll view so that an empty list can still be pulled to
                // refresh.
                EmptyListStateView(
                    title: emptyTitle,
                    message: emptyMessage,
                    systemImage: emptySystemImage,
                    action: emptyAction,
                    filtering: filtering
                )
                .padding(.top, MahamSpacing.xxxLarge)
            } else {
                rows
            }
        }
        .refreshable {
            await runDetached { await list.refresh() }
        }
    }

    private var rows: some View {
        LazyVStack(spacing: MahamSpacing.medium) {
            ForEach(list.items) { (item: Item) in
                row(item)
                    .onAppear {
                        Task { await list.rowAppeared(item) }
                    }
            }
            footer
        }
        .padding(MahamSpacing.normal)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var footer: some View {
        if list.isLoadingMore {
            ProgressView()
                .padding(MahamSpacing.normal)
                .accessibilityLabel(localizer(.loading))
        } else if let failure = list.loadMoreFailure {
            VStack(spacing: MahamSpacing.small) {
                Text(localizer(failure))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
                MahamButton(localizer(.retry), systemImage: "arrow.clockwise", kind: .secondary, size: .compact) {
                    Task { await list.loadMore() }
                }
            }
            .padding(MahamSpacing.small)
        }
    }

    private func reload() {
        Task { await list.reload() }
    }
}
