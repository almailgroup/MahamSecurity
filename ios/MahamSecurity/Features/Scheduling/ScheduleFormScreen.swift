import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Schedule" and "Update Schedule": who works, at which site, in which shift, between
/// which days, with which of the site's instructions.
struct ScheduleFormScreen: View {
    let arguments: ScheduleFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ScheduleFormModel?

    var body: some View {
        Group {
            if let model {
                ScheduleFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .updateSchedule : .addSchedule))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeScheduleFormModel(arguments: arguments)
            }
        }
    }
}

private struct ScheduleFormContent: View {
    let model: ScheduleFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                ScheduleForm(model: model)
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct ScheduleForm: View {
    let model: ScheduleFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                if !model.missingPrerequisites.isEmpty {
                    AccountPrerequisiteBanner(
                        intro: model.prerequisiteIntro,
                        items: model.missingPrerequisites,
                        footer: model.prerequisiteFooter
                    )
                }
                workforceField
                personField
                    .formField(ScheduleFormField.person)
                siteField
                    .formField(ScheduleFormField.site)
                shiftField
                    .formField(ScheduleFormField.shift)
                instructionsField
                fromDateField
                    .formField(ScheduleFormField.fromDate)
                toDateField
                    .formField(ScheduleFormField.toDate)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(
                title: localizer(model.saveTitle),
                systemImage: "checkmark",
                isLoading: model.isSaving,
                isEnabled: model.isSaveAvailable
            ) {
                Task {
                    await model.save()
                }
            }
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
    }

    /// "Assignee Type": an employee or a site supervisor.
    private var workforceField: some View {
        LabeledField(localizer(.assigneeType)) {
            if model.canChoosePerson {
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
            } else {
                FieldValueLabel(text: localizer(model.workforce.personTitle), placeholder: "", isEnabled: false)
            }
        }
    }

    private var personField: some View {
        ChoiceField(
            label: localizer(model.workforce.personTitle),
            listTitle: localizer(model.workforce == .siteSupervisors ? .siteSupervisor : .employeeListTitle),
            value: model.personTitle,
            placeholder: localizer(model.workforce.personHint),
            options: model.personChoices.map { (person: SchedulePerson) in OptionChoice(id: person.id, label: person.label) },
            selectedID: model.personID,
            emptyTitle: localizer(.noDataFound),
            isEnabled: model.canChoosePerson,
            error: localizer.text(model.personError)
        ) { (id: String) in
            Task {
                await model.selectPerson(id: id)
            }
        }
    }

    private var siteField: some View {
        ChoiceField(
            label: localizer(.site),
            listTitle: localizer(.selectSite),
            value: model.siteTitle,
            placeholder: localizer(.selectSite),
            options: model.activeSites.map { (site: EmployeeSiteOption) in OptionChoice(id: site.id, label: site.label) },
            selectedID: model.siteID,
            emptyTitle: localizer(.noSiteAvailable),
            error: localizer.text(model.siteError)
        ) { (id: String) in
            Task {
                await model.selectSite(id: id)
            }
        }
    }

    private var shiftField: some View {
        ChoiceField(
            label: localizer(.shift),
            listTitle: localizer(.selectShift),
            value: model.shiftTitle,
            placeholder: localizer(.selectShift),
            options: model.shiftChoices.map { (choice: ScheduleChoice) in OptionChoice(id: choice.id, label: choice.label) },
            selectedID: model.shiftID,
            emptyTitle: localizer(model.shiftEmptyText),
            isEnabled: model.canChooseShift,
            error: localizer.text(model.shiftError),
            hint: siteFirstHint,
            isFixed: model.isShiftFixed
        ) { (id: String) in
            model.selectShift(id: id)
        }
    }

    private var instructionsField: some View {
        MultiChoiceField(
            label: localizer(.instruction),
            listTitle: localizer(.instructionList),
            value: model.instructionsTitle,
            placeholder: localizer(.pleaseSelectInstruction),
            options: model.instructionChoices.map { (choice: ScheduleChoice) in OptionChoice(id: choice.id, label: choice.label) },
            selectedIDs: model.instructionIDs,
            emptyTitle: localizer(.noDataFound),
            isEnabled: model.canChooseInstructions,
            hint: siteFirstHint
        ) { (ids: [String]) in
            model.setInstructions(ids)
        }
    }

    /// "Please select site first" under the locked shift and instruction fields.
    private var siteFirstHint: String? {
        guard let key: LKey = model.siteFirstHint else { return nil }
        return localizer(key)
    }

    /// Once the schedule has started its first day stays; a tap says so.
    @ViewBuilder
    private var fromDateField: some View {
        if model.canChooseFromDate {
            EmployeeDateField(
                title: localizer(.selectFromDate),
                label: localizer(.from),
                date: model.fromDate,
                range: model.fromRange,
                suggested: model.fromRange.lowerBound,
                clock: model.clock,
                error: localizer.text(model.fromDateError)
            ) { (date: Date?) in
                model.setFromDate(date)
            }
        } else {
            LabeledField(localizer(.from)) {
                Button {
                    messages.show(.key(.dateNotChangeText, [localizer(.schedule).lowercased()]), kind: .error)
                } label: {
                    FieldValueLabel(text: model.fromDay, placeholder: localizer(.selectFromDate), systemImage: "calendar")
                }
                .buttonStyle(.plain)
                .accessibilityLabel(localizer(.from))
                .accessibilityValue(model.fromDay ?? "")
            }
        }
    }

    /// The last day is chosen after the first.
    @ViewBuilder
    private var toDateField: some View {
        if model.canChooseToDate {
            EmployeeDateField(
                title: localizer(.selectToDate),
                label: localizer(.toDate),
                date: model.toDate,
                range: model.toRange,
                suggested: model.toRange.lowerBound,
                clock: model.clock,
                error: localizer.text(model.toDateError)
            ) { (date: Date?) in
                model.setToDate(date)
            }
        } else {
            ChoiceField(
                label: localizer(.toDate),
                listTitle: localizer(.toDate),
                value: nil,
                placeholder: localizer(.selectToDate),
                options: [],
                selectedID: nil,
                emptyTitle: localizer(.noDataFound),
                blockedMessage: .pleaseSelectFromDateFirst,
                error: localizer.text(model.toDateError)
            ) { (_: String) in }
        }
    }
}
