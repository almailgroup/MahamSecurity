import MahamCore
import MahamFeatures
import SwiftUI

/// "Attendance Grace Settings": the late check-in and early check-out allowance of the
/// company, its sites, its groups and single people, for employees and for site
/// supervisors apart, and a preview of the rule a person gets. Without the update key every
/// button that changes something is shown disabled.
struct AttendanceGraceSettingsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceGraceSettingsModel?

    var body: some View {
        Group {
            if let model {
                AttendanceGraceContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.attendanceGraceSettings))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAttendanceGraceSettingsModel()
            }
        }
    }
}

/// A form the screen shows as a sheet. The form's model is made when the sheet is asked
/// for, so that it lives as long as the sheet.
struct GraceSheetRequest: Identifiable {
    enum Kind {
        case minutes(GraceMinutesFormModel)
        case group(GraceGroupFormModel)
        case members(GraceGroupMembersModel)
    }

    let id = UUID()
    let kind: Kind
}

private struct AttendanceGraceContent: View {
    let model: AttendanceGraceSettingsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var sheet: GraceSheetRequest?
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        if model.canView {
            sections
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.isWorking {
                        BlockingLoaderView()
                    }
                }
                .sheet(item: $sheet) { (request: GraceSheetRequest) in
                    GraceSheetView(request: request)
                }
                .task {
                    await model.start()
                }
                .task(id: model.visibleContentID) {
                    await model.loadVisibleSection()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var sections: some View {
        VStack(spacing: 0) {
            MahamChipBar(
                tabs: AttendanceGraceSettingsModel.sections,
                selection: model.section,
                title: { (section: GraceSection) in localizer(section.title(for: model.workforce)) },
                onSelect: { (section: GraceSection) in model.select(section) }
            )
            MahamRowDivider()
            visibleSection
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .safeAreaInset(edge: .bottom) {
            if let action = model.mainAction {
                BottomActionButton(
                    title: localizer(action.title(for: model.workforce)),
                    systemImage: GraceSymbols.symbol(for: action),
                    isEnabled: model.canUpdate
                ) {
                    perform(action)
                }
            }
        }
    }

    @ViewBuilder
    private var visibleSection: some View {
        switch model.section {
        case .company:
            GraceCompanySection(model: model)
        case .sites:
            GraceSitesSection(model: model, onAction: handleSite)
        case .groups:
            GraceGroupsSection(model: model, onAction: handleGroup, onCreate: { perform(.createGroup) })
        case .people:
            GracePeopleSection(model: model, onAction: handlePerson)
        case .preview:
            GracePreviewSection(model: model)
        }
    }

    // MARK: Actions

    private func perform(_ action: GraceMainAction) {
        guard model.canUpdate else { return }
        if action == .createGroup {
            sheet = GraceSheetRequest(kind: .group(model.groupForm(for: nil)))
        } else if let request = model.request(for: action) {
            sheet = GraceSheetRequest(kind: .minutes(model.minutesForm(for: request)))
        }
    }

    private func handleSite(_ action: GraceCardAction, _ site: SiteGraceRow) {
        guard model.canUpdate else { return }
        if action == .remove {
            let configID: String = site.grace?.id ?? ""
            ask(model.removalQuestion(name: site.name)) {
                await model.removeGrace(configID: configID)
            }
        } else {
            sheet = GraceSheetRequest(kind: .minutes(model.minutesForm(for: model.request(for: site))))
        }
    }

    private func handlePerson(_ action: GraceCardAction, _ person: PersonGraceRow) {
        guard model.canUpdate else { return }
        if action == .remove {
            let configID: String = person.grace?.id ?? ""
            ask(model.removalQuestion(name: person.name)) {
                await model.removeGrace(configID: configID)
            }
        } else {
            sheet = GraceSheetRequest(kind: .minutes(model.minutesForm(for: model.request(for: person))))
        }
    }

    private func handleGroup(_ action: GraceCardAction, _ group: GraceGroup) {
        guard model.canUpdate else { return }
        switch action {
        case .members:
            sheet = GraceSheetRequest(kind: .members(model.membersForm(for: group)))
        case .editGroup:
            sheet = GraceSheetRequest(kind: .group(model.groupForm(for: group)))
        case .resetGroupGrace:
            let configID: String = group.graceConfig?.id ?? ""
            ask(model.removalQuestion(name: group.name)) {
                await model.removeGrace(configID: configID)
            }
        case .deleteGroup:
            ask(model.deletionQuestion(for: group)) {
                await model.deleteGroup(group)
            }
        case .setGroupGrace, .editGroupGrace, .override, .edit, .remove:
            sheet = GraceSheetRequest(kind: .minutes(model.minutesForm(for: model.request(for: group))))
        }
    }

    private func ask(_ question: GraceQuestion, then work: @escaping @MainActor () async -> Void) {
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: true
        ) {
            Task { @MainActor in
                await work()
            }
        }
    }
}

/// The symbols beside the words of the screen's buttons.
enum GraceSymbols {
    static func symbol(for action: GraceMainAction) -> String {
        switch action {
        case .setDefault, .editDefault: return "pencil"
        case .addSiteOverride, .createGroup, .addPersonOverride: return "plus"
        }
    }

    static func symbol(for action: GraceCardAction) -> String {
        switch action {
        case .override: return "plus"
        case .edit, .editGroup: return "pencil"
        case .remove, .deleteGroup: return "trash"
        case .members: return "person.3"
        case .setGroupGrace, .editGroupGrace: return "clock"
        case .resetGroupGrace: return "arrow.counterclockwise"
        }
    }
}
