import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// The attendance of employees and site supervisors, for the owner, company staff and
/// site supervisors: a paged list of days with filters and an export. A row opens the
/// day in full. Opened from a site's details, it is fixed to that site.
struct EmployeeAttendanceScreen: View {
    let initialSite: SiteOption?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeAttendanceModel?

    init(initialSite: SiteOption? = nil) {
        self.initialSite = initialSite
    }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeEmployeeAttendanceModel(initialSite: initialSite)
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

    var body: some View {
        guarded
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    if model.canView {
                        AttendanceExportMenu(isExporting: model.isExporting, onExport: export)
                        AttendanceFilterButton(isApplied: model.isFilterApplied, action: openFilter)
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
                list
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var workforcePicker: some View {
        Picker(localizer(.attendance), selection: workforce) {
            Text(localizer(.employees)).tag(Workforce.employees)
            Text(localizer(.siteSupervisors)).tag(Workforce.siteSupervisors)
        }
        .pickerStyle(.segmented)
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
            emptySystemImage: "calendar.badge.exclamationmark"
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

/// The download button with its two formats. While a file is being fetched it shows a
/// spinner and takes no taps.
private struct AttendanceExportMenu: View {
    let isExporting: Bool
    let onExport: (AttendanceExportFormat) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if isExporting {
            ProgressView()
                .accessibilityLabel(localizer(.loading))
        } else {
            Menu {
                ForEach(AttendanceExportFormat.allCases, id: \.self) { (format: AttendanceExportFormat) in
                    Button {
                        onExport(format)
                    } label: {
                        Label(format.title, systemImage: format == .excel ? "tablecells" : "doc.richtext")
                    }
                }
            } label: {
                Image(systemName: "arrow.down.to.line")
            }
            .accessibilityLabel(localizer(.download))
        }
    }
}

/// The filter button, marked with a dot while a filter is applied.
private struct AttendanceFilterButton: View {
    let isApplied: Bool
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            Image(systemName: "line.3.horizontal.decrease")
                .overlay(alignment: .topTrailing) {
                    if isApplied {
                        Circle()
                            .fill(MahamColor.error)
                            .frame(width: 8, height: 8)
                            .offset(x: 4, y: -4)
                    }
                }
        }
        .accessibilityLabel(localizer(.filter))
        .accessibilityAddTraits(isApplied ? .isSelected : [])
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
