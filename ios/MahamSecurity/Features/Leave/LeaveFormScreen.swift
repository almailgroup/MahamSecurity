import MahamCore
import MahamFeatures
import SwiftUI

/// Applying for leave, or changing one: for oneself, or on behalf of an employee or a site
/// supervisor.
struct LeaveFormScreen: View {
    let arguments: LeaveFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: LeaveFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(title))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeLeaveFormModel(arguments: arguments)
                }
            }
    }

    private var title: LKey {
        if case .edit = arguments { return .editLeave }
        return .applyLeave
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            LeaveFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct LeaveFormContent: View {
    let model: LeaveFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LeaveForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct LeaveForm: View {
    let model: LeaveFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?
    @State private var showsLeaveTypes: Bool = false
    @State private var attachment: AttachmentRequest?

    var body: some View {
        MahamScreen {
            if model.showsNoPolicyNotice {
                LeaveWarningBanner(text: localizer(.noLeavePolicyAssigned))
            }
            if model.showsWorkforceChoice {
                LeaveWorkforceField(model: model)
            }
            if model.showsPersonField {
                LeavePersonField(model: model)
                    .formField(LeaveFormField.person)
            }
            LeaveDatesField(model: model)
                .formField(LeaveFormField.dates)
            LeaveTypeField(model: model) {
                showsLeaveTypes = true
            }
            .formField(LeaveFormField.leaveType)
            if model.startDate != nil && model.endDate != nil {
                LeaveDurationsSection(model: model)
                    .formField(LeaveFormField.durations)
            }
            MahamTextArea(
                localizer(.noteToApprover),
                text: note,
                prompt: localizer(.exNeedToAttendAFamilyFunction),
                error: localizer.text(model.noteError),
                maxLength: LeaveFormModel.noteLimit,
                isRequired: true
            )
            .disabled(model.isReadOnly)
            .formField(LeaveFormField.note)
            LeaveFormFiles(model: model, onAdd: askForFiles) { (file: TaskAttachment) in
                attachment = AttachmentRequest(attachment: file)
            }
            .formField(LeaveFormField.document)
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
        .sheet(isPresented: $showsLeaveTypes) {
            LeaveTypeSheet(choices: model.leaveTypeChoices, selectedID: model.leaveTypeID) { (id: String) in
                showsLeaveTypes = false
                model.selectLeaveType(id: id)
            }
        }
        .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private var note: Binding<String> {
        Binding(
            get: { model.note },
            set: { (text: String) in model.setNote(text) }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        // The Flutter form picks files and pictures; it offers no camera.
        pickRequest = FilePickRequest(
            sources: [.library, .files],
            allowsPDF: true,
            selectionLimit: LeaveFormModel.maxFiles - model.fileCount
        )
    }
}

/// A warning in a red box, such as "No leave policy is assigned".
private struct LeaveWarningBanner: View {
    let text: String

    var body: some View {
        Label {
            Text(text)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(MahamColor.error)
        }
        .padding(MahamSpacing.normal)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.error.opacity(0.1), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.error, lineWidth: 1)
        }
    }
}

/// Employee or site supervisor; fixed once the leave exists.
private struct LeaveWorkforceField: View {
    let model: LeaveFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assigneeType)) {
            if model.isEditing {
                FieldValueLabel(text: localizer(model.workforce.assigneeTitle), placeholder: localizer(.selectAssigneeType), isEnabled: false)
            } else {
                Menu {
                    ForEach(Workforce.allCases, id: \.self) { (workforce: Workforce) in
                        Button(localizer(workforce.assigneeTitle)) {
                            model.selectWorkforce(workforce)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: localizer(model.workforce.assigneeTitle),
                        placeholder: localizer(.selectAssigneeType),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }
}

/// The person the leave is for: a list to choose from on a new leave, the name otherwise.
private struct LeavePersonField: View {
    let model: LeaveFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(model.workforce.assigneeTitle), error: error) {
            if model.isLoadingPeople && model.personLabel == nil {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
            } else if model.hasNoPeople {
                Text(localizer(isEmployee ? .noEmployeesFound : .noSiteSupervisorListFound))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
            } else if model.canChoosePerson {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(isEmployee ? .employeeList : .siteSupervisorList),
                        options: choices,
                        selectedID: model.personID,
                        emptyTitle: localizer(isEmployee ? .noEmployeesFound : .noSiteSupervisorListFound)
                    ) { (id: String?) in
                        guard let id else { return }
                        Task {
                            await model.selectPerson(id: id)
                        }
                    }
                } label: {
                    FieldValueLabel(text: model.personLabel, placeholder: placeholder)
                }
                .buttonStyle(.plain)
            } else {
                FieldValueLabel(text: model.personLabel, placeholder: placeholder, isEnabled: false)
            }
        }
    }

    private var isEmployee: Bool { model.workforce == .employees }

    private var placeholder: String {
        localizer(isEmployee ? .selectEmployee : .selectSiteSupervisor)
    }

    /// With nobody to choose, the field already says so in red.
    private var error: String? {
        model.hasNoPeople ? nil : localizer.text(model.personError)
    }

    private var choices: [OptionChoice] {
        model.personChoices.map { (choice: LeavePersonChoice) in OptionChoice(id: choice.id, label: choice.label) }
    }
}

/// The first and the last day, and what the chosen days break.
private struct LeaveDatesField: View {
    let model: LeaveFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.selectDate)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                LeaveDayField(
                    title: localizer(.startDate),
                    placeholder: localizer(.selectFromDate),
                    date: model.startDate,
                    range: model.dateWindow,
                    clock: model.clock,
                    isEnabled: !model.isReadOnly,
                    text: model.dayText(model.startDate)
                ) { (date: Date) in
                    model.setStartDate(date)
                }
                LeaveDayField(
                    title: localizer(.endDate),
                    placeholder: localizer(.selectToDate),
                    date: model.endDate,
                    range: model.endWindow,
                    clock: model.clock,
                    isEnabled: !model.isReadOnly && model.startDate != nil,
                    text: model.dayText(model.endDate)
                ) { (date: Date) in
                    model.setEndDate(date)
                }
                if let message = localizer.text(model.datesError) {
                    LeaveErrorText(text: message)
                }
                if let message = localizer.text(model.scheduleMessage) {
                    LeaveErrorText(text: message)
                }
                if let message = localizer.text(model.noticeMessage) {
                    LeaveErrorText(text: message)
                }
            }
        }
    }
}

