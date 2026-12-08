import MahamCore
import MahamFeatures
import SwiftUI

/// "Visitor" from the menus and Home: a guard's own visitor log, with registering and
/// scanning, or the log the owner, company staff and site supervisors read. Opened for one
/// site, the list keeps to that site.
struct VisitorLogScreen: View {
    var initialSite: SiteOption?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: VisitorListModel?

    var body: some View {
        Group {
            if let model {
                VisitorLogContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.visitorScreenTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeVisitorListModel(initialSite: initialSite)
            }
        }
    }
}

/// What the visitor filter sheet is opened with.
struct VisitorFilterRequest: Identifiable {
    let id = UUID()
    let draft: VisitorFilterDraft
}

private struct VisitorLogContent: View {
    let model: VisitorListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: VisitorFilterRequest?
    @State private var confirmation: ConfirmationRequest?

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
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        VisitorLogToolbar(model: model, onFilter: openFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(
                            title: localizer(.addVisitorEntry),
                            systemImage: "plus",
                            size: .key,
                            isLoading: model.isCheckingSchedule
                        ) {
                            Task {
                                await model.add()
                            }
                        }
                    }
                }
                .overlay {
                    if model.busyVisitorID != nil || model.checkingOutVisitorID != nil || model.isCheckingSchedule {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: VisitorFilterRequest) in
                    VisitorFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: exportedFile) { (file: ExportedFile) in
                    ShareSheet(items: [file.url])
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
            emptyTitle: localizer(.noVisitorFound),
            emptyMessage: model.emptyMessage.map { (key: LKey) in localizer(key) },
            emptySystemImage: "person.text.rectangle",
            filtering: listFiltering
        ) { (visitor: Visitor) in
            VisitorCardView(
                card: model.card(for: visitor),
                onOpen: { model.open(visitor) },
                onCheckOut: {
                    Task {
                        await model.checkOut(visitor)
                    }
                },
                onEdit: { model.edit(visitor) },
                onDelete: { askToDelete(visitor) }
            )
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func openFilter() {
        filter = VisitorFilterRequest(draft: model.makeFilterDraft())
    }

    private func askToDelete(_ visitor: Visitor) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(visitor)
            }
        }
    }

    private func apply(_ draft: VisitorFilterDraft) {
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

/// The scanner, the filter and the export of the visitor log.
private struct VisitorLogToolbar: View {
    let model: VisitorListModel
    let onFilter: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canScan {
            MahamToolbarButton(localizer(.scanVisitorQr), systemImage: "qrcode.viewfinder") {
                model.scan()
            }
        }
        if model.canExport {
            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                Task {
                    await model.export(format)
                }
            }
        }
        ListFilterButton(isApplied: model.isFilterApplied, action: onFilter)
    }
}

/// One visitor on the list: who, how to reach them, when, why, and the actions the viewer
/// may take. A visitor still inside has "Check-out", which records the time now.
private struct VisitorCardView: View {
    let card: VisitorCard
    let onOpen: () -> Void
    let onCheckOut: () -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Button(action: onOpen) {
                    VisitorCardSummary(card: card)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityHint(localizer(.visitorEntryTitle))
                if card.showsCheckOut {
                    MahamButton(
                        localizer(.attendanceCheckOut),
                        systemImage: "rectangle.portrait.and.arrow.right",
                        kind: .secondary,
                        action: onCheckOut
                    )
                }
                if card.hasActions {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .muted, perform: onEdit))
        }
        if card.showsDelete {
            items.append(TaskActionItem(id: "delete", title: localizer(.delete), tint: .danger, perform: onDelete))
        }
        return items
    }
}

private struct VisitorCardSummary: View {
    let card: VisitorCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(spacing: MahamSpacing.medium) {
                MahamSymbolTile("person", fill: MahamColor.brand.opacity(0.1), size: 36)
                Text(card.name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(2)
                    .frame(maxWidth: .infinity, alignment: .leading)
                VisitorStatusChip(title: localizer(card.statusTitle), isCheckedIn: card.isCheckedIn)
            }
            VisitorCardLines(card: card)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct VisitorCardLines: View {
    let card: VisitorCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            if let contact = card.contact {
                InfoRow(
                    localizer(contact.label),
                    value: contact.isMobile ? DirectionalText.leftToRight(contact.value) : contact.value,
                    systemImage: contact.isMobile ? "iphone" : "envelope"
                )
            }
            InfoRow(localizer(.checkin), value: card.checkIn, systemImage: "arrow.forward")
            if let checkOut = card.checkOut {
                InfoRow(localizer(.checkout), value: checkOut, systemImage: "arrow.backward")
            }
            if let vehicleNo = card.vehicleNo {
                InfoRow(localizer(.vehicleNo), value: vehicleNo, systemImage: "car")
            }
            InfoRow(localizer(.purpose), value: purposeText, systemImage: "tag")
            if let reason = card.reason {
                InfoRow(localizer(.reason), value: reason, systemImage: "info.circle")
            }
        }
    }

    private var purposeText: String {
        card.purpose.map { (key: LKey) in localizer(key) } ?? ""
    }
}

/// "CHECK-IN" in green while the visitor is inside, "CHECK-OUT" in grey after.
struct VisitorStatusChip: View {
    let title: String
    let isCheckedIn: Bool

    var body: some View {
        StatusChip(title.uppercased(), tone: isCheckedIn ? .success : .neutral)
    }
}

/// The visitor filters: a site and an employee for the readers, and a range of days.
private struct VisitorFilterSheet: View {
    let onApply: (VisitorFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: VisitorFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: VisitorFilterDraft, onApply: @escaping (VisitorFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.visitorList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                if draft.showsSiteFilter {
                    sitePicker
                }
                if draft.showsEmployeeFilter {
                    employeePicker
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.selectSite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.site?.id,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectSite(draft.sites.first { (site: SiteOption) in site.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.site?.label, placeholder: localizer(.selectSite))
            }
            .buttonStyle(.plain)
        }
    }

    private var employeePicker: some View {
        LabeledField(localizer(.selectEmployee)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectEmployee),
                    options: draft.employeeChoices.map { (employee: EmployeeOption) in
                        OptionChoice(id: employee.id, label: employee.label)
                    },
                    selectedID: draft.employee?.id,
                    emptyTitle: localizer(.noEmployeeAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectEmployee(draft.employees.first { (employee: EmployeeOption) in employee.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.employee?.label, placeholder: localizer(.selectEmployee))
            }
            .buttonStyle(.plain)
        }
    }
}
