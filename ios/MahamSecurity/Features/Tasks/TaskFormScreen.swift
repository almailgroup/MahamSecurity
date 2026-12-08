import MahamCore
import MahamFeatures
import SwiftUI

/// Adding a task, changing one, or adding one for the assignee of a day.
struct TaskFormScreen: View {
    let arguments: TaskFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: TaskFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(title))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeTaskFormModel(arguments: arguments)
                }
            }
    }

    private var title: LKey {
        if case .edit = arguments { return .editTask }
        return .addTask
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            TaskFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct TaskFormContent: View {
    let model: TaskFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            TaskForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct TaskForm: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen {
            TaskKindField(model: model)
                .formField(TaskFormModel.Field.kind)
            MahamTextField(
                localizer(.title),
                text: title,
                prompt: localizer(.taskTitleDesc),
                error: localizer.text(model.titleError)
            )
            .formField(TaskFormModel.Field.title)
            if model.showsAssigneeType {
                LabeledField(localizer(.assigneeType)) {
                    FieldValueLabel(text: localizer(model.workforce.assigneeTitle), placeholder: localizer(.selectAssigneeType), isEnabled: false)
                }
            }
            TaskAssigneeField(model: model)
                .formField(TaskFormModel.Field.assignee)
            if model.showsSchedule {
                TaskScheduleField(model: model)
                    .formField(TaskFormModel.Field.schedule)
            }
            TaskDatesFields(model: model)
            if model.showsWeekdays {
                TaskWeekdaysField(model: model)
                    .formField(TaskFormModel.Field.weekdays)
            }
            TaskPriorityField(model: model)
                .formField(TaskFormModel.Field.priority)
            MahamTextArea(
                localizer(.description),
                text: description,
                prompt: localizer(.pleaseEnterTaskDescription),
                error: localizer.text(model.descriptionError),
                maxLength: TaskFormModel.descriptionLimit
            )
            .formField(TaskFormModel.Field.description)
            TaskFormFiles(model: model, onAdd: askForFiles)
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                Task {
                    await model.save()
                }
            }
            .disabled(!model.isSaveAvailable)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    private var title: Binding<String> {
        Binding(
            get: { model.title },
            set: { (text: String) in model.setTitle(text) }
        )
    }

    private var description: Binding<String> {
        Binding(
            get: { model.description },
            set: { (text: String) in model.setDescription(text) }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: TaskFormModel.maxFiles - model.fileCount
        )
    }
}

/// Daily, weekly or one time; fixed once the task exists.
private struct TaskKindField: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.taskType), error: localizer.text(model.error(for: .kind))) {
            if model.isKindLocked {
                FieldValueLabel(text: kindText, placeholder: localizer(.pleaseSelectTaskType), isEnabled: false)
            } else {
                Menu {
                    ForEach(TaskKind.formOrder, id: \.self) { (kind: TaskKind) in
                        Button(localizer(kind.title)) {
                            model.selectKind(kind)
                        }
                    }
                } label: {
                    FieldValueLabel(text: kindText, placeholder: localizer(.pleaseSelectTaskType), systemImage: "chevron.up.chevron.down")
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var kindText: String? {
        model.kind.map { (kind: TaskKind) in localizer(kind.title) }
    }
}

/// The person the task is for: a list to choose from on a new task, the name otherwise.
private struct TaskAssigneeField: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(model.workforce.assigneeTitle), error: error) {
            if model.isLoadingAssignees && model.assigneeLabel == nil {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
            } else if model.hasNoAssignees {
                Text(localizer(model.workforce == .employees ? .noEmployeesFound : .noSiteSupervisorListFound))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
            } else if model.canChooseAssignee {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(model.workforce == .employees ? .employeeListTitle : .siteSupervisorList),
                        options: choices,
                        selectedID: model.assigneeID,
                        emptyTitle: localizer(model.workforce == .employees ? .noEmployeesFound : .noSiteSupervisorListFound)
                    ) { (id: String?) in
                        guard let id else { return }
                        Task {
                            await model.selectAssignee(id: id)
                        }
                    }
                } label: {
                    FieldValueLabel(text: model.assigneeLabel, placeholder: placeholder)
                }
                .buttonStyle(.plain)
            } else {
                FieldValueLabel(text: model.assigneeLabel, placeholder: placeholder, isEnabled: false)
            }
        }
    }

    private var placeholder: String {
        localizer(model.workforce == .employees ? .selectEmployee : .siteSupervisor)
    }

    /// With nobody to assign, the field already says so in red.
    private var error: String? {
        model.hasNoAssignees ? nil : localizer.text(model.error(for: .assignee))
    }

    private var choices: [OptionChoice] {
        model.assigneeChoices.map { (choice: TaskAssigneeChoice) in OptionChoice(id: choice.id, label: choice.label) }
    }
}