/// One day: a button until it is chosen, then a date field in the company's time zone. A read-only day shows its date.
private struct LeaveDayField: View {
    let title: String
    let placeholder: String
    let date: Date?
    let range: ClosedRange<Date>
    let clock: CompanyClock
    let isEnabled: Bool
    let text: String?
    let onChange: (Date) -> Void

    var body: some View {
        if let date, isEnabled {
            MahamDatePickerField(title, date: date, in: range, timeZone: clock.timeZone, showsTitle: true, onChange: onChange)
        } else if date != nil {
            FieldValueLabel(text: title + ": " + (text ?? ""), placeholder: placeholder, isEnabled: false)
        } else {
            Button {
                onChange(range.lowerBound > clock.now() ? range.lowerBound : min(clock.now(), range.upperBound))
            } label: {
                FieldValueLabel(text: nil, placeholder: placeholder, systemImage: "calendar", isEnabled: isEnabled)
            }
            .buttonStyle(.plain)
            .disabled(!isEnabled)
        }
    }
}

/// A rule the form breaks, under its field.
private struct LeaveErrorText: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.error)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// The leave type, with the person's balance of it.
private struct LeaveTypeField: View {
    let model: LeaveFormModel
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.leaveTypeTitle)) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLeaveTypeFixed {
                    FixedFieldValue(text: localizer.text(model.leaveTypeLabel) ?? "")
                } else {
                    Button(action: onOpen) {
                        FieldValueLabel(
                            text: localizer.text(model.leaveTypeLabel),
                            placeholder: localizer(model.leaveTypePlaceholder),
                            systemImage: "chevron.up.chevron.down",
                            isEnabled: model.canChooseLeaveType
                        )
                        .overlay(alignment: .trailing) {
                            if model.isLoadingLeaveTypes {
                                ProgressView()
                                    .padding(.trailing, MahamSpacing.normal)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                    .disabled(!model.canChooseLeaveType)
                }
                if let hint = hintText {
                    Label {
                        Text(hint)
                            .font(MahamFont.caption.weight(.medium))
                            .foregroundStyle(MahamColor.textSecondary)
                    } icon: {
                        Image(systemName: "info.circle")
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                if model.isZeroBalance {
                    LeaveErrorText(text: localizer(.zeroLeaveBalance))
                }
                if let error = localizer.text(model.leaveTypeError) {
                    LeaveErrorText(text: error)
                }
            }
        }
    }

    private var hintText: String? {
        guard let hint = model.balanceHint else { return nil }
        let available: String = localizer(.available) + ": "
        switch hint {
        case .remaining(let days):
            return available + days + " " + localizer(.days)
        case .unlimited:
            return available + "\u{221E}"
        case .perYear(let days, let category):
            let base: String = available + days + " " + localizer(.days)
            guard let category else { return base }
            return base + " (" + localizer(category) + ")"
        }
    }
}

/// "Full Day" or "Custom", the days, and how many days the leave counts.
private struct LeaveDurationsSection: View {
    let model: LeaveFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            MahamSegmentedPicker(localizer(.durationLabel), selection: custom, options: [false, true]) { (option: Bool) in
                option == false ? localizer(.fullDay) : localizer(.custom)
            }
            .disabled(model.isReadOnly)
            if model.isCustom {
                ForEach(model.rangeEntries) { (entry: LeaveRangeEntry) in
                    LeaveRangeEntryView(model: model, entry: entry)
                }
            } else {
                ForEach(model.nonWorkingSpans, id: \.start) { (span: LeaveNonWorkingSpan) in
                    LeaveNonWorkingBanner(span: span)
                }
            }
            Label {
                Text(requestedText)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            } icon: {
                Image(systemName: "clock.arrow.circlepath")
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let error = localizer.text(model.durationsError) {
                LeaveErrorText(text: error)
            }
        }
    }

    private var custom: Binding<Bool> {
        Binding(
            get: { model.isCustom },
            set: { (isOn: Bool) in model.setCustom(isOn) }
        )
    }

    /// "You are requesting for 2 days Leave".
    private var requestedText: String {
        let count: LeaveDayCount = model.requestedDayCount
        let lead: String = localizer(.youAreRequestingFor).trimmingCharacters(in: .whitespaces)
        return lead + " " + count.number + " " + localizer(count.word) + " " + localizer(.leave)
    }
}

