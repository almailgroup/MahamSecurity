import MahamCore
import MahamFeatures
import SwiftUI

/// The attendance card of a guard and a site supervisor: today's date, the company's
/// clock, the hours worked in the current visit, where the user stands today, and the
/// check-in or check-out button.
///
/// The button starts `AttendanceFlow`, which opens the scanner at once. What stops it (no
/// profile picture, no schedule, location off, too soon, outside the site) is written on
/// the card under the button, with the way out when there is one. After the punch Home's
/// attendance is fetched again, which turns the button and starts or stops the count of
/// worked time.
struct HomeAttendanceCard: View {
    let model: HomeModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let flow: AttendanceFlow = app.attendance
        MahamCard {
            VStack(spacing: MahamSpacing.medium) {
                header
                TimelineView(.periodic(from: Date(), by: 1)) { context in
                    HomeAttendanceClock(model: model, date: context.date)
                }
                if model.showsCheckInControl {
                    MahamButton(
                        localizer(model.attendanceActionTitle),
                        systemImage: "clock",
                        size: .key,
                        role: model.isCheckedIn ? .destructive : nil,
                        isLoading: flow.isStarting
                    ) {
                        Task {
                            await flow.start()
                        }
                    }
                    if let blocker = flow.blocker {
                        AttendanceBlockerNote(flow: flow, blocker: blocker)
                    }
                }
            }
            .frame(maxWidth: .infinity)
        }
        .attendanceStart(flow)
    }

    /// The date and, once there is a record of today, the button to its details. The button
    /// sits beside the date while both fit on one line and moves under it otherwise, so its
    /// word is never broken in two.
    private var header: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.small) {
                dateLabel
                    .frame(maxWidth: .infinity, alignment: .leading)
                attendanceButton
                    .fixedSize()
            }
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                dateLabel
                    .frame(maxWidth: .infinity, alignment: .leading)
                attendanceButton
            }
        }
    }

    private var dateLabel: some View {
        HStack(spacing: MahamSpacing.small) {
            Image(systemName: "calendar")
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            Text(model.dateText(languageCode: localizer.language.code))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    @ViewBuilder
    private var attendanceButton: some View {
        if model.attendanceDetailsID != nil {
            MahamButton(localizer(HomeModel.attendanceDetailsTitle), systemImage: "calendar.badge.clock", kind: .text) {
                model.openAttendanceDetails()
            }
        }
    }
}

/// The running clock and the hours worked, redrawn every second.
private struct HomeAttendanceClock: View {
    let model: HomeModel
    let date: Date

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.medium) {
            Text(model.clockText(at: date))
                .font(MahamFont.display)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .padding(MahamSpacing.normal)
                .frame(maxWidth: .infinity)
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.medium)
                        .strokeBorder(MahamColor.outlineStrong.opacity(0.5), lineWidth: 1)
                }
                // Times read the same way in every language.
                .environment(\.layoutDirection, .leftToRight)
            HStack(spacing: MahamSpacing.small) {
                Text(localizer(.totalHours))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                Text(model.workedText(at: date))
                    .font(MahamFont.bodyStrong)
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
            }
            .accessibilityElement(children: .combine)
            if let state = model.attendanceState {
                StatusChip(localizer(state.title), tone: Self.tone(of: state))
            }
        }
    }

    private static func tone(of state: HomeModel.AttendanceState) -> StatusTone {
        switch state {
        case .notCheckedIn: return .neutral
        case .checkedIn: return .success
        case .checkedOut: return .info
        }
    }
}

/// Why the tap did not open the scanner, in red under the button, with the step that
/// fixes it when the app can take the user there.
private struct AttendanceBlockerNote: View {
    let flow: AttendanceFlow
    let blocker: AttendanceFlow.Blocker

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            NoticeBox(text: localizer(blocker.message), isError: true)
            if let step = blocker.nextStep {
                MahamButton(localizer(step.title), systemImage: Self.symbol(of: step), kind: .secondary, size: .compact) {
                    flow.takeNextStep()
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private static func symbol(of step: AttendanceFlow.NextStep) -> String {
        switch step {
        case .editProfile: return "person.crop.circle"
        case .openSettings: return "gearshape"
        }
    }
}

/// "Today Schedule": a guard's assignments of today, or a site supervisor's running
/// schedule.
struct TodayScheduleCard: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            content
                .frame(maxWidth: .infinity)
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.todaySchedule {
        case .loading:
            ProgressView()
                .frame(minHeight: 120)
                .accessibilityLabel(localizer(.loading))
        case .offline:
            SchedulePlaceholder(
                systemImage: "wifi.slash",
                title: localizer(.internetErrorTitle),
                message: localizer(.internetErrorDescription)
            )
        case .empty:
            SchedulePlaceholder(
                systemImage: "calendar.badge.exclamationmark",
                title: localizer(.noScheduleFoundForToday),
                message: nil
            )
        case .assignments(let entries, let details):
            ScheduleEntries(model: model, entries: entries, details: details)
        }
    }
}

