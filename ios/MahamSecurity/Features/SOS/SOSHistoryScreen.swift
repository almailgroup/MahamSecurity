import MahamCore
import MahamFeatures
import SwiftUI

/// "SOS history": the alerts the user may see, grouped by day, with the date filter and the
/// export. A row opens the alert.
struct SOSHistoryScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SOSHistoryModel?

    var body: some View {
        Group {
            if let model {
                SOSHistoryContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.sosAlertHistoryTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSOSHistoryModel()
            }
        }
    }
}

private struct SOSHistoryContent: View {
    let model: SOSHistoryModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var filter: DateRangeFilterRequest?

    /// An empty list says when the filter empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, clear: {
            Task {
                await model.clearFilters()
            }
        })
    }

    var body: some View {
        if model.canView {
            list
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = DateRangeFilterRequest(draft: model.makeFilterDraft())
                        }
                        if model.canExport {
                            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                                Task {
                                    await model.export(format)
                                }
                            }
                        }
                    }
                }
                .sheet(item: $filter) { (request: DateRangeFilterRequest) in
                    DateRangeFilterSheet(
                        draft: request.draft,
                        subtitle: localizer(.sosAlertHistoryTitle),
                        onApply: apply,
                        onClear: clear
                    )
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
        let entries: [String: SOSHistoryEntry] = model.entries(languageCode: localizer.language.code)
        return PaginatedListView(
            model.list,
            emptyTitle: localizer(.sosAlertHistoryEmptyTitle),
            emptyMessage: localizer(.sosAlertHistoryEmptyDescription),
            emptySystemImage: "bell.slash",
            filtering: listFiltering
        ) { (alert: SOSAlert) in
            if let entry = entries[alert.id] {
                SOSHistoryEntryView(entry: entry) {
                    model.open(entry.row)
                }
            }
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func apply(_ draft: DateRangeDraft) {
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

/// One alert, under the heading of its day when it is the first of that day.
private struct SOSHistoryEntryView: View {
    let entry: SOSHistoryEntry
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if let heading = entry.heading {
                Text(localizer(heading))
                    .font(MahamFont.label.weight(.bold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityAddTraits(.isHeader)
                    .padding(.top, MahamSpacing.small)
            }
            Button(action: onOpen) {
                MahamCard {
                    SOSHistoryRowView(row: entry.row)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint(localizer(.sosAlertDetailsTitle))
        }
    }
}

private struct SOSHistoryRowView: View {
    let row: SOSHistoryRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if let sender = row.sender {
                SOSPersonText(person: sender)
            }
            Text(messageText)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let location = row.location {
                Label {
                    Text(location)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                } icon: {
                    Image(systemName: "mappin.and.ellipse")
                        .foregroundStyle(MahamColor.brand)
                }
            }
            HStack(spacing: MahamSpacing.xSmall) {
                Image(systemName: "clock")
                    .foregroundStyle(MahamColor.brand)
                    .accessibilityHidden(true)
                Text(row.time ?? "")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                Spacer(minLength: 0)
                Image(systemName: "chevron.forward")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
            .padding(.top, MahamSpacing.xSmall)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// The alert's text in quotes, or "Emergency" when it has none.
    private var messageText: String {
        guard let message = row.message else { return localizer(.emergency) }
        return "\u{201C}" + message + "\u{201D}"
    }
}

/// A sender's or an answerer's name with, in brackets, their account type and employee type.
struct SOSPersonText: View {
    let person: SOSPersonLine

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(person.name ?? localizer(.someone))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
            if let role = roleText {
                Text(role)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var roleText: String? {
        guard let key = person.accountType else { return nil }
        let type: String = localizer(key)
        guard let employeeType = person.employeeType else { return "(" + type + ")" }
        return "(" + type + " / " + employeeType + ")"
    }
}
