import MahamCore
import MahamFeatures
import SwiftUI

/// "Process Payroll": a past month's people with their net salary and whether their
/// payslip was released and emailed. People are chosen to release their payslips, after
/// the incomplete tasks of theirs are decided, or to email the released ones.
struct ProcessPayrollScreen: View {
    let period: PayrollMonth

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ProcessPayrollModel?

    var body: some View {
        Group {
            if let model {
                ProcessPayrollContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(model.map { (model: ProcessPayrollModel) in localizer.composed(model.title) } ?? localizer(.processPayroll))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeProcessPayrollModel(period: period)
            }
        }
    }
}

/// The employee type filter, opened with the applied one.
private struct ProcessPayrollFilterRequest: Identifiable {
    let id = UUID()
    let draft: ProcessPayrollFilterDraft
}

private struct ProcessPayrollContent: View {
    let model: ProcessPayrollModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var searchText: String = ""
    @State private var filter: ProcessPayrollFilterRequest?

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.isFilterApplied {
            Task {
                await model.applyFilter(employeeTypeID: nil)
            }
        }
    }

    var body: some View {
        if model.canUse {
            content
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                            .disabled(model.isPreparingFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    actions
                }
                .overlay {
                    if model.isBusy || model.isCalculating || model.isPreparingFilter {
                        BlockingLoaderView()
                    }
                }
                .sheet(item: $filter) { (request: ProcessPayrollFilterRequest) in
                    ProcessPayrollFilterSheet(draft: request.draft, onApply: apply)
                }
                .modifier(ProcessPayrollPrompts(model: model))
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        VStack(spacing: 0) {
            if model.canSelectAll {
                Toggle(isOn: allSelected) {
                    Text(localizer(.selectAll))
                }
                .toggleStyle(MahamCheckboxToggleStyle())
                .padding(.horizontal, MahamSpacing.normal)
                .frame(maxWidth: MahamSize.readableWidth)
                .frame(maxWidth: .infinity)
            }
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noProcessPayroll),
                emptySystemImage: "person.2",
                filtering: listFiltering
            ) { (summary: MonthlyPayrollSummary) in
                let card: ProcessPayrollCard = model.card(for: summary)
                ProcessPayrollCardView(
                    card: card,
                    imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                    isSelected: model.selectedIDs.contains(card.id)
                ) {
                    model.toggle(summary)
                }
            }
        }
    }

    private var allSelected: Binding<Bool> {
        Binding(
            get: { model.isAllSelected },
            set: { (_: Bool) in model.toggleAll() }
        )
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.releasePayslips), systemImage: "checkmark.seal", size: .key) {
                Task {
                    await model.startRelease()
                }
            }
            .disabled(!model.canRelease)
            MahamButton(localizer(.sendPayslipsByEmail), systemImage: "envelope", kind: .secondary) {
                Task {
                    await model.emailPayslips()
                }
            }
            .disabled(!model.canEmail)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
        .background(.bar)
    }

    private func openFilter() {
        Task {
            let draft: ProcessPayrollFilterDraft = await model.makeFilterDraft()
            filter = ProcessPayrollFilterRequest(draft: draft)
        }
    }

    private func apply(_ employeeTypeID: String?) {
        filter = nil
        Task {
            await model.applyFilter(employeeTypeID: employeeTypeID)
        }
    }
}

/// The questions and notices of the release flow, kept apart so the list's body stays
/// small.
private struct ProcessPayrollPrompts: ViewModifier {
    let model: ProcessPayrollModel

    @Environment(Localizer.self) private var localizer

    func body(content: Content) -> some View {
        content
            .mahamDialog(dialogPrompt) { (prompt: ProcessPayrollPrompt) in
                dialog(for: prompt)
            }
            .sheet(item: taskPrompt, onDismiss: { model.decisionsClosed() }) { (prompt: ProcessPayrollPrompt) in
                if case .incompleteTasks(let tasks) = prompt {
                    IncompleteTasksSheet(model: model.makeDecisionsModel(for: tasks)) {
                        model.cancelRelease()
                    }
                    .interactiveDismissDisabled()
                }
            }
            .sheet(item: wagePrompt) { (prompt: ProcessPayrollPrompt) in
                if case .missingNetWage(let names) = prompt {
                    MissingNetWageSheet(names: names) {
                        model.dismissPrompt()
                    }
                }
            }
    }

    /// The prompts shown as dialogs. Each dialog's buttons clear the prompt themselves:
    /// a chosen action runs after the dialog has closed, so closing must not clear it.
    private var dialogPrompt: Binding<ProcessPayrollPrompt?> {
        Binding(
            get: {
                switch model.prompt {
                case .confirmRelease, .recalculationRequired, .partiallyReleased: return model.prompt
                case .incompleteTasks, .missingNetWage, nil: return nil
                }
            },
            set: { (_: ProcessPayrollPrompt?) in }
        )
    }

