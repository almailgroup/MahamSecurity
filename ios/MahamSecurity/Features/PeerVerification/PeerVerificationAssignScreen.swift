import MahamCore
import MahamFeatures
import SwiftUI

/// Assigning a check, or assigning a failed one again: the site, the employee, the
/// colleagues who confirm, and the deadline in minutes.
struct PeerVerificationAssignScreen: View {
    let arguments: PeerVerificationAssignArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PeerVerificationAssignModel?

    var body: some View {
        Group {
            if let model {
                PeerVerificationAssignForm(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(title))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePeerVerificationAssignModel(arguments: arguments)
            }
        }
    }

    private var title: LKey {
        if case .again = arguments { return .assignPeerVerificationAgain }
        return .assignPeerVerification
    }
}

private struct PeerVerificationAssignForm: View {
    let model: PeerVerificationAssignModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canSubmit {
            MahamScreen {
                if model.isEmployeeFixed {
                    fixedEmployee
                } else {
                    sitePicker
                    employeePicker
                }
                PeerColleagueChoices(model: model)
                deadlineField
            }
            .safeAreaInset(edge: .bottom) {
                MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                    Task {
                        await model.submit()
                    }
                }
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
            .task {
                await model.load()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var fixedEmployee: some View {
        LabeledField(localizer(.guard)) {
            FieldValueLabel(text: model.fixedEmployeeName ?? "\u{2014}", placeholder: "", isEnabled: false)
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.peerVerificationSelectSite) + " *") {
            if model.isLoadingSites {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
            } else {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.peerVerificationSelectSite),
                        options: choices(model.sites),
                        selectedID: model.siteID,
                        emptyTitle: localizer(.peerVerificationSearchSite)
                    ) { (id: String?) in
                        guard let id else { return }
                        Task {
                            await model.selectSite(id)
                        }
                    }
                } label: {
                    FieldValueLabel(text: name(of: model.siteID, in: model.sites), placeholder: localizer(.peerVerificationSelectSite))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var employeePicker: some View {
        LabeledField(localizer(.peerVerificationSelectEmployee) + " *") {
            if model.isLoadingEmployees {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
            } else if model.siteID == nil {
                FieldValueLabel(text: nil, placeholder: localizer(.peerVerificationSelectEmployee), isEnabled: false)
            } else {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.peerVerificationSelectEmployee),
                        options: choices(model.employees),
                        selectedID: model.employeeID,
                        emptyTitle: localizer(.peerVerificationEmployeeNotFound)
                    ) { (id: String?) in
                        guard let id else { return }
                        Task {
                            await model.selectEmployee(id)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: name(of: model.employeeID, in: model.employees),
                        placeholder: localizer(.peerVerificationSelectEmployee)
                    )
                }
                .buttonStyle(.plain)
            }
            if model.showsNoEmployees {
                Text(localizer(.peerVerificationNoCheckedInEmployees))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }

    private var deadlineField: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            MahamTextField(
                localizer(.peerVerificationDeadlineMinutes) + " *",
                text: deadline,
                prompt: String(PeerVerificationRules.defaultDeadline)
            )
            .keyboardType(.numberPad)
            Text(localizer(.peerVerificationDeadlineRange))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }

    private var deadline: Binding<String> {
        Binding(
            get: { model.deadline },
            set: { (value: String) in model.deadline = value }
        )
    }

    private func choices(_ people: [PeerPerson]) -> [OptionChoice] {
        people.map { (person: PeerPerson) in OptionChoice(id: person.id, label: person.name ?? "") }
    }

    private func name(of id: String?, in people: [PeerPerson]) -> String? {
        guard let id else { return nil }
        return people.first { (person: PeerPerson) in person.id == id }?.name
    }
}

/// "Select colleagues": the colleagues who may confirm the employee, to tick.
private struct PeerColleagueChoices: View {
    let model: PeerVerificationAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.peerVerificationSelectColleagues))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            if model.isLoadingColleagues {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
            } else if let empty = model.noColleaguesText {
                Text(localizer(empty))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            } else if !model.colleagues.isEmpty {
                MahamCard(padding: MahamSpacing.small) {
                    VStack(spacing: 0) {
                        ForEach(model.colleagues) { (colleague: PeerPerson) in
                            row(colleague)
                        }
                    }
                }
            }
        }
    }

    private func row(_ colleague: PeerPerson) -> some View {
        let isSelected: Bool = model.isSelected(colleague)
        return Button {
            model.toggle(colleague)
        } label: {
            HStack(spacing: MahamSpacing.medium) {
                Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                    .font(MahamFont.heading)
                    .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                    .accessibilityHidden(true)
                Text(colleague.name ?? "\u{2014}")
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, MahamSpacing.small)
            .frame(minHeight: MahamSize.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
