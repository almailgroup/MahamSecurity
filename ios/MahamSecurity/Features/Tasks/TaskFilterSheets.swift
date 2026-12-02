import MahamCore
import MahamFeatures
import SwiftUI

/// A menu of choices with "All" first, in the look of the other filter fields.
struct TaskMenuPicker<Value: Hashable>: View {
    private let title: String
    @Binding private var selection: Value?
    private let choices: [Value]
    private let allTitle: String
    private let label: (Value) -> String

    init(
        _ title: String,
        selection: Binding<Value?>,
        choices: [Value],
        allTitle: String,
        label: @escaping (Value) -> String
    ) {
        self.title = title
        self._selection = selection
        self.choices = choices
        self.allTitle = allTitle
        self.label = label
    }

    var body: some View {
        LabeledField(title) {
            Picker(title, selection: $selection) {
                Text(allTitle).tag(Value?.none)
                ForEach(choices, id: \.self) { (choice: Value) in
                    Text(label(choice)).tag(Value?.some(choice))
                }
            }
            .pickerStyle(.menu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(minHeight: MahamSize.control)
            .padding(.horizontal, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }
}

/// "All" or "Pending": the filter of tasks or days that wait for approval.
struct PendingApprovalPicker: View {
    @Binding var isOn: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.approvalStatus)) {
            Picker(localizer(.approvalStatus), selection: $isOn) {
                Text(localizer(.all)).tag(false)
                Text(localizer(.pending)).tag(true)
            }
            .pickerStyle(.menu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(minHeight: MahamSize.control)
            .padding(.horizontal, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }
}

/// "From date" and "To date" of a filter sheet.
struct TaskDateRangeFields: View {
    @Binding var dates: DateRangeDraft

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.fromDate)) {
                OptionalDateField(
                    title: localizer(.fromDate),
                    date: dates.fromDate,
                    range: dates.fromRange,
                    suggested: dates.suggestedDate(in: dates.fromRange),
                    clock: dates.clock
                ) { (date: Date?) in
                    dates.setFromDate(date)
                }
            }
            LabeledField(localizer(.toDate)) {
                OptionalDateField(
                    title: localizer(.toDate),
                    date: dates.toDate,
                    range: dates.toRange,
                    suggested: dates.suggestedDate(in: dates.toRange),
                    clock: dates.clock
                ) { (date: Date?) in
                    dates.setToDate(date)
                }
            }
        }
    }
}

/// "Apply", and "Clear" while the list is filtered.
struct FilterSheetActions: View {
    let canClear: Bool
    let onApply: () -> Void
    let onClear: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            MahamButton(localizer(.apply), action: onApply)
            if canClear {
                MahamButton(localizer(.clear), kind: .secondary, action: onClear)
            }
        }
        .padding(.top, MahamSpacing.small)
    }
}

/// What the task list's filter sheet is opened with.
struct TaskFilterRequest: Identifiable {
    let id = UUID()
    let draft: TaskFilterDraft
}

/// The filters of the task list: type, site, employee, on or off, waiting for approval,
/// and a range of dates. Nothing reaches the list until "Apply".
struct TaskFilterSheet: View {
    let onApply: (TaskFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: TaskFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: TaskFilterDraft, onApply: @escaping (TaskFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                TaskMenuPicker(
                    localizer(.taskType),
                    selection: $draft.kind,
                    choices: TaskKind.formOrder,
                    allTitle: localizer(.all)
                ) { (kind: TaskKind) in localizer(kind.title) }
                if draft.showsSiteFilter {
                    sitePicker
                }
                if draft.showsEmployeeFilter {
                    employeePicker
                }
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.activity,
                    choices: TaskActivity.allCases,
                    allTitle: localizer(.all)
                ) { (activity: TaskActivity) in localizer(activity.title) }
                PendingApprovalPicker(isOn: $draft.pendingApprovalOnly)
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.selectSite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.site?.id,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectSite(draft.sites.first { (site: SiteOption) in site.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.site?.label, placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var employeePicker: some View {
        LabeledField(localizer(.selectEmployee)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectEmployee),
                    options: draft.employeeChoices.map { (employee: EmployeeOption) in
                        OptionChoice(id: employee.id, label: employee.label)
                    },
                    selectedID: draft.employee?.id,
                    emptyTitle: localizer(.noEmployeeAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectEmployee(draft.employees.first { (employee: EmployeeOption) in employee.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.employee?.label, placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }
}

/// What the filter sheet of a site supervisor's own days is opened with.
struct AssignedTaskFilterRequest: Identifiable {
    let id = UUID()
    let draft: AssignedTaskFilterDraft
}

/// The filters of a site supervisor's own days: type, status, waiting for approval, and a
/// range of dates.
struct AssignedTaskFilterSheet: View {
    let onApply: (AssignedTaskFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: AssignedTaskFilterDraft

    @Environment(Localizer.self) private var localizer

    init(
        draft: AssignedTaskFilterDraft,
        onApply: @escaping (AssignedTaskFilterDraft) -> Void,
        onClear: @escaping () -> Void
    ) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                TaskMenuPicker(
                    localizer(.taskType),
                    selection: $draft.kind,
                    choices: TaskKind.formOrder,
                    allTitle: localizer(.all)
                ) { (kind: TaskKind) in localizer(kind.title) }
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.status,
                    choices: AssignedTaskFilters.statuses,
                    allTitle: localizer(.all)
                ) { (status: TaskDayStatus) in localizer(status.title) }
                PendingApprovalPicker(isOn: $draft.pendingApprovalOnly)
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}