    /// Closing the sheet is answered by `decisionsClosed()` once it is gone.
    private var taskPrompt: Binding<ProcessPayrollPrompt?> {
        Binding(
            get: {
                if case .incompleteTasks = model.prompt { return model.prompt }
                return nil
            },
            set: { (value: ProcessPayrollPrompt?) in
                if value == nil, case .incompleteTasks = model.prompt {
                    model.prompt = nil
                }
            }
        )
    }

    private var wagePrompt: Binding<ProcessPayrollPrompt?> {
        Binding(
            get: {
                if case .missingNetWage = model.prompt { return model.prompt }
                return nil
            },
            set: { (value: ProcessPayrollPrompt?) in
                if value == nil, case .missingNetWage = model.prompt {
                    model.dismissPrompt()
                }
            }
        )
    }

    private func dialog(for prompt: ProcessPayrollPrompt) -> MahamDialogContent {
        switch prompt {
        case .confirmRelease:
            return MahamDialogContent(
                title: localizer(.releasePayslips),
                message: localizer(.doYouWantToReleasePayslipsForSelectedEmployees),
                actions: [
                    MahamDialogAction(localizer(.yesRelease)) {
                        Task {
                            await model.confirmRelease()
                        }
                    },
                    .cancel { model.dismissPrompt() },
                ]
            )
        case .recalculationRequired:
            return MahamDialogContent(
                title: localizer(.warning),
                message: localizer(.salaryRecalculationRequiredDesc),
                actions: [
                    MahamDialogAction(localizer(.calculate)) {
                        Task {
                            await model.calculateAndRetry()
                        }
                    },
                    .cancel { model.dismissPrompt() },
                ]
            )
        case .partiallyReleased(let failures):
            return MahamDialogContent(
                title: localizer(.someSalariesWereNotReleased),
                message: failures
                    .map { (failure: PayrollReleaseFailure) in failure.name + ": " + failure.reason }
                    .joined(separator: "\n"),
                actions: [MahamDialogAction(localizer(.okay)) { model.dismissPrompt() }]
            )
        case .incompleteTasks, .missingNetWage:
            return MahamDialogContent(title: "", actions: [MahamDialogAction(localizer(.okay)) { model.dismissPrompt() }])
        }
    }
}

/// One person of the month: who they are, their type and net salary, whether the payslip
/// was released and emailed, and a warning when they have no bank details.
private struct ProcessPayrollCardView: View {
    let card: ProcessPayrollCard
    let imageURL: URL?
    let isSelected: Bool
    let onToggle: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                PayrollPersonHeader(name: card.name, detail: card.email, imageURL: imageURL)
                if card.isSelectable {
                    Toggle(isOn: selection) {
                        Text(localizer(.select))
                    }
                    .toggleStyle(MahamCheckboxToggleStyle())
                    .accessibilityLabel(localizer(.select) + ", " + card.name)
                }
                MahamRowDivider()
                Text(localizer(.employeeDetails))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                InfoRow(localizer(.employeeType), value: card.employeeType)
                InfoRow(localizer(.jobTitle), value: localizer(.securityEmployee))
                InfoRow(localizer(.netSalary), value: card.netSalary)
                InfoRow(localizer(.payslipReleased), value: localizer(card.isReleased ? .yesLabel : .noLabel))
                InfoRow(localizer(.emailSent), value: localizer(card.isEmailSent ? .yesLabel : .noLabel))
                if card.lacksBankDetails {
                    Label(localizer(.noBankDetailsCaps), systemImage: "exclamationmark.triangle.fill")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
    }

    private var selection: Binding<Bool> {
        Binding(
            get: { isSelected },
            set: { (_: Bool) in onToggle() }
        )
    }
}

/// The employee type of the process list. Nothing reaches the list until "Apply".
private struct ProcessPayrollFilterSheet: View {
    let onApply: (String?) -> Void

    @State private var employeeTypeID: String?
    private let draft: ProcessPayrollFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: ProcessPayrollFilterDraft, onApply: @escaping (String?) -> Void) {
        self.draft = draft
        self.onApply = onApply
        _employeeTypeID = State(initialValue: draft.employeeTypeID)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                TaskMenuPicker(
                    localizer(.employeeType),
                    selection: $employeeTypeID,
                    choices: draft.types.map(\.id),
                    allTitle: localizer(.all)
                ) { (id: String) in
                    draft.types.first { (type: EmployeeType) in type.id == id }?.title ?? id
                }
                FilterSheetActions(
                    canClear: draft.canClear,
                    onApply: { onApply(employeeTypeID) },
                    onClear: { onApply(nil) }
                )
            }
        }
    }
}

