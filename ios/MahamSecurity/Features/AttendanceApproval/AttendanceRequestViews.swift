import MahamCore
import MahamFeatures
import SwiftUI

/// The person a request is about: the photo, the name and the email, with a badge.
struct RequestPersonHeader: View {
    let name: String?
    let email: String?
    let imageURL: URL?
    let badge: RequestBadge?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            AvatarView(name: name ?? "", imageURL: imageURL)
            VStack(alignment: .leading, spacing: 2) {
                Text(name ?? localizer(.unknownGuard))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let email {
                    Text(email)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            if let badge {
                TaskBadge(text: localizer(badge.title), tint: badge.tint)
            }
        }
    }
}

/// The site supervisor's step and the company's step of a request.
struct ApprovalStepLines: View {
    let site: RequestBadge
    let company: RequestBadge

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            line(localizer(.attendanceApprovalSiteApproval), site)
            line(localizer(.attendanceApprovalCompanyApproval), company)
        }
    }

    private func line(_ title: String, _ badge: RequestBadge) -> some View {
        HStack(spacing: MahamSpacing.small) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
            TaskBadge(text: localizer(badge.title), tint: badge.tint)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A short explanation set on a muted ground, such as what an answer also reaches.
struct RequestNote: View {
    let text: String
    var systemImage: String = "info.circle"

    var body: some View {
        Label(text, systemImage: systemImage)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
            .padding(MahamSpacing.medium)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }
}

/// A heading of a part of a request's screen.
struct RequestSectionTitle: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.bodyStrong)
            .foregroundStyle(MahamColor.textPrimary)
            .accessibilityAddTraits(.isHeader)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// "Shift context": whose shift, which day, which shift.
struct ShiftContextCard: View {
    let header: ShiftContextHeader

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(.attendanceApprovalShiftContext))
                    .font(MahamFont.caption.weight(.bold))
                    .foregroundStyle(MahamColor.textSecondary)
                InfoRow(localizer(.employee), value: header.employee)
                InfoRow(localizer(.date), value: header.day)
                InfoRow(localizer(.shift), value: header.shift)
            }
        }
    }
}

/// The other actions taken on the request's shift, each as a block of lines.
struct ExistingActionsList: View {
    let rows: [SelfieExistingActionRow]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            RequestSectionTitle(text: localizer(.attendanceApprovalExistingActionsCount, String(rows.count)))
            if rows.isEmpty {
                Text(localizer(.attendanceApprovalNoExistingActionsFound))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            } else {
                RequestNote(text: localizer(.attendanceApprovalExistingActionsWarning), systemImage: "exclamationmark.triangle")
                ForEach(rows) { (row: SelfieExistingActionRow) in
                    SelfieExistingActionView(row: row)
                }
            }
        }
    }
}

// MARK: - History

/// "This request" and "Full shift history": the request's own changes, then every request
/// of the shift that recorded one, the current request's opened.
struct ApprovalHistorySection: View {
    let requestLines: [ApprovalHistoryLine]
    let groups: [ApprovalHistoryGroupRow]
    let hasShiftHistory: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            RequestSectionTitle(text: localizer(.attendanceApprovalThisRequest))
            if requestLines.isEmpty {
                emptyText(.attendanceApprovalNoUpdatesRecorded)
            } else {
                ForEach(requestLines) { (line: ApprovalHistoryLine) in
                    MahamCard(padding: MahamSpacing.medium) {
                        ApprovalHistoryLineView(line: line)
                    }
                }
            }
            RequestSectionTitle(text: localizer(.attendanceApprovalFullShiftHistory))
                .padding(.top, MahamSpacing.small)
            if groups.isEmpty {
                emptyText(hasShiftHistory ? .attendanceApprovalNoUpdatesRecorded : .attendanceApprovalNoShiftHistory)
            } else {
                ForEach(groups) { (group: ApprovalHistoryGroupRow) in
                    ApprovalHistoryGroupView(group: group)
                }
            }
        }
    }

    private func emptyText(_ key: LKey) -> some View {
        Text(localizer(key))
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textSecondary)
    }
}

/// One request of the shift with its changes, opened and closed by its title row.
private struct ApprovalHistoryGroupView: View {
    let group: ApprovalHistoryGroupRow

    @Environment(Localizer.self) private var localizer
    @State private var isExpanded: Bool

    init(group: ApprovalHistoryGroupRow) {
        self.group = group
        _isExpanded = State(initialValue: group.isCurrent)
    }

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            DisclosureGroup(isExpanded: $isExpanded) {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    ForEach(group.lines) { (line: ApprovalHistoryLine) in
                        MahamRowDivider()
                        ApprovalHistoryLineView(line: line)
                    }
                }
                .padding(.top, MahamSpacing.small)
            } label: {
                title
            }
            .tint(MahamColor.textSecondary)
        }
    }

    private var title: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(titleText)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
            HStack(spacing: MahamSpacing.small) {
                if let status = group.status {
                    TaskBadge(text: localizer(status.title), tint: status.tint)
                }
                if group.isReplaced {
                    TaskBadge(text: localizer(.replaced), tint: .muted)
                }
            }
        }
        .frame(maxWidth: .infinity, minHeight: MahamSize.minimumTapTarget, alignment: .leading)
    }

    private var titleText: String {
        let text: String = localizer(.attendanceApprovalHistoryGroupTitle, group.number, localizer(group.type), group.updateCount)
        return text.trimmingCharacters(in: .whitespaces)
    }
}

/// One change: when, what it changed, the reason given, and who made it.
struct ApprovalHistoryLineView: View {
    let line: ApprovalHistoryLine

    @Environment(Localizer.self) private var localizer
    @Environment(\.layoutDirection) private var layoutDirection

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(line.time)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(localizer(.attendanceApprovalChange) + changeText)
                .font(MahamFont.body)
                .foregroundStyle(line.isRevoke ? MahamColor.errorText : MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            if let remark = line.remark {
                Text(remarkPrefix + remark)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text(localizer(.attendanceApprovalByLower, actorText))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var changeText: String {
        let next: String = localizer(line.change)
        guard let previous = line.previous else { return next }
        // The arrow points from the earlier action to the later one in either direction
        // of reading; the character itself is not mirrored.
        let arrow: String = layoutDirection == .rightToLeft ? "\u{2190}" : "\u{2192}"
        return localizer(previous) + " " + arrow + " " + next
    }

    private var remarkPrefix: String {
        line.isRevoke ? localizer(.revokeReason) + ": " : localizer(.attendanceApprovalRejectionReasonColon)
    }

    private var actorText: String {
        guard let role = line.actorRole else { return line.actorName }
        return line.actorName + " (" + localizer(role) + ")"
    }
}
