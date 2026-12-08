import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// The attendance of employees and site supervisors, for the owner, company staff and
/// site supervisors: a paged list of days with filters and an export. A row opens the
/// day in full. Opened from a site's details, it is fixed to that site.
struct EmployeeAttendanceScreen: View {
    let initialSite: SiteOption?
    /// Opened from a figure of the Home "Today" card: today, on that status.
    let todayStatus: AttendanceListFilter?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeAttendanceModel?

    init(initialSite: SiteOption? = nil, todayStatus: AttendanceListFilter? = nil) {
        self.initialSite = initialSite
        self.todayStatus = todayStatus
    }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeEmployeeAttendanceModel(initialSite: initialSite, todayStatus: todayStatus)
                }
            }
    }

    /// "Attendance", or "Employee Attendance" for a site supervisor.
    private var title: String {
        let parts: [LKey] = model?.titleParts ?? [LKey.attendance]
        return parts.map { (key: LKey) in localizer(key) }.joined(separator: " ")
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            EmployeeAttendanceContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct EmployeeAttendanceContent: View {
    let model: EmployeeAttendanceModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var filterDraft: AttendanceFilterRequest?
    @State private var map: AttendanceMapRequest?
    @State private var reminders: SelfieReminderRequest?

    /// An empty list says when the filter empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, clear: {
            Task {
                await model.clearFilters()
            }
        })
    }

    var body: some View {
        guarded
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    if model.canView {
                        TaskExportMenu(isExporting: model.isExporting, onExport: export)
                        ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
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
            .sheet(item: $filterDraft) { (request: AttendanceFilterRequest) in
                AttendanceFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: $map) { (request: AttendanceMapRequest) in
                AttendanceMapSheet(request: request)
            }
            .sheet(item: $reminders) { (request: SelfieReminderRequest) in
                SelfieReminderSheet(rows: request.rows)
            }
            .sheet(item: exportedFile) { (file: ExportedFile) in
                ShareSheet(items: [file.url])
            }
    }

    @ViewBuilder
    private var guarded: some View {
        if model.canView {
            VStack(spacing: 0) {
                if model.showsWorkforceTabs {
                    workforcePicker
                }
                if let status = model.statusFilterTitle {
                    AppliedFilterBar(title: localizer(status), clear: clear)
                }
                list
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var workforcePicker: some View {
        MahamSegmentedPicker(
            localizer(.attendance),
            selection: workforce,
            options: [Workforce.employees, Workforce.siteSupervisors]
        ) { (option: Workforce) in
            localizer(option == Workforce.employees ? LKey.employees : LKey.siteSupervisors)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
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

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noAttendanceListFound),
            emptySystemImage: "calendar.badge.exclamationmark",
            filtering: listFiltering
        ) { (entry: EmployeeAttendanceModel.Entry) in
            row(entry)
        }
    }

    private func row(_ entry: EmployeeAttendanceModel.Entry) -> some View {
        let card: AttendanceDayCard = model.card(for: entry)
        return AttendanceDayCardView(
            card: card,
            imageURL: app.configuration.mediaURL(forPath: card.profileImagePath),
            showsListExtras: true,
            onOpen: { model.open(entry) },
            onMap: { map = model.map(for: entry) },
            onReminders: {
                reminders = SelfieReminderRequest(rows: SelfieReminderRow.rows(for: entry.day, clock: model.clock))
            }
        )
    }

    private func openFilter() {
        filterDraft = AttendanceFilterRequest(draft: model.makeFilterDraft())
    }

    private func apply(_ draft: AttendanceFilterDraft) {
        filterDraft = nil
        Task {
            await model.apply(draft)
        }
    }

    private func clear() {
        filterDraft = nil
        Task {
            await model.clearFilters()
        }
    }

    private func export(_ format: AttendanceExportFormat) {
        Task {
            await model.export(format)
        }
    }
}

/// The system's share sheet, for a file the user has just exported.
struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
