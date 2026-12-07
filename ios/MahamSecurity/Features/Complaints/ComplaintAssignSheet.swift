import MahamCore
import MahamFeatures
import SwiftUI

/// The approval sheet of a complaint: the assignee type, the role and its members or the
/// site supervisor or site, and notes. It closes once the server has the assignment.
struct ComplaintAssignSheet: View {
    let complaint: Complaint
    let isReassignment: Bool
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ComplaintAssignModel?

    var body: some View {
        Group {
            if let model {
                ComplaintAssignForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(isReassignment ? .assignComplaint : .approveComplaint)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeComplaintAssignModel(complaint: complaint, isReassignment: isReassignment)
            }
        }
    }
}

private struct ComplaintAssignForm: View {
    let model: ComplaintAssignModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(model.title), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(model.helperText))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                if model.showsAssignTypes {
                    ComplaintAssignTypeField(model: model)
                }
                assigneeFields
                MahamTextArea(
                    localizer(.assignmentNotes),
                    text: notes,
                    prompt: localizer(.enterAssignmentNotesOptional),
                    maxLength: ComplaintAssignModel.notesLimit
                )
                if let failure = localizer.text(model.failure) {
                    Text(failure)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                        .fixedSize(horizontal: false, vertical: true)
                }
                actions
            }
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

    @ViewBuilder
    private var assigneeFields: some View {
        switch model.assignType {
        case .role:
            ComplaintRolePicker(model: model)
            if let role = model.selectedRole, role.hasComplaintPermission {
                ComplaintMemberPicker(model: model)
            }
        case .siteSupervisor, .siteManagement:
            ComplaintSitePicker(model: model)
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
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
        Binding(
            get: { model.notes },
            set: { (text: String) in model.setNotes(text) }
        )
    }
}

/// "Assignment type": member, site supervisor or site management.
private struct ComplaintAssignTypeField: View {
    let model: ComplaintAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignmentType)) {
            Menu {
                ForEach(model.assignTypes, id: \.self) { (type: ComplaintAssignType) in
                    Button(localizer(type.title)) {
                        Task {
                            await model.selectAssignType(type)
                        }
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(model.assignType.title),
                    placeholder: localizer(.assignmentType),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }
}

/// "Assign To Member": the role, with the warnings of a role that cannot take the
/// complaint.
private struct ComplaintRolePicker: View {
    let model: ComplaintAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignToMember)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if let original = model.unavailableOriginalRole {
                    NoticeBox(text: localizer(.originallyRequestedRoleDoesNotHavePermission, original), isError: false)
                }
                picker
                if let error = localizer.text(model.assigneeError) {
                    FieldErrorText(text: error)
                }
                if model.roleLacksPermission {
                    FieldErrorText(text: localizer(.roleDoesNotHaveComplainPermission))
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

/// "Assign To Specific Users (Optional)": some members of the role, or none for all.
private struct ComplaintMemberPicker: View {
    let model: ComplaintAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignToSpecificUsersOptional)) {
            if model.isLoadingMembers {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else if model.members.isEmpty {
                NoticeBox(text: localizer(.noUsersFoundForSelectedRoleBeforeAssigningComplain), isError: true)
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

/// The site supervisor or the site of the complaint: named when there is one, chosen
/// when there are several.
private struct ComplaintSitePicker: View {
    let model: ComplaintAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(model.siteFieldTitle)) {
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
        } else if model.siteChoices.isEmpty {
            Text(localizer(model.noSiteChoiceText))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        } else if model.siteChoices.count == 1 {
            FieldValueLabel(text: model.siteChoices[0].name ?? "-", placeholder: "-", isEnabled: false)
        } else {
            Menu {
                ForEach(model.siteChoices, id: \.self) { (choice: ComplaintAssignee) in
                    Button(choice.name ?? "-") {
                        model.selectSite(id: choice.id ?? "")
                    }
                }
            } label: {
                FieldValueLabel(
                    text: selectedName,
                    placeholder: localizer(model.siteFieldPrompt),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var selectedName: String? {
        model.siteChoices.first { (choice: ComplaintAssignee) in choice.id == model.selectedSiteChoiceID }?.name
    }
}

/// Members of a role with a tick each.
struct MemberChecklist: View {
    let members: [RoleMember]
    let selectedIDs: [String]
    let onToggle: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(members) { (member: RoleMember) in
                Button {
                    onToggle(member.id)
                } label: {
                    row(member)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selectedIDs.contains(member.id) ? .isSelected : [])
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.xSmall)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }

    private func row(_ member: RoleMember) -> some View {
        let isSelected: Bool = selectedIDs.contains(member.id)
        return HStack(spacing: MahamSpacing.medium) {
            Image(systemName: isSelected ? "checkmark.square.fill" : "square")
                .font(MahamFont.body)
                .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(member.name ?? "")
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                if let email = member.email, !email.isEmpty {
                    Text(email)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(minHeight: MahamSize.minimumTapTarget)
        .contentShape(Rectangle())
    }
}

/// A note in a box: a warning in the muted colours, or an error in red.
struct NoticeBox: View {
    let text: String
    let isError: Bool

    var body: some View {
        Text(text)
            .font(MahamFont.caption)
            .foregroundStyle(isError ? MahamColor.error : MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
            .padding(MahamSpacing.small)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                isError ? MahamColor.error.opacity(0.08) : MahamColor.surfaceMuted,
                in: RoundedRectangle.mahamRounded(MahamRadius.small)
            )
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.small)
                    .strokeBorder(isError ? MahamColor.error : MahamColor.outline, lineWidth: 1)
            }
    }
}

/// The red line under a field.
struct FieldErrorText: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.error)
            .fixedSize(horizontal: false, vertical: true)
    }
}
