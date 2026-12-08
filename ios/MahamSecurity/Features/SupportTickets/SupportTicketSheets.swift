import MahamCore
import MahamFeatures
import SwiftUI

/// The approval sheet of a ticket: the assignee type, the role and its members or the site
/// supervisor or site, and notes. It closes once the server has the assignment.
struct SupportTicketAssignSheet: View {
    let ticket: SupportTicket
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SupportTicketAssignModel?

    var body: some View {
        Group {
            if let model {
                SupportTicketAssignForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(.approveTicket)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeSupportTicketAssignModel(ticket: ticket)
            }
        }
    }
}

private struct SupportTicketAssignForm: View {
    let model: SupportTicketAssignModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(model.title), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.approveTicketAssignmentHelper))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                if model.showsAssignTypes {
                    typeField
                }
                assigneeFields
                    .formField(SupportTicketAssignField.assignee)
                MahamTextArea(
                    localizer(.assignmentNotes),
                    text: notes,
                    prompt: localizer(.enterAssignmentNotesOptional),
                    maxLength: SupportTicketAssignModel.notesLimit
                )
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

    private var typeField: some View {
        LabeledField(localizer(.assignmentType)) {
            Menu {
                ForEach(model.assignTypes, id: \.self) { (type: SupportTicketAssignType) in
                    Button(localizer(type.title)) {
                        Task {
                            await model.selectAssignType(type)
                        }
                    }
                }
            } label: {
                FieldValueLabel(text: localizer(model.assignType.title), placeholder: localizer(.assignmentType), systemImage: "chevron.up.chevron.down")
            }
            .buttonStyle(.plain)
        }
    }

    @ViewBuilder
    private var assigneeFields: some View {
        switch model.assignType {
        case .role:
            SupportRolePicker(model: model)
            if let role = model.selectedRole, role.hasSupportPermission {
                SupportMemberPicker(model: model)
            }
        case .siteSupervisor, .siteManagement:
            SupportSitePicker(model: model)
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(model.title), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .disabled(!model.canSubmit)
            MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                dismiss()
            }
            .disabled(model.isSubmitting)
        }
        .padding(.top, MahamSpacing.small)
    }

    private var notes: Binding<String> {
        Binding(get: { model.notes }, set: { (text: String) in model.setNotes(text) })
    }
}