/// A working day with its duration, or a notice for days off.
private struct LeaveRangeEntryView: View {
    let model: LeaveFormModel
    let entry: LeaveRangeEntry

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch entry {
        case .workingDay(let day, let text):
            HStack(spacing: MahamSpacing.medium) {
                Text(text)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .monospacedDigit()
                Spacer(minLength: MahamSpacing.small)
                durationMenu(day: day)
                    .frame(maxWidth: 220)
            }
        case .nonWorking(let span):
            LeaveNonWorkingBanner(span: span)
        }
    }

    private func durationMenu(day: Date) -> some View {
        Menu {
            ForEach(LeaveDuration.choiceOrder, id: \.self) { (duration: LeaveDuration) in
                Button(localizer(duration.title)) {
                    model.setDuration(duration, for: day)
                }
            }
        } label: {
            FieldValueLabel(
                text: model.duration(on: day).map { (duration: LeaveDuration) in localizer(duration.title) },
                placeholder: localizer(.fullDay),
                systemImage: "chevron.up.chevron.down",
                isEnabled: !model.isReadOnly
            )
        }
        .buttonStyle(.plain)
        .disabled(model.isReadOnly)
    }
}

/// Days off inside the range, with a dashed border: "05-12-2026 - 06-12-2026 Week Off".
private struct LeaveNonWorkingBanner: View {
    let span: LeaveNonWorkingSpan

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Text(text)
            .font(MahamFont.caption.weight(.semibold))
            .foregroundStyle(MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, MahamSpacing.medium)
            .padding(.vertical, MahamSpacing.medium)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(MahamColor.pending.opacity(0.12), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(MahamColor.pending, style: StrokeStyle(lineWidth: 1.2, dash: [5, 4]))
            }
    }

    private var text: String {
        let days: String = span.endText.map { (end: String) in span.startText + " - " + end } ?? span.startText
        return days + " " + reasonText
    }

    private var reasonText: String {
        switch span.reason {
        case .weekOff:
            return localizer(.weekOff)
        case .holiday(let title):
            return title ?? localizer(.holidays)
        case .weekOffAndHoliday(let title):
            return localizer(.weekOff) + " \u{00B7} " + (title ?? localizer(.holidays))
        }
    }
}

