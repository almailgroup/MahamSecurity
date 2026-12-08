import MahamCore
import MahamFeatures
import SwiftUI

/// The sheet of a report the list opened: the answer, the assignment, or the assignment
/// history.
struct IncidentReportSheetContent: View {
    let sheet: IncidentReportSheet
    let onSaved: () -> Void

    var body: some View {
        switch sheet {
        case .respond(let report):
            IncidentResponseSheet(report: report, onSaved: onSaved)
        case .assign(let report):
            IncidentAssignSheet(report: report, onSaved: onSaved)
        case .history(let report):
            IncidentHistorySheet(report: report)
        }
    }
}

// MARK: Answer

/// The side's answer: the action, the response and up to five files.
private struct IncidentResponseSheet: View {
    let report: IncidentReport
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: IncidentResponseModel?

    var body: some View {
        Group {
            if let model {
                IncidentResponseForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(.incidentReportResponseDetails)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeIncidentResponseModel(report: report)
            }
        }
    }
}

private struct IncidentResponseForm: View {
    let model: IncidentResponseModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamSheet(localizer(.incidentReportResponseDetails), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                actionField
                MahamTextArea(
                    localizer(.responseLabel) + " *",
                    text: response,
                    prompt: localizer(.pleaseEnterDescription),
                    error: localizer.text(model.responseError),
                    maxLength: IncidentResponseModel.responseLimit
                )
                .formField(IncidentResponseField.response)
                DocumentFilesField(
                    title: localizer(.documents),
                    storedFiles: StoredFileItem.items(model.storedDocuments, configuration: app.configuration),
                    pickedFiles: model.newFiles,
                    onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                    onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                    onAdd: askForFiles
                )
                if let failure = localizer.text(model.failure) {
                    FieldErrorText(text: failure)
                }
                MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    Task {
                        await model.submit()
                    }
                }
                .disabled(model.isSaving)
                .padding(.top, MahamSpacing.small)
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSaving)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .onChange(of: model.isFinished) { _, isFinished in
            guard isFinished else { return }
            onSaved()
            dismiss()
        }
    }

    private var actionField: some View {
        LabeledField(IncidentStatusText.actionTitle(fromActionStatus: localizer(.actionStatus)) + " *") {
            Menu {
                ForEach(model.actions, id: \.self) { (action: IncidentAction) in
                    Button(localizer(action.title)) {
                        model.selectAction(action)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(model.action.title),
                    placeholder: localizer(model.action.title),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var response: Binding<String> {
        Binding(
            get: { model.response },
            set: { (text: String) in model.setResponse(text) }
        )
    }

    private func askForFiles() {
        guard model.mayAddFiles() else { return }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}

// MARK: Assignment

/// To members of a company role, or to the report's Site Management.
private struct IncidentAssignSheet: View {
    let report: IncidentReport
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: IncidentAssignModel?

    var body: some View {
        Group {
            if let model {
                IncidentAssignForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(.assignIncidentReport)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeIncidentAssignModel(report: report)
            }
        }
    }
}

private struct IncidentAssignForm: View {
    let model: IncidentAssignModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.assignIncidentReport), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(model.hint))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                targetField
                if model.target == .siteManagement {
                    IncidentSiteManagementField(model: model)
                        .formField(IncidentAssignModel.Field.site)
                } else {
                    IncidentRoleFields(model: model)
                }
                MahamTextArea(localizer(.assignmentNotes), text: notes, prompt: localizer(.assignmentNotes))
                if let failure = localizer.text(model.failure) {
                    FieldErrorText(text: failure)
                }
                actions
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSubmitting)
        .task {
            await model.start()
        }
        .onChange(of: model.isFinished) { _, isFinished in
            guard isFinished else { return }
            onSaved()
            dismiss()
        }
    }

    private var targetField: some View {
        LabeledField(localizer(.assignmentType) + " *") {
            Menu {
                ForEach(model.targets, id: \.self) { (target: IncidentAssignModel.Target) in
                    Button(localizer(target.title)) {
                        Task {
                            await model.selectTarget(target)
                        }
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(model.target.title),
                    placeholder: localizer(.assignmentType),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.assign), systemImage: "person.badge.plus", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .disabled(!model.isSubmitAvailable)
            MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                dismiss()
            }
            .disabled(model.isSubmitting)
        }
        .padding(.top, MahamSpacing.small)
    }

    private var notes: Binding<String> {
        Binding(
            get: { model.notes },
            set: { (text: String) in model.notes = text }
        )
    }
}

/// The report's Site Management: named when the report has a site, chosen otherwise.
private struct IncidentSiteManagementField: View {
    let model: IncidentAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        // Without sites to choose from the field already says so in red.
        LabeledField(localizer(.selectSiteManagement) + " *", error: model.sites.isEmpty ? nil : localizer.text(model.error(for: .site))) {
            if model.hasKnownSite {
                FieldValueLabel(text: model.knownSiteName, placeholder: "-", isEnabled: false)
            } else if model.isLoadingSites {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else if model.sites.isEmpty {
                FieldErrorText(text: localizer(.pleaseSelectSiteManagement))
            } else {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.selectSiteManagement),
                        options: model.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.name ?? site.id) },
                        selectedID: model.selectedSiteID,
                        emptyTitle: localizer(.noDataFound)
                    ) { (id: String?) in
                        guard let id else { return }
                        model.selectSite(id: id)
                    }
                } label: {
                    FieldValueLabel(text: selectedName, placeholder: localizer(.selectSiteManagement))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var selectedName: String? {
        model.sites.first { (site: SiteOption) in site.id == model.selectedSiteID }.map { (site: SiteOption) in site.name ?? site.id }
    }
}

/// "Assign To Role" and, once a role is chosen, "Assign To Users".
private struct IncidentRoleFields: View {
    let model: IncidentAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignToRole) + " *", error: localizer.text(model.error(for: .role))) {
            if model.isLoadingRoles {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else {
                rolePicker
            }
        }
        .formField(IncidentAssignModel.Field.role)
        if model.selectedRole != nil {
            members
                .formField(IncidentAssignModel.Field.members)
        }
    }

    private var rolePicker: some View {
        Menu {
            ForEach(model.roles) { (role: AssignableRole) in
                Button(localizer(model.roleLabel(role))) {
                    Task {
                        await model.selectRole(id: role.id)
                    }
                }
            }
        } label: {
            FieldValueLabel(
                text: model.selectedRole.map { (role: AssignableRole) in localizer(model.roleLabel(role)) },
                placeholder: localizer(model.roles.isEmpty ? .noDataFound : .selectRole),
                systemImage: "chevron.up.chevron.down"
            )
        }
        .buttonStyle(.plain)
        .disabled(model.roles.isEmpty)
    }

    @ViewBuilder
    private var members: some View {
        if model.isLoadingMembers {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                .accessibilityLabel(localizer(.loading))
        } else if model.members.isEmpty {
            Text(localizer(.noEmployeeAvailable))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            LabeledField(localizer(.assignToUsers), error: localizer.text(model.error(for: .members))) {
                MemberChecklist(
                    members: model.members,
                    selectedIDs: model.selectedMemberIDs,
                    onToggle: { (id: String) in model.toggleMember(id: id) }
                )
            }
        }
    }
}

