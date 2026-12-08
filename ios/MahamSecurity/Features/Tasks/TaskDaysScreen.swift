import MahamCore
import MahamFeatures
import SwiftUI

/// One task's days ("Task Details"), for its creator and the company: each day with its
/// status, approval, attempts and history, and the actions the viewer may take on it.
struct TaskDaysScreen: View {
    let taskID: String

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: TaskDaysModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.taskDetails))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeTaskDaysModel(taskID: taskID)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            TaskDaysContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// What the filter sheet of the days is opened with.
private struct TaskDayFilterRequest: Identifiable {
    let id = UUID()
    let draft: TaskDayFilterDraft
}

private struct TaskDaysContent: View {
    let model: TaskDaysModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var filter: TaskDayFilterRequest?
    @State private var confirmation: ConfirmationRequest?
    @State private var reschedule: TaskRescheduleRequest?
    @State private var penalty: TaskPenaltyRequest?
    @State private var attachment: AttachmentRequest?

    /// An empty list says when the filter empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, clear: {
            Task {
                await model.clearFilters()
            }
        })
    }

    var body: some View {
        guarded
            .task {
                await model.start()
            }
            .mahamConfirmation($confirmation)
            .overlay {
                if model.busyDayID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $filter) { (request: TaskDayFilterRequest) in
                TaskDayFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: $reschedule) { (request: TaskRescheduleRequest) in
                TaskRescheduleSheet(draft: request.draft) { (reason: String, date: String) in
                    rescheduleDay(id: request.id, reason: reason, date: date)
                }
            }
            .sheet(item: $penalty) { (request: TaskPenaltyRequest) in
                TaskPenaltySheet(request: request) {
                    Task {
                        await model.penaltyApplied()
                    }
                }
            }
            .sheet(item: exportedFile) { (file: ExportedFile) in
                ShareSheet(items: [file.url])
            }
            .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
                AttachmentViewer(attachment: request.attachment)
            }
    }

    @ViewBuilder
    private var guarded: some View {
        if model.canView {
            list
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        if model.canExport {
                            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                                Task {
                                    await model.export(format)
                                }
                            }
                        }
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = TaskDayFilterRequest(draft: model.makeFilterDraft())
                        }
                    }
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noTaskDetailsFound),
            emptySystemImage: "calendar.badge.exclamationmark",
            filtering: listFiltering
        ) { (entry: TaskDayEntry) in
            TaskDayRow(
                card: model.card(for: entry),
                actions: actionItems(for: entry),
                onSelectAttempt: { (index: Int) in model.selectAttempt(index, of: entry) },
                onOpenFile: { (file: TaskAttachment) in attachment = AttachmentRequest(attachment: file) }
            )
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    // MARK: Actions

    private func actionItems(for entry: TaskDayEntry) -> [TaskActionItem] {
        let actions: TaskDayActions = model.actions(for: entry)
        var items: [TaskActionItem] = []
        if actions.reschedule {
            items.append(TaskActionItem(id: "reschedule", title: localizer(.reschedule), tint: .hex(TaskColors.gold)) {
                reschedule = model.rescheduleRequest(for: entry)
            })
        }
        if actions.cancelDay {
            items.append(TaskActionItem(id: "cancelDay", title: localizer(.taskCancelDay), tint: .danger) {
                askToCancelDay(entry)
            })
        }
        if actions.applyPenalty {
            items.append(TaskActionItem(id: "penalty", title: localizer(.applyPenalty), tint: .hex(TaskColors.red)) {
                penalty = model.penaltyRequest(for: entry)
            })
        }
        if actions.addTask {
            items.append(TaskActionItem(id: "addTask", title: localizer(.addTask), tint: .muted) {
                model.addTask(for: entry)
            })
        }
        if actions.approve {
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), isKey: true) {
                askToApprove(entry)
            })
        }
        if actions.delete {
            items.append(TaskActionItem(id: "delete", title: localizer(.delete), tint: .danger) {
                askToDelete(entry)
            })
        }
        return items
    }

    private func askToApprove(_ entry: TaskDayEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.approveTaskTitle),
            message: localizer(.approveTaskConfirm),
            confirmTitle: localizer(.approve)
        ) {
            Task {
                await model.approve(entry)
            }
        }
    }

    private func askToCancelDay(_ entry: TaskDayEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.taskCancelDay),
            message: localizer(.taskCancelSkippedConfirm),
            confirmTitle: localizer(.taskCancelDay),
            isDestructive: true
        ) {
            Task {
                await model.cancelDay(entry)
            }
        }
    }

    private func askToDelete(_ entry: TaskDayEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(entry)
            }
        }
    }

    private func rescheduleDay(id: String, reason: String, date: String) {
        reschedule = nil
        guard let entry = model.list.items.first(where: { (item: TaskDayEntry) in item.id == id }) else { return }
        Task {
            await model.reschedule(entry, reason: reason, date: date)
        }
    }

    private func apply(_ draft: TaskDayFilterDraft) {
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

/// One day's card with its actions under it.
private struct TaskDayRow: View {
    let card: TaskDayCard
    let actions: [TaskActionItem]
    let onSelectAttempt: (Int) -> Void
    let onOpenFile: (TaskAttachment) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            TaskDayCardView(
                card: card,
                style: .manager,
                showsHistory: true,
                onSelectAttempt: onSelectAttempt,
                onOpenFile: onOpenFile
            )
            if !actions.isEmpty {
                TaskActionBar(actions: actions)
            }
        }
    }
}

/// The filters of one task's days: status, approval, and a range of dates.
private struct TaskDayFilterSheet: View {
    let onApply: (TaskDayFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: TaskDayFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: TaskDayFilterDraft, onApply: @escaping (TaskDayFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.taskDetails))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.status,
                    choices: TaskDayFilters.statuses,
                    allTitle: localizer(.all)
                ) { (status: TaskDayStatusFilter) in localizer(status.title) }
                TaskMenuPicker(
                    localizer(.approvalStatus),
                    selection: $draft.approval,
                    choices: TaskDayFilters.approvals,
                    allTitle: localizer(.all)
                ) { (approval: TaskApproval) in localizer(approval.title) }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}

/// Moving a day: a reason of 10 to 250 characters and a date within the schedule.
private struct TaskRescheduleSheet: View {
    let onSubmit: (String, String) -> Void

    @State private var draft: TaskRescheduleDraft

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(draft: TaskRescheduleDraft, onSubmit: @escaping (String, String) -> Void) {
        self.onSubmit = onSubmit
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.reschedule), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextArea(
                    localizer(.rescheduledReason),
                    text: $draft.reason,
                    prompt: localizer(.rescheduledReason),
                    error: localizer.text(draft.reasonError),
                    maxLength: TaskRescheduleDraft.reasonMaximum,
                    isRequired: true
                )
                .formField(TaskRescheduleDraft.Field.reason)
                dateField
                    .formField(TaskRescheduleDraft.Field.date)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.reschedule), systemImage: "calendar", size: .key, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                }
                .padding(.top, MahamSpacing.small)
            }
            .formCheckFeedback(draft.check)
        }
    }

    private var dateField: some View {
        LabeledField(localizer(.selectDate) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                OptionalDateField(
                    title: localizer(.selectDate),
                    date: draft.date,
                    range: draft.range,
                    suggested: draft.shownDate,
                    clock: draft.clock
                ) { (date: Date?) in
                    draft.date = date
                }
                if let error = localizer.text(draft.dateError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
    }

    private func submit() {
        guard let valid = draft.validate() else { return }
        onSubmit(valid.reason, valid.date)
    }
}