/// "Update salary before payroll": the people without a net wage, named one by one on
/// request when there are several.
private struct MissingNetWageSheet: View {
    let names: [String]
    let onClose: () -> Void

    @Environment(Localizer.self) private var localizer
    @State private var showsNames: Bool = false

    var body: some View {
        MahamSheet(localizer(.updateSalaryBeforePayroll)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(ProcessPayrollModel.missingNetWageMessage(names)))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                if names.count > 1 {
                    MahamButton(
                        localizer(showsNames ? .hideEmployees : .viewEmployees),
                        systemImage: showsNames ? "chevron.up" : "chevron.down",
                        kind: .secondary,
                        size: .compact
                    ) {
                        showsNames.toggle()
                    }
                    if showsNames {
                        VStack(alignment: .leading, spacing: MahamSpacing.small) {
                            ForEach(Array(names.enumerated()), id: \.offset) { (entry: (offset: Int, element: String)) in
                                Label(entry.element, systemImage: "person")
                                    .font(MahamFont.body)
                                    .foregroundStyle(MahamColor.textPrimary)
                            }
                        }
                    }
                }
                MahamButton(localizer(.okay), action: onClose)
            }
        }
    }
}

/// "Incomplete Task Penalties": every incomplete task of the people being paid, each to
/// be charged a penalty with its amount and comment, or not. The release goes on once
/// they are saved.
private struct IncompleteTasksSheet: View {
    let onCancel: () -> Void

    // Kept in state: the parent builds a new model each time it redraws.
    @State private var model: IncompleteTaskDecisionsModel

    @Environment(Localizer.self) private var localizer

    init(model: IncompleteTaskDecisionsModel, onCancel: @escaping () -> Void) {
        self.onCancel = onCancel
        _model = State(initialValue: model)
    }

    var body: some View {
        MahamSheet(localizer(.incompleteTaskPenaltiesTitle), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.incompleteTaskPenaltiesDescription))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                Text(localizer(model.countText))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                ForEach(model.tasks) { (task: IncompleteTaskPenalty) in
                    taskCard(task)
                        .formField(task.id)
                }
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(
                        localizer(.saveAndContinueReleaseButtonLabel),
                        systemImage: "checkmark",
                        size: .key,
                        isLoading: model.isSubmitting
                    ) {
                        Task {
                            _ = await model.submit()
                        }
                    }
                    MahamButton(localizer(.cancel), kind: .secondary, action: onCancel)
                }
            }
            .formCheckFeedback(model.check)
        }
    }

    private func taskCard(_ task: IncompleteTaskPenalty) -> some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(task.personName ?? "")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(task.taskTitle ?? "")
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                if let start = model.startText(of: task, languageCode: localizer.language.code) {
                    Text(start)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                MahamSegmentedPicker(
                    localizer(.incompleteTaskPenaltiesTitle),
                    selection: choice(of: task),
                    options: [IncompleteTaskChoice.applyPenalty, IncompleteTaskChoice.skipPenalty].map { (choice: IncompleteTaskChoice) -> IncompleteTaskChoice? in choice }
                ) { (choice: IncompleteTaskChoice?) in
                    localizer(choice == .applyPenalty ? .applyPenaltyButtonLabel : .doNotApplyPenaltyButtonLabel)
                }
                if let error = localizer.text(model.choiceError(for: task)) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
                switch model.choices[task.id] {
                case .applyPenalty:
                    MahamTextField(
                        localizer(.penaltyAmountLabel) + " *",
                        text: amount(of: task),
                        error: localizer.text(model.amountError(for: task))
                    )
                    .keyboardType(.decimalPad)
                    MahamTextArea(
                        localizer(.penaltyComments),
                        text: comment(of: task),
                        error: localizer.text(model.commentError(for: task)),
                        isRequired: true
                    )
                case .skipPenalty:
                    Text(localizer(.penaltySkippedNotice))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                case nil:
                    EmptyView()
                }
            }
        }
    }

    private func choice(of task: IncompleteTaskPenalty) -> Binding<IncompleteTaskChoice?> {
        Binding(
            get: { model.choices[task.id] },
            set: { (value: IncompleteTaskChoice?) in
                if let value {
                    model.choose(value, for: task)
                }
            }
        )
    }

    private func amount(of task: IncompleteTaskPenalty) -> Binding<String> {
        Binding(
            get: { model.amount(for: task) },
            set: { (text: String) in model.setAmount(text, for: task) }
        )
    }

    private func comment(of task: IncompleteTaskPenalty) -> Binding<String> {
        Binding(
            get: { model.comment(for: task) },
            set: { (text: String) in model.setComment(text, for: task) }
        )
    }
}
