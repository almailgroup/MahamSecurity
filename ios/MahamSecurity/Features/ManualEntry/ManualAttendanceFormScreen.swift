import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Attendance" and "Edit Attendance": a visit added to a past day by hand, or the
/// times of a visit changed, with an optional action on the day and its reason. The day's
/// other manual requests are shown first so nobody files the same thing twice.
struct ManualAttendanceFormScreen: View {
    let arguments: ManualAttendanceArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ManualAttendanceFormModel?

    var body: some View {
        Group {
            if let model {
                ManualAttendanceForm(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.purpose == .edit ? .editAttendance : .addAttendance))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeManualAttendanceFormModel(arguments: arguments)
            }
        }
    }
}

private struct ManualAttendanceForm: View {
    let model: ManualAttendanceFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var map: AttendanceMapRequest?
    @State private var reminders: SelfieReminderRequest?

    var body: some View {
        if model.canSubmit {
            content
                .safeAreaInset(edge: .bottom) {
                    BottomActionButton(
                        title: localizer(model.submitTitle),
                        systemImage: "checkmark",
                        size: .key,
                        isLoading: model.isSubmitting,
                        action: submit
                    )
                }
                .task {
                    await model.load()
                }
                .sheet(item: $map) { (request: AttendanceMapRequest) in
                    AttendanceMapSheet(request: request)
                }
                .sheet(item: $reminders) { (request: SelfieReminderRequest) in
                    SelfieReminderSheet(rows: request.rows)
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        let card: AttendanceDayCard = model.card
        return MahamScreen {
            AttendanceDayCardView(
                card: card,
                imageURL: app.configuration.mediaURL(forPath: card.profileImagePath),
                showsListExtras: false,
                onOpen: nil,
                onMap: {
                    map = AttendanceMapRequest(day: model.day, personName: model.day.person?.name, clock: model.clock)
                },
                onReminders: {
                    reminders = SelfieReminderRequest(rows: SelfieReminderRow.rows(for: model.day, clock: model.clock))
                }
            )
            if let notice = model.dayNotice {
                RequestNote(text: localizer(notice))
            }
            if !model.isEditing {
                dayRequests
            }
            if model.showsTimes {
                ManualEntryTimeFields(
                    checkIn: model.checkIn,
                    checkOut: model.checkOut,
                    clock: model.clock,
                    error: localizer.text(model.timesError),
                    onCheckIn: { (time: ShiftTime) in model.setCheckIn(time) },
                    onCheckOut: { (time: ShiftTime) in model.setCheckOut(time) }
                )
                .formField(ManualAttendanceFormModel.Field.times)
            }
            ManualAttendanceActionFields(model: model)
        }
        .formCheckFeedback(model.check)
    }

    @ViewBuilder
    private var dayRequests: some View {
        if model.isLoadingContext {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.listRow)
                .accessibilityLabel(localizer(.loading))
        } else {
            let rows: [ManualDayRequestRow] = model.dayRequests(languageCode: localizer.language.code)
            if !rows.isEmpty {
                ManualDayRequestsSection(header: nil, rows: rows, note: localizer(.manualEntryDayRequestsSubmittedNote))
            }
        }
    }

    private func submit() {
        Task {
            await model.submit()
        }
    }
}

/// "Entry Action": times alone or one of the day's actions, then a penalty's amount and
/// the reason an action needs.
private struct ManualAttendanceActionFields: View {
    let model: ManualAttendanceFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.manualEntryCardEntryAction)) {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    ForEach(model.actionChoices, id: \.self) { (action: ManualEntryAction?) in
                        RadioChoiceRow(title: localizer(ManualEntryChoice.title(of: action)), isSelected: model.action == action) {
                            model.choose(action)
                        }
                    }
                }
            }
            if model.showsScopeNote {
                RequestNote(text: localizer(.attendanceApprovalActionScopeNote))
            }
            if model.showsPenalty {
                MahamTextField(
                    localizer(.attendanceApprovalPenaltyAmountLabel) + " *",
                    text: amount,
                    prompt: localizer(.enterAmount),
                    error: localizer.text(model.amountError)
                )
                .keyboardType(.decimalPad)
                .formField(ManualAttendanceFormModel.Field.amount)
            }
            if model.showsReason {
                MahamTextArea(
                    localizer(.reason),
                    text: reason,
                    prompt: localizer(.enterNotes),
                    error: localizer.text(model.reasonError),
                    maxLength: AttendanceApprovalRules.maximumReasonLength,
                    isRequired: true
                )
                .formField(ManualAttendanceFormModel.Field.reason)
            }
        }
    }

    private var amount: Binding<String> {
        Binding(
            get: { model.amount },
            set: { (value: String) in model.amount = value }
        )
    }

    private var reason: Binding<String> {
        Binding(
            get: { model.reason },
            set: { (value: String) in model.reason = value }
        )
    }
}
