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

    /// The status, then the approval, history and conversation as buttons with their words.
    private var footer: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if let status = card.status {
                SupportStatusChip(status: status)
            }
            if !footerActions.isEmpty {
                MahamCardActions(items: footerActions)
            }
        }
    }

    private var footerActions: [MahamActionItem] {
        var items: [MahamActionItem] = []
        if card.canApprove {
            items.append(MahamActionItem(id: "approve", title: localizer(.approveTicket), systemImage: "checkmark.circle", perform: onApprove))
        }
        if card.showsHistory {
            items.append(MahamActionItem(id: "history", title: localizer(.ticketHistory), systemImage: "clock.arrow.circlepath", perform: onHistory))
        }
        if card.canOpenChat {
            items.append(MahamActionItem(id: "chat", title: localizer(.support), systemImage: "bubble.left.and.bubble.right", perform: onOpen))
        }
        return items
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
