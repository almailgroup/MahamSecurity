import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Holiday": the day, from tomorrow on, and the holiday's title.
struct HolidayFormScreen: View {
    let arguments: HolidayFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: HolidayFormModel?

    var body: some View {
        Group {
            if let model {
                HolidayFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.addHoliday))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeHolidayFormModel(arguments: arguments)
            }
        }
    }
}

private struct HolidayFormContent: View {
    @Bindable var model: HolidayFormModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canUse {
            MahamScreen(spacing: MahamSpacing.normal) {
                EmployeeDateField(
                    title: localizer(.date),
                    label: localizer(.date),
                    date: model.day,
                    range: model.dayRange,
                    suggested: model.dayRange.lowerBound,
                    clock: model.clock,
                    error: localizer.text(model.dayError)
                ) { (day: Date?) in
                    model.setDay(day)
                }
                .formField(HolidayFormField.day)
                MahamTextField(
                    localizer(.holidayTitle),
                    text: $model.title,
                    prompt: localizer(.pleaseAddTitle),
                    error: localizer.text(model.titleError),
                    maxLength: HolidayRules.titleLimit
                )
                .textInputAutocapitalization(.words)
                .formField(HolidayFormField.title)
            }
            .scrollDismissesKeyboard(.interactively)
            .formCheckFeedback(model.check)
            .safeAreaInset(edge: .bottom) {
                MahamButton(localizer(.continueLabel), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    KeyboardControl.dismiss()
                    Task {
                        await model.save()
                    }
                }
                .disabled(!model.isSaveAvailable)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
            .overlay {
                if model.isSaving {
                    BlockingLoaderView()
                }
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}