/// "Assign To Member": the role, with the warning of a role without the support permissions.
private struct SupportRolePicker: View {
    let model: SupportTicketAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignToMember)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                picker
                if let error = localizer.text(model.assigneeError) {
                    FieldErrorText(text: error)
                }
                if model.roleLacksPermission {
                    FieldErrorText(text: localizer(.roleDoesNotHaveSupportTicketPermission))
                }
            }
        }
    }

    @ViewBuilder
    private var picker: some View {
        if model.isLoadingRoles {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                .accessibilityLabel(localizer(.loading))
        } else {
            Menu {
                ForEach(model.roles) { (role: AssignableRole) in
                    Button(role.roleName ?? "") {
                        Task {
                            await model.selectRole(id: role.id)
                        }
                    }
                }
            } label: {
                FieldValueLabel(
                    text: model.selectedRole?.roleName,
                    placeholder: localizer(model.roles.isEmpty ? .noDataFound : .selectRole),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
            .disabled(model.roles.isEmpty)
        }
    }
}

/// "Assign To Specific Users (Optional)".
private struct SupportMemberPicker: View {
    let model: SupportTicketAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignToSpecificUsersOptional)) {
            if model.isLoadingMembers {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else if model.members.isEmpty {
                FieldErrorText(text: localizer(.noUsersFoundForSelectedRole))
            } else {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    MemberChecklist(
                        members: model.members,
                        selectedIDs: model.selectedMemberIDs,
                        onToggle: { (id: String) in model.toggleMember(id: id) }
                    )
                    Text(localizer(.leaveEmptyToAssignAllUsersOfRole))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }
}

/// The site supervisor or the site: named when there is one, chosen when there are several.
private struct SupportSitePicker: View {
    let model: SupportTicketAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(model.assignType == .siteManagement ? .sitesManagement : .siteSupervisor)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                content
                if let error = localizer.text(model.assigneeError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if model.isLoadingSites {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                .accessibilityLabel(localizer(.loading))
        } else if model.assignType == .siteSupervisor {
            choices(model.supervisors, selectedID: model.selectedSupervisorID, empty: .noSiteSupervisorForEmployeeSite, prompt: .selectSiteSupervisor) { (id: String) in
                model.selectSupervisor(id: id)
            }
        } else if model.choosesSite {
            choices(model.sites, selectedID: model.selectedSiteID, empty: .noDataFound, prompt: .selectSiteManagement) { (id: String) in
                model.selectSite(id: id)
            }
        } else {
            FieldValueLabel(
                text: model.siteName.isEmpty ? nil : model.siteName,
                placeholder: localizer(model.siteLoadFailed ? .noDataFound : .sitesManagement),
                isEnabled: false
            )
        }
    }

    @ViewBuilder
    private func choices(
        _ options: [ComplaintAssignee],
        selectedID: String,
        empty: LKey,
        prompt: LKey,
        onSelect: @escaping (String) -> Void
    ) -> some View {
        if options.isEmpty {
            FieldErrorText(text: localizer(empty))
        } else if options.count == 1 {
            FixedFieldValue(text: options[0].name ?? "-")
        } else {
            Menu {
                ForEach(options, id: \.self) { (option: ComplaintAssignee) in
                    Button(option.name ?? "-") {
                        onSelect(option.id ?? "")
                    }
                }
            } label: {
                FieldValueLabel(
                    text: options.first { (option: ComplaintAssignee) -> Bool in option.id == selectedID }?.name,
                    placeholder: localizer(prompt),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }
}

/// "Ticket History": the steps of a ticket on a timeline.
struct SupportTicketHistorySheet: View {
    let ticket: SupportTicket

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SupportTicketHistoryModel?

    var body: some View {
        MahamSheet(localizer(.ticketHistory)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(ticket.subject ?? "")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                content
            }
        }
        .task {
            if model == nil {
                let created: SupportTicketHistoryModel = app.makeSupportTicketHistoryModel(ticket: ticket)
                model = created
                await created.load()
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let model, model.phase == .loaded {
            if model.rows.isEmpty {
                EmptyStateView(title: localizer(.noHistoryFound), systemImage: "clock")
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(model.rows) { (row: SupportTicketHistoryRow) in
                        SupportHistoryStep(row: row, isLast: row.id == model.rows.last?.id)
                    }
                }
            }
        } else {
            LoadingStateView()
                .frame(minHeight: 200)
        }
    }
}

private struct SupportHistoryStep: View {
    let row: SupportTicketHistoryRow
    let isLast: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            VStack(spacing: 0) {
                Circle()
                    .fill(tone.color.opacity(0.3))
                    .overlay {
                        Circle().strokeBorder(tone.color, lineWidth: 2)
                    }
                    .frame(width: 15, height: 15)
                    .padding(.vertical, MahamSpacing.xSmall)
                if !isLast {
                    Rectangle()
                        .fill(MahamColor.outline)
                        .frame(width: 1.5)
                        .frame(maxHeight: .infinity)
                }
            }
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(row.title))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer(row.description))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                if let notes = row.notes {
                    Text(localizer(.historyNote) + " " + notes)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .padding(MahamSpacing.small)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
                }
                Text(row.footer)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .fixedSize(horizontal: false, vertical: true)
            .padding(.bottom, MahamSpacing.medium)
        }
    }

    private var tone: StatusTone {
        switch row.tone {
        case .success: return .success
        case .neutral: return .neutral
        case .pending: return .pending
        case .info: return .info
        }
    }
}