private struct SchedulePlaceholder: View {
    let systemImage: String
    let title: String
    let message: String?

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            Image(systemName: systemImage)
                .font(.system(size: MahamIconSize.illustration))
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            Text(title)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
            if let message {
                Text(message)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .multilineTextAlignment(.center)
        .padding(.vertical, MahamSpacing.normal)
    }
}

private struct ScheduleEntries: View {
    let model: HomeModel
    let entries: [TodaySchedule.Entry]
    let details: AssignedShift?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            HStack(spacing: MahamSpacing.medium) {
                Text(localizer(.todaySchedule))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityAddTraits(.isHeader)
                if let details {
                    MahamButton(localizer(HomeModel.shiftDetailsTitle), systemImage: "info.circle", kind: .text) {
                        model.openShiftDetails(details)
                    }
                }
            }
            ForEach(entries) { (entry: TodaySchedule.Entry) in
                if entry.id != entries.first?.id {
                    MahamRowDivider()
                }
                ScheduleEntryView(entry: entry)
            }
        }
    }
}

private struct ScheduleEntryView: View {
    let entry: TodaySchedule.Entry

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            ScheduleLine(systemImage: "clock", title: localizer(entry.title), detail: entry.time)
            ScheduleLine(systemImage: "building.2", title: localizer(.site), detail: entry.siteName)
            ScheduleLine(systemImage: "mappin.and.ellipse", title: localizer(.workLocation), detail: entry.address)
            if let link = ContactLink.map(entry.mapURL) {
                ContactLinkButton(link: link)
            }
        }
    }
}

private struct ScheduleLine: View {
    let systemImage: String
    let title: String
    let detail: String

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: systemImage)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(width: 32, height: 32)
                .background(MahamColor.surfaceMuted, in: Circle())
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(detail)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}

/// The SOS alerts that are active now, above everything else on Home. Nothing is drawn
/// while there are none.
struct ActiveSOSAlertsSection: View {
    let model: HomeModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let alerts: [SOSAlert] = model.visibleAlerts
        if !alerts.isEmpty {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Label(localizer(.active) + " " + localizer(.sos), systemImage: "exclamationmark.triangle.fill")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.error)
                    .accessibilityAddTraits(.isHeader)
                ForEach(alerts) { (alert: SOSAlert) in
                    let summary: SOSAlertSummary = model.summary(of: alert, languageCode: localizer.language.code)
                    Button {
                        model.openAlert(alert)
                    } label: {
                        SOSAlertCard(
                            summary: summary,
                            imageURL: app.configuration.mediaURL(forPath: summary.senderImagePath)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}

private struct SOSAlertCard: View {
    let summary: SOSAlertSummary
    let imageURL: URL?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                AvatarView(name: senderName, imageURL: imageURL)
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(senderName)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                    if let role {
                        Text(role)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.error)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            Text(verbatim: "\u{201C}" + (summary.message ?? localizer(.emergency)) + "\u{201D}")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            if let address = summary.address {
                Label(address, systemImage: "mappin.and.ellipse")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(2)
            }
            if let time = summary.time {
                HStack(spacing: MahamSpacing.small) {
                    Label(time, systemImage: "clock")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if let age = summary.age {
                        Text(localizer(age))
                            .font(MahamFont.caption.weight(.bold))
                            .foregroundStyle(Color.white)
                            .padding(.horizontal, MahamSpacing.xMedium)
                            .padding(.vertical, MahamSpacing.xSmall)
                            .background(MahamColor.error, in: Capsule())
                    }
                }
            }
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(MahamColor.error.opacity(0.4), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
    }

    private var senderName: String {
        summary.senderName ?? localizer(.someone)
    }

    /// The employee type when the server names it, else the account type.
    private var role: String? {
        if let title = summary.roleTitle { return title }
        return summary.roleKey.map { localizer($0) }
    }
}
