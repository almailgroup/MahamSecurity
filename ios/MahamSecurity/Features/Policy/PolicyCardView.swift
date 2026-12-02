import MahamCore
import MahamFeatures
import SwiftUI

/// What a card of the company's list may do, as the role's permissions allow.
struct PolicyCardActions {
    let showsStatus: Bool
    let showsEdit: Bool
    let showsDelete: Bool
    let onToggleStatus: () -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void

    var isEmpty: Bool { !showsStatus && !showsEdit && !showsDelete }
}

/// One policy: title, template, status, the start of its text, who sees it, when it was
/// made and for which roles. Tapping it opens the policy in full; the company's list adds
/// its actions underneath.
struct PolicyCardView: View {
    let card: PolicyCard
    var actions: PolicyCardActions? = nil
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Button(action: onOpen) {
                    summary
                        .padding(MahamSpacing.normal)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                if let actions, !actions.isEmpty {
                    MahamRowDivider()
                    PolicyActionRow(isActive: card.isActive, actions: actions)
                }
            }
        }
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            header
            if let text = card.text {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(localizer(.description))
                        .font(MahamFont.caption.weight(.semibold))
                        .foregroundStyle(MahamColor.textSecondary)
                    RichTextView(document: text, lineLimit: 6)
                }
            }
            PolicyFactsBox(
                audience: card.audience,
                createdText: card.createdText,
                templateTitle: nil,
                isActive: nil,
                roleNames: card.roleNames
            )
        }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: "doc.text")
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.brand)
                .frame(width: MahamSize.avatarSmall, height: MahamSize.avatarSmall)
                .background(MahamColor.surfaceMuted, in: Circle())
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(card.title)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
                if let template = card.templateTitle {
                    Text(localizer(.template) + ": " + template)
                        .font(MahamFont.caption.weight(.medium))
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            PolicyStatusChip(isActive: card.isActive)
        }
    }
}

/// "Active" in green or "Inactive" in orange, as on the Flutter card.
struct PolicyStatusChip: View {
    let isActive: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        StatusChip(localizer(isActive ? .active : .inActive), tone: isActive ? .success : .inProgress)
    }
}

/// The facts of a policy in a quiet box: who sees it, when it was made, and where given,
/// its template, its status and its roles.
struct PolicyFactsBox: View {
    let audience: PolicyAudience?
    let createdText: String
    let templateTitle: String?
    let isActive: Bool?
    let roleNames: [String]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.visibleTo), value: audience.map { (value: PolicyAudience) in localizer(value.title) } ?? "-")
            InfoRow(localizer(.createdAt), value: createdText)
            if let templateTitle {
                InfoRow(localizer(.template), value: templateTitle)
            }
            if let isActive {
                HStack(spacing: MahamSpacing.small) {
                    Text(localizer(.status) + ":")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                    PolicyStatusChip(isActive: isActive)
                }
            }
            if !roleNames.isEmpty {
                InfoRow(localizer(.roles), value: rolesText)
            }
        }
        .padding(MahamSpacing.small)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }

    /// The server sends `all` for every role.
    private var rolesText: String {
        roleNames.map { (name: String) -> String in
            name.lowercased() == PolicyFormModel.allRolesID ? localizer(.all) : name
        }
        .joined(separator: ", ")
    }
}

/// Switch on or off, edit and delete, in a row; in a column when the text is too large
/// for a row.
private struct PolicyActionRow: View {
    let isActive: Bool
    let actions: PolicyCardActions

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 0) {
                buttons
            }
            VStack(spacing: 0) {
                buttons
            }
        }
    }

    @ViewBuilder
    private var buttons: some View {
        if actions.showsStatus {
            actionButton(
                localizer(isActive ? .inactive : .active),
                systemImage: isActive ? "pause.circle" : "checkmark.circle",
                color: isActive ? MahamColor.error : MahamColor.success,
                action: actions.onToggleStatus
            )
        }
        if actions.showsEdit {
            actionButton(localizer(.edit), systemImage: "pencil", color: MahamColor.brand, action: actions.onEdit)
        }
        if actions.showsDelete {
            actionButton(localizer(.delete), systemImage: "trash", color: MahamColor.error, action: actions.onDelete)
        }
    }

    private func actionButton(_ title: String, systemImage: String, color: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: systemImage)
                .font(MahamFont.label)
                .foregroundStyle(color)
                .lineLimit(1)
                .frame(maxWidth: .infinity)
                .frame(minHeight: MahamSize.minimumTapTarget)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
