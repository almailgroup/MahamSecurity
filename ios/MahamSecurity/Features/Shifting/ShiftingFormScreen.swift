import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Shifting" and "Edit Shifting": the site, the duty type and the hours of a shift.
struct ShiftingFormScreen: View {
    let arguments: ShiftingFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ShiftingFormModel?

    var body: some View {
        Group {
            if let model {
                ShiftingFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editShifting : .addShifting))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeShiftingFormModel(arguments: arguments)
            }
        }
    }
}

private struct ShiftingFormContent: View {
    let model: ShiftingFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                ShiftingForm(model: model)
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

private struct ShiftingForm: View {
    let model: ShiftingFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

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
                siteField
                    .formField(ShiftingFormField.site)
                nameField
                    .formField(ShiftingFormField.name)
                OptionalTimeField(
                    label: localizer(.fromTime),
                    time: model.fromTime,
                    placeholder: localizer(.fromTime),
                    clock: app.session.companyClock(),
                    error: localizer.text(model.error(for: .fromTime))
                ) { (time: ShiftTime) in
                    model.setFromTime(time)
                }
                .formField(ShiftingFormField.fromTime)
                OptionalTimeField(
                    label: localizer(.toTime),
                    time: model.toTime,
                    placeholder: localizer(.toTime),
                    clock: app.session.companyClock(),
                    isEnabled: model.canChooseToTime,
                    error: localizer.text(model.error(for: .toTime))
                ) { (time: ShiftTime) in
                    model.setToTime(time)
                }
                .formField(ShiftingFormField.toTime)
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

    private var siteField: some View {
        ChoiceField(
            label: localizer(.site),
            listTitle: localizer(.selectSite),
            value: model.siteTitle,
            placeholder: localizer(.selectSite),
            options: model.activeSites.map { (site: EmployeeSiteOption) in OptionChoice(id: site.id, label: site.label) },
            selectedID: model.siteID,
            emptyTitle: localizer(.noSiteAvailable),
            isEnabled: model.canChooseSite,
            error: localizer.text(model.error(for: .site))
        ) { (id: String) in
            model.selectSite(id: id)
        }
    }

    /// A shift with hours of its own keeps the name the server gave it.
    @ViewBuilder
    private var nameField: some View {
        LabeledField(localizer(.dutyType), error: localizer.text(model.error(for: .name))) {
            if let kept = model.keptName {
                FieldValueLabel(text: kept, placeholder: localizer(.selectDutyType), isEnabled: false)
            } else {
                Menu {
                    ForEach(ShiftName.allCases) { (name: ShiftName) in
                        Button(localizer(name.title)) {
                            model.selectShiftName(name)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: model.shiftName.map { (name: ShiftName) in localizer(name.title) },
                        placeholder: localizer(.selectDutyType),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(localizer(.dutyType))
            }
        }
    }
}
