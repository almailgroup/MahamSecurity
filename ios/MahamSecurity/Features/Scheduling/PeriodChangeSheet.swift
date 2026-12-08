import MahamCore
import MahamFeatures
import SwiftUI

/// "Change Period": another shift for some days, for chosen people or for one schedule.
struct PeriodChangeSheet: View {
    let arguments: PeriodChangeArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PeriodChangeModel?

    var body: some View {
        MahamSheet(localizer(.changePeriod), detents: [.large]) {
            if let model {
                PeriodChangeContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makePeriodChangeModel(arguments: arguments)
            }
        }
    }
}

private struct PeriodChangeContent: View {
    let model: PeriodChangeModel

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        Group {
            if model.canUse {
                LoadPhaseView(model.phase, retry: retry) {
                    PeriodChangeForm(model: model)
                }
            } else {
                AccessDeniedView(goBack: { dismiss() })
            }
        }
        .task {
            await model.start()
        }
        .onChange(of: model.isFinished) { _, isFinished in
            if isFinished {
                dismiss()
            }
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct PeriodChangeForm: View {
    let model: PeriodChangeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            if model.isLocked {
                Text(localizer(.changePeriodWithinHint))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            siteField
                .formField(PeriodChangeField.site)
            if model.canChooseWorkforce {
                workforceField
            }
            peopleField
                .formField(PeriodChangeField.people)
            fromDateField
                .formField(PeriodChangeField.fromDate)
            toDateField
                .formField(PeriodChangeField.toDate)
            if model.isLoadingSchedules {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            }
            if model.showsSchedulePicker {
                scheduleField
                    .formField(PeriodChangeField.schedule)
            }
            PeriodShiftSection(model: model)
                .formField(PeriodChangeField.shift)
            MahamButton(localizer(.submit), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .disabled(!model.canSubmit)
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .task(id: model.scheduleLookupKey) {
            await model.refreshOverlappingSchedules()
        }
        .task(id: model.siteID) {
            await model.loadShifts()
        }
    }

    private func error(_ field: PeriodChangeField) -> String? {
        localizer.text(model.errors[field])
    }

    private var siteField: some View {
        ChoiceField(
            label: planningRequired(localizer(.sitesManagement)),
            listTitle: localizer(.selectSiteManagement),
            value: model.siteTitle,
            placeholder: localizer(.selectSiteManagement),
            options: model.sites.map { (site: ScheduleChoice) in OptionChoice(id: site.id, label: site.label) },
            selectedID: model.siteID,
            emptyTitle: localizer(.noSiteAvailable),
            error: error(.site)
        ) { (id: String) in
            model.selectSite(id: id)
        }
    }

    private var workforceField: some View {
        LabeledField(planningRequired(localizer(.assigneeType))) {
            Menu {
                ForEach(Workforce.allCases, id: \.self) { (workforce: Workforce) in
                    Button(localizer(workforce.personTitle)) {
                        model.selectWorkforce(workforce)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(model.workforce.personTitle),
                    placeholder: localizer(.selectAssigneeType),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.assigneeType))
        }
    }

    private var peopleField: some View {
        MultiChoiceField(
            label: planningRequired(localizer(model.workforce.personTitle)),
            listTitle: localizer(model.workforce == .siteSupervisors ? .siteSupervisor : .employeeListTitle),
            value: model.peopleTitle,
            placeholder: localizer(model.workforce.personHint),
            options: model.personChoices.map { (person: ScheduleChoice) in OptionChoice(id: person.id, label: person.label) },
            selectedIDs: model.personIDs,
            emptyTitle: localizer(.noDataFound),
            isEnabled: model.canChoosePeople,
            error: error(.people)
        ) { (ids: [String]) in
            model.setPeople(ids)
        }
    }

    private var fromDateField: some View {
        EmployeeDateField(
            title: localizer(.fromDate),
            label: planningRequired(localizer(.fromDate)),
            date: model.fromDate,
            range: model.fromRange,
            suggested: model.suggestedDate(in: model.fromRange),
            clock: model.clock,
            error: error(.fromDate)
        ) { (date: Date?) in
            model.setFromDate(date)
        }
    }

    @ViewBuilder
    private var toDateField: some View {
        if model.canChooseToDate {
            EmployeeDateField(
                title: localizer(.toDate),
                label: planningRequired(localizer(.toDate)),
                date: model.toDate,
                range: model.toRange,
                suggested: model.suggestedDate(in: model.toRange),
                clock: model.clock,
                error: error(.toDate)
            ) { (date: Date?) in
                model.setToDate(date)
            }
        } else {
            ChoiceField(
                label: planningRequired(localizer(.toDate)),
                listTitle: localizer(.toDate),
                value: nil,
                placeholder: localizer(.selectToDate),
                options: [],
                selectedID: nil,
                emptyTitle: localizer(.noDataFound),
                blockedMessage: .pleaseSelectFromDateFirst,
                error: error(.toDate)
            ) { (_: String) in }
        }
    }

    private var scheduleField: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            ChoiceField(
                label: planningRequired(localizer(.selectSchedule)),
                listTitle: localizer(.selectSchedule),
                value: model.scheduleTitle,
                placeholder: localizer(.selectSchedule),
                options: model.overlappingSchedules.map { (choice: ScheduleChoice) in OptionChoice(id: choice.id, label: choice.label) },
                selectedID: model.scheduleID,
                emptyTitle: localizer(.noDataFound),
                error: error(.schedule)
            ) { (id: String) in
                model.selectSchedule(id: id)
            }
            Text(localizer(.multipleSchedulesSelectHint))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// "Shifting": one of the site's shifts, or new hours under one of the three duty types.
private struct PeriodShiftSection: View {
    let model: PeriodChangeModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(planningRequired(localizer(.shifting))) {
                MahamButtonRow {
                    modeTiles
                }
            }
            switch model.shiftMode {
            case .existing:
                existingShift
            case .new:
                newShift
            }
        }
    }

    private var modeTiles: some View {
        ForEach(ShiftPickMode.allCases) { (mode: ShiftPickMode) in
            modeTile(mode)
        }
    }

    private func modeTile(_ mode: ShiftPickMode) -> some View {
        let isSelected: Bool = model.shiftMode == mode
        return Button {
            model.selectShiftMode(mode)
        } label: {
            HStack(spacing: MahamSpacing.small) {
                MahamRowSymbol(isSelected ? "largecircle.fill.circle" : "circle", tint: isSelected ? MahamColor.brand : MahamColor.textSecondary)
                Text(localizer(mode.title))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, MahamSpacing.medium)
            .frame(maxWidth: .infinity, minHeight: MahamSize.listRow)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(isSelected ? MahamColor.brand : MahamColor.outline, lineWidth: isSelected ? 2 : 1)
            }
            .opacity(model.canChooseShift ? 1 : 0.6)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    @ViewBuilder
    private var existingShift: some View {
        if model.isLoadingShifts {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                .accessibilityLabel(localizer(.loading))
        } else {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                ChoiceField(
                    label: planningRequired(localizer(.selectShift)),
                    listTitle: localizer(.selectShift),
                    value: model.shiftTitle,
                    placeholder: localizer(.selectShift),
                    options: model.shiftChoices.map { (choice: ScheduleChoice) in OptionChoice(id: choice.id, label: choice.label) },
                    selectedID: model.shiftID,
                    emptyTitle: localizer(.noShiftsFound),
                    blockedMessage: model.canChooseShift ? nil : .pleaseSelectSiteFirst,
                    error: localizer.text(model.errors[.shift])
                ) { (id: String) in
                    model.selectShift(id: id)
                }
                // The hours come with the shift; a mistake in them shows under it.
                if model.shiftID != nil {
                    if let start = localizer.text(model.errors[.startTime]) {
                        FieldErrorText(text: start)
                    }
                    if let end = localizer.text(model.errors[.endTime]) {
                        FieldErrorText(text: end)
                    }
                }
            }
        }
    }

    private var newShift: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(planningRequired(localizer(.shiftName))) {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    if model.canChooseShift {
                        Menu {
                            ForEach(ShiftName.allCases) { (name: ShiftName) in
                                Button(localizer(name.title)) {
                                    model.selectShiftName(name)
                                }
                            }
                        } label: {
                            FieldValueLabel(
                                text: model.newShiftName.map { (name: ShiftName) in localizer(name.title) },
                                placeholder: localizer(.selectShiftName),
                                systemImage: "chevron.up.chevron.down"
                            )
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(localizer(.shiftName))
                    } else {
                        Button {
                            messages.show(.key(.pleaseSelectSiteFirst), kind: .error)
                        } label: {
                            FieldValueLabel(text: nil, placeholder: localizer(.selectShiftName), systemImage: "chevron.up.chevron.down")
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(localizer(.shiftName))
                    }
                    if let nameError = localizer.text(model.errors[.shiftName]) {
                        FieldErrorText(text: nameError)
                    }
                }
            }
            OptionalTimeField(
                label: planningRequired(localizer(.startTime)),
                time: model.startTime,
                placeholder: localizer(.selectStartTime),
                clock: model.clock,
                error: localizer.text(model.errors[.startTime])
            ) { (time: ShiftTime) in
                model.setStartTime(time)
            }
            OptionalTimeField(
                label: planningRequired(localizer(.endTime)),
                time: model.endTime,
                placeholder: localizer(.selectEndTime),
                clock: model.clock,
                error: localizer.text(model.errors[.endTime])
            ) { (time: ShiftTime) in
                model.setEndTime(time)
            }
        }
    }
}
