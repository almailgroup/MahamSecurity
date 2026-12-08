import MahamCore
import MahamFeatures
import SwiftUI

/// "View Attendance Info": one day of one person in full. It opens on the record the list
/// had and fetches the day again behind it.
struct AttendanceDayScreen: View {
    let day: DailyAttendance

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceDayModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.viewAttendanceInfo))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeAttendanceDayModel(day: day)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            AttendanceDayContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct AttendanceDayContent: View {
    let model: AttendanceDayModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?
    @State private var map: AttendanceMapRequest?
    @State private var reminders: SelfieReminderRequest?
    @State private var photo: AttendancePhotoRequest?

    var body: some View {
        let card: AttendanceDayCard = model.card
        let visits: [AttendanceVisitRow] = model.visits
        MahamScreen {
            AttendanceDayCardView(
                card: card,
                imageURL: app.configuration.mediaURL(forPath: card.profileImagePath),
                showsListExtras: false,
                onOpen: nil,
                onMap: { map = model.map },
                onReminders: {
                    reminders = SelfieReminderRequest(rows: SelfieReminderRow.rows(for: model.day, clock: model.clock))
                }
            )
            if let action = model.finalAction {
                AttendanceDayOverview(action: action)
            }
            ForEach(Array(model.day.pendingManualEntries.enumerated()), id: \.offset) { (item: (offset: Int, element: PendingManualEntry)) in
                PendingManualEntryCard(request: item.element, onReview: { model.reviewManualEntries() })
            }
            recordsHeader
            if visits.isEmpty {
                EmptyStateView(title: localizer(.noAttendanceRecordsFound), systemImage: "calendar.badge.exclamationmark")
            } else {
                ForEach(visits) { (visit: AttendanceVisitRow) in
                    AttendanceVisitView(
                        visit: visit,
                        onPhoto: showPhoto,
                        onAnswer: { (line: AttendancePunchLine, approve: Bool) in
                            model.answer(line, approve: approve)
                        },
                        onEdit: { model.edit(visit) },
                        onDelete: { askToDelete(visit) }
                    )
                }
            }
        }
        .overlay(alignment: .top) {
            if model.isRefreshing {
                ProgressView()
                    .progressViewStyle(.linear)
                    .accessibilityLabel(localizer(.loading))
            }
        }
        .overlay {
            if model.isWorking {
                BlockingLoaderView()
            }
        }
        .mahamConfirmation($confirmation)
        .task {
            await model.appear()
        }
        .onAppear {
            Task {
                await model.reappeared()
            }
        }
        .sheet(item: $map) { (request: AttendanceMapRequest) in
            AttendanceMapSheet(request: request)
        }
        .sheet(item: $reminders) { (request: SelfieReminderRequest) in
            SelfieReminderSheet(rows: request.rows)
        }
        .fullScreenCover(item: $photo) { (request: AttendancePhotoRequest) in
            AttendancePhotoSheet(url: request.url)
        }
    }

    private var recordsHeader: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.attendanceRecordsTitle))
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
                .frame(maxWidth: .infinity, alignment: .leading)
            if model.showsAddManualEntry {
                MahamButton(localizer(.addAttendance), systemImage: "plus", kind: .secondary) {
                    model.addManualEntry()
                }
            }
        }
    }

    private func showPhoto(_ path: String) {
        guard let url = app.configuration.attendancePhotoURL(path) else { return }
        photo = AttendancePhotoRequest(url: url)
    }

    private func askToDelete(_ visit: AttendanceVisitRow) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(visit)
            }
        }
    }
}

/// "Day overview": the action that was taken on the day and where it came from.
private struct AttendanceDayOverview: View {
    let action: AttendanceDayAction

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(localizer(.attendanceDayOverview).uppercased())
                    .font(MahamFont.caption.weight(.bold))
                    .foregroundStyle(MahamColor.textSecondary)
                HStack(alignment: .center, spacing: MahamSpacing.small) {
                    Text(localizer(.attendanceFinalAction))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .trailing, spacing: MahamSpacing.xSmall) {
                        AttendanceChip(
                            text: AttendanceDayCardView.title(of: action, localizer: localizer),
                            color: action.tone.color
                        )
                        if let source = action.source {
                            Text(localizer(source).uppercased())
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(MahamColor.textSecondary)
                                .multilineTextAlignment(.trailing)
                        }
                    }
                }
            }
        }
    }
}

/// A manual change to the day that waits for the company's answer.
private struct PendingManualEntryCard: View {
    let request: PendingManualEntry
    let onReview: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let tint: Color = Color(attendanceHex: AttendanceTint.warning)
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                HStack(spacing: MahamSpacing.xSmall) {
                    Image(systemName: "hourglass")
                        .foregroundStyle(tint)
                        .accessibilityHidden(true)
                    Text(localizer(.attendanceManualRequestPending, localizer(AttendanceDayReader.title(of: request))))
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                if let name = request.requestedByName {
                    Text(localizer(.attendanceRequestedBy, name))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if request.checkInTime != nil || request.checkOutTime != nil {
                    Text(localizer(.attendanceSessionTimes, request.checkInTime ?? "--", request.checkOutTime ?? "--"))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                MahamButton(localizer(.reviewRequest), systemImage: "eye", kind: .secondary, size: .compact, action: onReview)
                    .padding(.top, MahamSpacing.xSmall)
            }
        }
    }
}

