import MahamCore
import MahamFeatures
import SwiftUI

/// One late check-in or early check-out request: who, which kind, the scheduled and the
/// actual time, the two steps, how a rejection ended, and the actions whose turn it is.
struct AttendanceApprovalCardView: View {
    let card: AttendanceApprovalCard
    let imageURL: URL?
    /// Nil on the request's own screen, where the card is plain.
    let onOpen: (() -> Void)?
    var onApprove: () -> Void = {}
    var onReject: () -> Void = {}
    var onRevoke: () -> Void = {}

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                opening {
                    AttendanceApprovalCardSummary(card: card, imageURL: imageURL)
                }
                ApprovalStepLines(site: card.siteStatus, company: card.companyStatus)
                if let ownership = card.ownership {
                    TaskBadge(text: localizer(ownership.title), tint: ownership.tint)
                }
                if let outcome = card.outcome {
                    ApprovalOutcomeLines(outcome: outcome)
                }
                if onOpen != nil, !actions.isEmpty {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    @ViewBuilder
    private func opening<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        let built: Content = content()
        if let onOpen {
            Button(action: onOpen) {
                built
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint(localizer(.attendanceApprovalRequestDetails))
        } else {
            built
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.canRevoke {
            items.append(TaskActionItem(id: "revoke", title: localizer(.approvalRevokeCurrentFinal), tint: .danger, perform: onRevoke))
        }
        if card.canAnswer {
            items.append(TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true, perform: onReject))
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), isKey: true, perform: onApprove))
        }
        return items
    }
}

/// The person, the kind of request, and its times.
private struct AttendanceApprovalCardSummary: View {
    let card: AttendanceApprovalCard
    let imageURL: URL?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            RequestPersonHeader(name: card.employeeName, email: card.email, imageURL: imageURL, badge: nil)
            badges
            if let day = card.day {
                InfoRow(localizer(.date), value: day)
            }
            if let grace = card.grace {
                InfoRow(localizer(.attendanceApprovalGracePeriod), value: localizer(.attendanceApprovalGracePeriodMinutes, grace))
            }
            MahamRowDivider()
            times
            if let deviation = card.deviation {
                Text(localizer(deviation))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.errorText)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var badges: some View {
        HStack(spacing: MahamSpacing.small) {
            TaskBadge(text: localizer(card.type), tint: .brand)
            ForEach(card.entryBadges, id: \.self) { (badge: LKey) in
                TaskBadge(text: localizer(badge), tint: .muted)
            }
        }
    }

    /// Scheduled on the leading side, actual on the trailing side; stacked when the text
    /// is too large for both on one line.
    private var times: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                timeColumn(localizer(.attendanceApprovalScheduled), card.scheduledTime, card.scheduledDay, alignment: .leading)
                Spacer(minLength: MahamSpacing.small)
                timeColumn(localizer(.attendanceApprovalActual), card.actualTime, card.actualDay, alignment: .trailing)
            }
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                timeColumn(localizer(.attendanceApprovalScheduled), card.scheduledTime, card.scheduledDay, alignment: .leading)
                timeColumn(localizer(.attendanceApprovalActual), card.actualTime, card.actualDay, alignment: .leading)
            }
        }
    }

    private func timeColumn(_ title: String, _ time: String, _ day: String, alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 2) {
            Text(title)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            Text(time)
                .font(MahamFont.bodyStrong)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
            Text(day)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .accessibilityElement(children: .combine)
    }
}

/// How a rejected request ended: the action on the day, a penalty's amount and the reason.
private struct ApprovalOutcomeLines: View {
    let outcome: ApprovalOutcome

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            if let action = outcome.action {
                InfoRow(localizer(.attendanceApprovalRejectionAction), value: localizer(action))
            }
            if let amount = outcome.penaltyAmount {
                InfoRow(localizer(.attendanceApprovalPenaltyAmountLabel), value: amount)
            }
            if let reason = outcome.reason {
                InfoRow(localizer(.reason), value: reason)
            }
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }
}