// MARK: History

/// "Incident Assignment History": each assignment with who did it, to whom, the step,
/// the notes and when.
private struct IncidentHistorySheet: View {
    let report: IncidentReport

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: IncidentHistoryModel?

    var body: some View {
        MahamSheet(localizer(.incidentAssignmentHistory)) {
            if let model {
                IncidentHistoryList(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeIncidentHistoryModel(report: report)
            }
        }
    }
}

private struct IncidentHistoryList: View {
    let model: IncidentHistoryModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Group {
            if model.isLoading {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, MahamSpacing.xLarge)
                    .accessibilityLabel(localizer(.loading))
            } else if model.isEmpty {
                Text(localizer(.noAssignmentHistoryFound))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, MahamSpacing.xLarge)
            } else {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    ForEach(model.items) { (item: IncidentAssignmentItem) in
                        IncidentAssignmentRow(item: item)
                    }
                }
            }
        }
        .task {
            await model.start()
        }
    }
}

private struct IncidentAssignmentRow: View {
    let item: IncidentAssignmentItem

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            if let roleName = item.roleName {
                Text(roleName)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.brand)
            }
            if let assignedBy = item.assignedBy {
                InfoRow(localizer(.assignedBy), value: assignedBy)
            }
            if let assignees = item.assignees {
                InfoRow(localizer(.assignedToLabel), value: assignees)
            }
            if let action = item.action {
                HStack(spacing: MahamSpacing.small) {
                    Text(IncidentStatusText.actionTitle(fromActionStatus: localizer(.actionStatus)) + ":")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                    TaskBadge(text: localizer(action), tint: .brand)
                }
            }
            if let notes = item.notes {
                InfoRow(localizer(.assignmentNotes), value: notes)
            }
            if let dateText = item.dateText {
                InfoRow(localizer(.assignedAt), value: dateText)
            }
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
    }
}