/// The assignee's schedule the task is tied to.
private struct TaskScheduleField: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.schedule), error: error) {
            if model.isLoadingSchedules {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
            } else if model.hasLoadedSchedules && model.schedules.isEmpty {
                Text(localizer(.noScheduleListFound))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
            } else {
                Menu {
                    ForEach(model.schedules) { (schedule: ActiveSchedule) in
                        Button(schedule.label ?? "-") {
                            model.selectSchedule(id: schedule.id)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: model.selectedSchedule.map { (schedule: ActiveSchedule) in schedule.label ?? "-" },
                        placeholder: localizer(.selectSchedule),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }

    /// Without schedules, the field already says so in red.
    private var error: String? {
        model.hasLoadedSchedules && model.schedules.isEmpty ? nil : localizer.text(model.error(for: .schedule))
    }
}

/// Start and end date. The end date is asked for daily and weekly tasks, after the start.
private struct TaskDatesFields: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.startDate), error: localizer.text(model.error(for: .startDate))) {
            if model.isStartDateLocked {
                Button {
                    model.explainLockedStartDate(taskWord: localizer(.task).lowercased())
                } label: {
                    FieldValueLabel(text: model.dayText(model.startDate), placeholder: localizer(.selectFromDate), systemImage: "calendar")
                }
                .buttonStyle(.plain)
            } else {
                TaskDayPickerField(
                    title: localizer(.startDate),
                    placeholder: localizer(.selectFromDate),
                    date: model.startDate,
                    range: model.startRange,
                    clock: model.clock
                ) { (date: Date) in
                    model.setStartDate(date)
                }
            }
        }
        .formField(TaskFormModel.Field.startDate)
        if model.needsEndDate {
            endDateField
                .formField(TaskFormModel.Field.endDate)
        }
    }

    private var endDateField: some View {
        LabeledField(localizer(.endDate)) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.startDate == nil {
                    Button {
                        model.explainMissingStartDate()
                    } label: {
                        FieldValueLabel(text: nil, placeholder: localizer(.selectToDate), systemImage: "calendar")
                    }
                    .buttonStyle(.plain)
                } else {
                    TaskDayPickerField(
                        title: localizer(.endDate),
                        placeholder: localizer(.selectToDate),
                        date: model.endDate,
                        range: model.endRange,
                        clock: model.clock
                    ) { (date: Date) in
                        model.setEndDate(date)
                    }
                }
                if let error = localizer.text(model.endDateError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
    }
}

/// A required day: a button until one is chosen, then a date field, in the company's time
/// zone.
private struct TaskDayPickerField: View {
    let title: String
    let placeholder: String
    let date: Date?
    let range: ClosedRange<Date>
    let clock: CompanyClock
    let onChange: (Date) -> Void

    var body: some View {
        if let date {
            MahamDatePickerField(title, date: date, in: range, timeZone: clock.timeZone, onChange: onChange)
        } else {
            Button {
                onChange(range.lowerBound)
            } label: {
                FieldValueLabel(text: nil, placeholder: placeholder, systemImage: "calendar")
            }
            .buttonStyle(.plain)
            .accessibilityLabel(title)
        }
    }
}

/// The weekdays of a weekly task, with "Select All".
private struct TaskWeekdaysField: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.repeatOn)) {
            VStack(alignment: .leading, spacing: 0) {
                Toggle(localizer(.selectAll), isOn: allDays)
                    .toggleStyle(MahamCheckboxToggleStyle())
                ForEach(TaskWeekday.all, id: \.self) { (day: Int) in
                    Toggle(localizer(TaskWeekday.title(of: day)), isOn: weekday(day))
                        .toggleStyle(MahamCheckboxToggleStyle())
                }
                if let error = localizer.text(model.weekdaysError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
            .font(MahamFont.body)
            .tint(MahamColor.brand)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }

    private var allDays: Binding<Bool> {
        Binding(
            get: { model.hasAllWeekdays },
            set: { (isOn: Bool) in model.setAllWeekdays(isOn) }
        )
    }

    private func weekday(_ day: Int) -> Binding<Bool> {
        Binding(
            get: { model.daysOfWeek.contains(day) },
            set: { (_: Bool) in model.toggleWeekday(day) }
        )
    }
}

/// Low, medium, high or urgent.
private struct TaskPriorityField: View {
    let model: TaskFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.priority), error: localizer.text(model.error(for: .priority))) {
            Menu {
                ForEach(TaskPriority.allCases, id: \.self) { (priority: TaskPriority) in
                    Button(localizer(priority.title)) {
                        model.selectPriority(priority)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: model.priority.map { (priority: TaskPriority) in localizer(priority.title) },
                    placeholder: localizer(.selectPriority),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }
}

/// The task's files: those it has, those picked now, and the button that adds more.
private struct TaskFormFiles: View {
    let model: TaskFormModel
    let onAdd: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.taskDocuments)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if !model.storedDocuments.isEmpty {
                    storedFiles
                }
                if !model.newFiles.isEmpty {
                    PickedFilesWrap(files: model.newFiles) { (id: PickedFile.ID) in
                        model.removeNewFile(id: id)
                    }
                }
                Button(action: onAdd) {
                    FieldValueLabel(text: nil, placeholder: localizer(.uploadDocuments), systemImage: "paperclip")
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var storedFiles: some View {
        let columns: [GridItem] = [GridItem(.adaptive(minimum: 96), spacing: MahamSpacing.small, alignment: .leading)]
        return LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(model.storedDocuments.indices, id: \.self) { (index: Int) in
                if let attachment = TaskAttachment.make(model.storedDocuments[index], index: index, configuration: app.configuration) {
                    StoredDocumentTile(attachment: attachment) {
                        model.removeStoredDocument(at: index)
                    }
                }
            }
        }
    }
}

/// A file the task already has, with a button that takes it out.
private struct StoredDocumentTile: View {
    let attachment: TaskAttachment
    let onRemove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            AttachmentThumbnail(attachment: attachment, size: 76)
                .accessibilityLabel(attachment.name)
                .padding(.top, 14)
                .padding(.trailing, 14)
            Button(action: onRemove) {
                Image(systemName: "xmark.circle.fill")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(Color.white, MahamColor.error)
                    .frame(width: 28, height: 28)
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .topTrailing)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.delete) + " " + attachment.name)
        }
    }
}