/// The leave's files: those it has, those picked now, and the button that adds more.
private struct LeaveFormFiles: View {
    let model: LeaveFormModel
    let onAdd: () -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.leaveDocuments) + (model.requiresDocument ? " *" : "")) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if !model.storedDocuments.isEmpty {
                    storedFiles
                }
                if !model.newFiles.isEmpty {
                    PickedFilesWrap(files: model.newFiles) { (id: PickedFile.ID) in
                        model.removeNewFile(id: id)
                    }
                }
                if model.canAddFiles {
                    Button(action: onAdd) {
                        FieldValueLabel(text: nil, placeholder: localizer(.uploadDocuments), systemImage: "paperclip")
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.documentError) {
                    LeaveErrorText(text: error)
                }
            }
        }
    }

    private var storedFiles: some View {
        let columns: [GridItem] = [GridItem(.adaptive(minimum: 96), spacing: MahamSpacing.small, alignment: .leading)]
        return LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(model.storedDocuments.indices, id: \.self) { (index: Int) in
                if let file = TaskAttachment.make(model.storedDocuments[index], index: index, configuration: app.configuration) {
                    LeaveStoredFileTile(
                        attachment: file,
                        canRemove: model.canAddFiles,
                        onOpen: { onOpen(file) },
                        onRemove: { model.removeStoredDocument(at: index) }
                    )
                }
            }
        }
    }
}

/// A file the leave already has: a tap opens it; on an editable form a button takes it
/// out.
private struct LeaveStoredFileTile: View {
    let attachment: TaskAttachment
    let canRemove: Bool
    let onOpen: () -> Void
    let onRemove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Button(action: onOpen) {
                AttachmentThumbnail(attachment: attachment, size: 76)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(attachment.name)
            .padding(.top, 14)
            .padding(.trailing, 14)
            if canRemove {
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
}

/// The leave types of the person's policy, each with their balance of it.
private struct LeaveTypeSheet: View {
    let choices: [LeaveTypeChoice]
    let selectedID: String?
    let onSelect: (String) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.selectLeaveType)) {
            if choices.isEmpty {
                EmptyStateView(title: localizer(.noLeaveTypesFound), systemImage: "calendar.badge.exclamationmark")
            } else {
                VStack(spacing: MahamSpacing.small) {
                    ForEach(choices) { (choice: LeaveTypeChoice) in
                        Button {
                            onSelect(choice.id)
                        } label: {
                            LeaveTypeChoiceRow(choice: choice, isSelected: choice.id == selectedID)
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(choice.id == selectedID ? .isSelected : [])
                    }
                }
            }
        }
    }
}

private struct LeaveTypeChoiceRow: View {
    let choice: LeaveTypeChoice
    let isSelected: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                Image(systemName: symbol)
                    .foregroundStyle(choice.style.tint.color)
                    .frame(width: 36, height: 36)
                    .background(choice.style.tint.color.opacity(0.12), in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(choice.name)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                    if let category = choice.category {
                        Text(localizer(category))
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if isSelected {
                    Image(systemName: "checkmark")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.brand)
                        .accessibilityHidden(true)
                }
            }
            HStack {
                Spacer(minLength: 0)
                Text(balanceText)
                    .font(MahamFont.caption.weight(.bold))
                    .foregroundStyle(MahamColor.textPrimary)
                    .padding(.horizontal, MahamSpacing.xMedium)
                    .padding(.vertical, MahamSpacing.xSmall)
                    .background(MahamColor.surface, in: Capsule())
            }
            if !choice.isUnlimited {
                ViewThatFits(in: .horizontal) {
                    HStack {
                        consumedText
                        Spacer(minLength: MahamSpacing.small)
                        quotaText
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        consumedText
                        quotaText
                    }
                }
            }
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            isSelected ? MahamColor.brand.opacity(0.12) : MahamColor.surfaceMuted,
            in: RoundedRectangle.mahamRounded(MahamRadius.medium)
        )
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(isSelected ? MahamColor.outlineStrong : Color.clear, lineWidth: 1.5)
        }
        .contentShape(Rectangle())
    }

    private var symbol: String {
        switch choice.style {
        case .unpaid, .other: return "info.circle"
        case .paid: return "banknote"
        case .compOff: return "star.fill"
        case .floater: return "square.grid.2x2"
        }
    }

    private var balanceText: String {
        if choice.isUnlimited { return "\u{221E}" }
        return choice.remaining + " " + localizer(.days) + " " + localizer(.available).lowercased()
    }

    private var consumedText: some View {
        Text(choice.consumed + " " + localizer(.days) + " " + localizer(.consumedTitle).lowercased())
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.textSecondary)
    }

    private var quotaText: some View {
        Text(localizer(.annualQuota) + ": " + choice.quota + " " + localizer(.days))
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.textSecondary)
    }
}
