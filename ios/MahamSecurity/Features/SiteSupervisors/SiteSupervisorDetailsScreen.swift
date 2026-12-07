import MahamCore
import MahamFeatures
import SwiftUI

/// "Site Supervisor Details": a supervisor's whole record, read only, laid out as an
/// employee's, with the sites they look after.
struct SiteSupervisorDetailsScreen: View {
    let supervisorID: String

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteSupervisorDetailsModel?

    var body: some View {
        Group {
            if let model {
                SiteSupervisorDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.siteSupervisorDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSiteSupervisorDetailsModel(supervisorID: supervisorID)
            }
        }
    }
}

private struct SiteSupervisorDetailsContent: View {
    let model: SiteSupervisorDetailsModel

    @Environment(NavigationState.self) private var navigation
    @State private var viewer: AttachmentRequest?

    var body: some View {
        if model.canView {
            phaseContent
                .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var phaseContent: some View {
        if model.showsContent {
            details
        } else {
            LoadPhaseView(model.phase, retry: retry) {
                details
            }
        }
    }

    /// The Flutter screen's order: the header and figures, the personal and work details,
    /// the sites and the files, then the papers, the body, the addresses and the notes.
    private var details: some View {
        MahamScreen(onRefresh: { await model.reload() }) {
            if let header = model.header {
                EmployeeHeaderCard(header: header) {
                    model.copySupervisorNumber(with: SystemClipboard())
                }
            }
            EmployeeStatsGrid(stats: model.stats)
            ForEach(model.sections) { (section: EmployeeDetailSection) in
                EmployeeSectionCard(section: section)
                if section.kind == .professional {
                    SiteSupervisorSitesCard(sites: model.assignedSites)
                    EmployeeDocumentsCard(
                        tiles: model.documentTiles,
                        attachments: model.attachments
                    ) { (attachment: TaskAttachment) in
                        viewer = AttachmentRequest(attachment: attachment)
                    }
                }
            }
        }
    }

    private func retry() {
        Task {
            await model.reload()
        }
    }
}

/// "Assigned Sites": each site the supervisor looks after, with its status.
private struct SiteSupervisorSitesCard: View {
    let sites: [SiteSupervisorSiteRow]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.assignedSites), systemImage: "building.2")
                if sites.isEmpty {
                    Text(localizer(.noDataFound))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                } else {
                    ForEach(sites) { (site: SiteSupervisorSiteRow) in
                        HStack(spacing: MahamSpacing.medium) {
                            SiteBadge(size: 36)
                            Text(site.name)
                                .font(MahamFont.body)
                                .foregroundStyle(MahamColor.textPrimary)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            StatusChip(localizer(site.statusTitle), tone: site.isActive ? .success : .danger)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
            }
        }
    }
}
