import MahamCore
import MahamFeatures
import SwiftUI

/// One manual entry request: who, its status, the day and when it was asked, the shift and
/// the visit it is about, what it does to the day, and the actions whose turn it is.
struct ManualEntryCardView: View {
    let card: ManualEntryCard
    let imageURL: URL?
    /// Nil on the request's own screen, where the card is plain.
    let onOpen: (() -> Void)?
    var onApprove: () -> Void = {}
    var onReject: () -> Void = {}
    var onCancel: () -> Void = {}
    var onRevoke: () -> Void = {}

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                opening {
                    ManualEntryCardSummary(card: card, imageURL: imageURL)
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
            .accessibilityHint(localizer(.requestDetails))
        } else {
            built
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.canRevoke {
            items.append(TaskActionItem(id: "revoke", title: localizer(.approvalRevokeCurrentFinal), tint: .danger, perform: onRevoke))
        }
        if card.canCancel {
            items.append(TaskActionItem(id: "cancel", title: localizer(.cancel), tint: .danger, isKey: true, perform: onCancel))
        }
        if card.canAnswer {
            items.append(TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, isKey: true, perform: onReject))
            items.append(TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), isKey: true, perform: onApprove))
        }
        return items
    }
}

/// The person with the request's status, then its facts as labelled lines.
private struct ManualEntryCardSummary: View {
    let card: ManualEntryCard
    let imageURL: URL?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            RequestPersonHeader(name: card.employeeName, email: card.email, imageURL: imageURL, badge: nil)
            badges
            MahamRowDivider()
            if let siteName = card.siteName {
                InfoRow(localizer(.sitesManagement), value: siteName)
            }
            InfoRow(localizer(.manualEntryCardDate), value: card.day)
            InfoRow(localizer(.manualEntryCardRequestTime), value: card.requestedAt)
            InfoRow(localizer(.manualEntryCardShiftTime), value: card.shift)
            InfoRow(localizer(.manualEntryCardSessionTime), value: sessionText)
            InfoRow(localizer(.manualEntryCardEntryAction), value: ManualEntryText.action(localizer(card.action), times: card.actionTimes))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var badges: some View {
        HStack(spacing: MahamSpacing.small) {
            TaskBadge(text: localizer(card.status.title), tint: card.status.tint)
            if let ownership = card.ownership {
                TaskBadge(text: localizer(ownership.title), tint: ownership.tint)
            }
        }
    }

    private var sessionText: String {
        switch card.session {
        case .none:
            return "\u{2014}"
        case .times(let text):
            return text
        case .withoutCheckOut(let checkIn):
            return checkIn + " - " + localizer(.missing)
        }
    }
}

/// How the manual entry screens join an action and its times.
enum ManualEntryText {
    /// "Deduct penalty from salary (KWD 5) · 08:00 - 16:00", as Flutter writes it.
    nonisolated static func action(_ action: String, times: String?) -> String {
        guard let times, !times.isEmpty else { return action }
        return action + " \u{00B7} " + times
    }
}
