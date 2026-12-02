import MahamCore
import MahamFeatures
import SwiftUI

/// One incident report in full: the statuses, who wrote it and where, the assignee, what
/// happened with its files, and the answers of both sides.
struct IncidentReportDetailsScreen: View {
    let reportID: String
    /// The list's row, shown while the report is fetched again.
    var initial: IncidentReport?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: IncidentReportDetailsModel?

    var body: some View {
        Group {
            if let model {
                IncidentReportDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.incidentReportDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeIncidentReportDetailsModel(reportID: reportID, initial: initial)
            }
        }
    }
}

private struct IncidentReportDetailsContent: View {
    let model: IncidentReportDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var viewer: AttachmentRequest?

    var body: some View {
        if model.canView {
            content
                .task {
                    await model.loadIfNeeded()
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

    @ViewBuilder
    private var content: some View {
        if model.report != nil {
            details
        } else {
            switch model.phase {
            case .failed(let summary):
                ErrorStateView(summary) {
                    Task {
                        await model.load()
                    }
                }
                .frame(maxHeight: .infinity)
            case .idle, .loading, .loaded:
                LoadingStateView()
            }
        }
    }

    private var details: some View {
        MahamScreen(onRefresh: { await model.load() }) {
            IncidentReportSummaryCard(model: model, onOpenFile: open)
            if !model.companyResponses.isEmpty {
                IncidentResponsesCard(
                    title: localizer(.incidentReportCompanyResponse),
                    items: model.companyResponses,
                    onOpenFile: open
                )
            }
            if !model.siteResponses.isEmpty {
                IncidentResponsesCard(title: localizer(.siteResponse), items: model.siteResponses, onOpenFile: open)
            }
        }
        .overlay(alignment: .top) {
            if model.phase.isLoading {
                ProgressView()
                    .padding(MahamSpacing.small)
                    .accessibilityLabel(localizer(.loading))
            }
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private func open(_ file: TaskAttachment) {
        viewer = AttachmentRequest(attachment: file)
    }
}

/// The report itself.
private struct IncidentReportSummaryCard: View {
    let model: IncidentReportDetailsModel
    let onOpenFile: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(model.report?.subject ?? "-")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                IncidentStatusTiles(tiles: model.statusTiles)
                IncidentReportPeople(model: model)
                DetailField(title: localizer(.assignedToLabel), value: localizer.composed(model.assignedTo))
                DetailField(title: localizer(.incidentType), value: model.typeName(languageCode: localizer.language.code))
                if let incidentDateText = model.incidentDateText {
                    DetailField(title: localizer(.incidentDateTime), value: incidentDateText)
                }
                TextBlock(title: localizer(.description), text: model.description)
                IncidentReportDates(model: model)
                if let address = model.address {
                    DetailField(title: localizer(.locationInformation), value: address)
                }
                if !model.attachments.isEmpty {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        Text(localizer(.attachments, String(model.attachments.count)))
                            .font(MahamFont.label)
                            .foregroundStyle(MahamColor.textSecondary)
                        AttachmentGrid(attachments: model.attachments, onOpen: onOpenFile)
                    }
                }
            }
        }
    }
}

/// Who wrote the report and where: for the company side the employee, the site and the
/// site supervisors; for a site supervisor the site.
private struct IncidentReportPeople: View {
    let model: IncidentReportDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.showsReporter {
            if let employeeName = model.employeeName {
                DetailField(title: localizer(.employee), value: employeeName)
            }
            if let siteName = model.siteName {
                DetailField(title: localizer(.sitesManagement), value: siteName)
            }
            if let supervisorNames = model.supervisorNames {
                DetailField(title: localizer(.siteSupervisor), value: supervisorNames)
            }
        }
        if model.showsSiteForSupervisor, let siteName = model.siteName {
            DetailField(title: localizer(.site), value: siteName)
        }
    }
}

private struct IncidentReportDates: View {
    let model: IncidentReportDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.createdDate), value: model.createdText, systemImage: "clock")
            if let updatedText = model.updatedText {
                InfoRow(localizer(.updatedDate), value: updatedText, systemImage: "arrow.triangle.2.circlepath")
            }
        }
    }
}

/// A title with its value under it.
struct DetailField: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// The answers of one side, newest first.
private struct IncidentResponsesCard: View {
    let title: String
    let items: [IncidentResponseItem]
    let onOpenFile: (TaskAttachment) -> Void

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                ForEach(items) { (item: IncidentResponseItem) in
                    IncidentResponseView(item: item, onOpenFile: onOpenFile)
                }
            }
        }
    }
}

/// One answer: its action, its text, when, and its files.
private struct IncidentResponseView: View {
    let item: IncidentResponseItem
    let onOpenFile: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.actionStatus))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            TaskBadge(text: localizer(item.status.statusText), tint: item.status.tint)
            Text(localizer(.responseLabel))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(item.response)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            Text(item.dateText)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            if !item.files.isEmpty {
                Text(localizer(.attachments, String(item.files.count)))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                AttachmentGrid(attachments: item.files, onOpen: onOpenFile)
            }
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }
}