/// One visit: the check-in and the check-out, each with its selfie, its manual badge and
/// its open approval request, and beside them the buttons to correct or delete the visit.
private struct AttendanceVisitView: View {
    let visit: AttendanceVisitRow
    let onPhoto: (String) -> Void
    let onAnswer: (AttendancePunchLine, Bool) -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                AttendancePunchLineView(line: visit.checkIn, onPhoto: onPhoto, onAnswer: onAnswer)
                MahamRowDivider()
                AttendancePunchLineView(line: visit.checkOut, onPhoto: onPhoto, onAnswer: onAnswer)
                if !actions.isEmpty {
                    MahamRowDivider()
                    MahamCardActions(items: actions)
                        .padding(.top, MahamSpacing.xSmall)
                }
            }
        }
    }

    /// "Edit Attendance" and, apart from it in red, "Delete", with their words.
    private var actions: [MahamActionItem] {
        var items: [MahamActionItem] = []
        if visit.canEdit {
            items.append(MahamActionItem(id: "edit", title: localizer(.editAttendance), systemImage: "pencil", perform: onEdit))
        }
        if visit.canDelete {
            items.append(MahamActionItem(id: "delete", title: localizer(.delete), systemImage: "trash", isDestructive: true, perform: onDelete))
        }
        return items
    }
}

/// One punch of a visit, with the approval request it raised while that is still open.
private struct AttendancePunchLineView: View {
    let line: AttendancePunchLine
    let onPhoto: (String) -> Void
    let onAnswer: (AttendancePunchLine, Bool) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            punch
            if let request = line.approval {
                AttendanceApprovalBlock(
                    title: localizer(line.approvalTitle),
                    request: request,
                    canAnswer: line.canAnswerApproval,
                    onAnswer: { (approve: Bool) in onAnswer(line, approve) }
                )
            }
        }
    }

    private var punch: some View {
        let tint: Color = line.side == .checkIn ? MahamColor.success : MahamColor.error
        return HStack(alignment: .center, spacing: MahamSpacing.small) {
            Text(localizer(line.title))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(minWidth: 70, alignment: .leading)
            PunchSymbol(side: line.side)
            VStack(alignment: .leading, spacing: 2) {
                Text(line.time ?? localizer(.missing))
                    .font(MahamFont.label)
                    .monospacedDigit()
                    .foregroundStyle(tint)
                if line.isAutomatic {
                    Text(localizer(.autoCheckOutUpper))
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let path = line.selfiePath {
                AttendanceIconButton(systemImage: "photo", label: localizer(.attendancePhoto)) {
                    onPhoto(path)
                }
            }
            if let enteredBy = line.enteredBy {
                manualBadge(enteredBy)
            }
        }
    }

    /// The pencil and the short name of whoever entered the time by hand.
    private func manualBadge(_ name: String) -> some View {
        HStack(spacing: MahamSpacing.xSmall) {
            Image(systemName: "pencil")
                .accessibilityHidden(true)
            Text(name)
        }
        .font(.caption2.weight(.bold))
        .foregroundStyle(Color.white)
        .padding(.horizontal, MahamSpacing.xSmall + 2)
        .padding(.vertical, 2)
        .background(Color(attendanceHex: AttendanceTint.warning), in: Capsule())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: localizer(.manual) + ": " + name))
    }
}

/// Where a late check-in or early check-out request stands with the site and with the
/// company, and the two buttons for whoever's turn it is to answer.
private struct AttendanceApprovalBlock: View {
    let title: String
    let request: AttendanceApprovalRequest
    let canAnswer: Bool
    let onAnswer: (Bool) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                tile(title: localizer(.attendanceApprovalSiteApproval), status: request.siteStatus)
                tile(title: localizer(.attendanceApprovalCompanyApproval), status: request.companyStatus)
            }
            if canAnswer {
                // Full-width key actions, the safe one first and the red one apart below it.
                VStack(spacing: MahamSpacing.large) {
                    MahamButton(localizer(.approve), systemImage: "checkmark", size: .key) {
                        onAnswer(true)
                    }
                    MahamButton(localizer(.reject), systemImage: "xmark", kind: .secondary, size: .key, role: .destructive) {
                        onAnswer(false)
                    }
                }
                .padding(.top, MahamSpacing.small)
            }
        }
    }

    private func tile(title: String, status: AttendanceApprovalStatus?) -> some View {
        let color: Color = status.map { (status: AttendanceApprovalStatus) in Color(attendanceHex: status.colorHex) }
            ?? MahamColor.textSecondary
        let label: String = status.map { (status: AttendanceApprovalStatus) in localizer(status.label) } ?? "—"
        return VStack(alignment: .leading, spacing: 3) {
            Text(title)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            HStack(spacing: MahamSpacing.xSmall) {
                Circle()
                    .fill(color)
                    .frame(width: 7, height: 7)
                    .accessibilityHidden(true)
                Text(label)
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textPrimary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(MahamSpacing.small)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .accessibilityElement(children: .combine)
    }
}
