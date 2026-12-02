import MahamCore
import MahamFeatures
import SwiftUI

/// One ticket in a list: subject, message, date, and for the company side and site
/// supervisors the number, the assignee, the review and the creator; under them the
/// approval, history and conversation buttons and the status.
struct SupportTicketCardView: View {
    let card: SupportTicketCard
    let onOpen: () -> Void
    let onApprove: () -> Void
    let onHistory: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onOpen) {
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    texts
                    details
                    footer
                }
            }
        }
        .buttonStyle(.plain)
        .padding(.horizontal, MahamSpacing.normal)
    }

    private var texts: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(card.subject)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(1)
            Text(card.message)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(4)
                .multilineTextAlignment(.leading)
        }
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(card.date)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            if let number = card.ticketNo {
                SupportLabeledValue(label: localizer(.ticketNo), value: number)
            }
            if let assignee = card.assignedTo {
                SupportLabeledValue(label: localizer(.assignedToLabel), value: localizer.composed(assignee))
            }
            if let review = card.reviewStatus {
                SupportLabeledValue(label: localizer(.reviewStatus), value: localizer(review.title), tone: review.tone)
            }
            if let createdBy = card.createdByLabel {
                if let name = card.createdByName {
                    SupportLabeledValue(label: localizer.composed(createdBy), value: name)
                } else {
                    Text(localizer.composed(createdBy))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textPrimary)
                }
            }
        }
    }

    private var footer: some View {
        HStack(spacing: MahamSpacing.small) {
            Spacer(minLength: 0)
            if card.canApprove {
                SupportIconButton(systemImage: "checkmark.circle", tint: MahamColor.success, label: localizer(.approveTicket), action: onApprove)
            }
            if card.showsHistory {
                SupportIconButton(systemImage: "clock.arrow.circlepath", tint: MahamColor.textPrimary, label: localizer(.ticketHistory), action: onHistory)
            }
            if card.canOpenChat {
                SupportIconButton(systemImage: "bubble.left.and.bubble.right", tint: MahamColor.brand, label: localizer(.support), action: onOpen)
            }
            if let status = card.status {
                SupportStatusChip(status: status)
            }
        }
    }
}

/// "Label : value" on a card.
private struct SupportLabeledValue: View {
    let label: String
    let value: String
    var tone: StatusTone?

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.xSmall) {
            Text(label + " :")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.label)
                .fontWeight(tone == nil ? .medium : .bold)
                .foregroundStyle(tone?.color ?? MahamColor.textPrimary)
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// A square button with a tinted background, as on the Flutter card.
private struct SupportIconButton: View {
    let systemImage: String
    let tint: Color
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemImage)
                .font(MahamFont.body)
                .foregroundStyle(tint)
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                .background(tint.opacity(0.12), in: RoundedRectangle.mahamRounded(MahamRadius.small))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// A ticket's status: pending in amber, responded in green, closed in red.
struct SupportStatusChip: View {
    let status: SupportTicketStatus

    @Environment(Localizer.self) private var localizer

    var body: some View {
        StatusChip(localizer(status.title), tone: status.tone)
    }
}

extension SupportTicketStatus {
    var tone: StatusTone {
        switch self {
        case .pending: return .pending
        case .responded: return .success
        case .closed: return .danger
        }
    }
}

extension SupportTicketReviewStatus {
    /// The Flutter colours: amber, green, red.
    var tone: StatusTone {
        switch self {
        case .pendingReview: return .pending
        case .approved: return .success
        case .escalated: return .danger
        }
    }
}
