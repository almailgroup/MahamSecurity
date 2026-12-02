import MahamCore
import MahamFeatures
import SwiftUI

extension Localizer {
    /// Text the view model composed of catalog strings and data.
    func composed(_ text: ComposedText) -> String {
        text.resolved { (part: DisplayText) -> String in
            self.callAsFunction(part)
        }
    }
}

/// One complaint on a list, or at the top of its details: the subject with its status
/// and priority, who raised it, whom it is assigned to, the review status and the day.
struct ComplaintCardView: View {
    let card: ComplaintCard
    var details: ComplaintCardDetails?
    let onOpen: () -> Void
    let onApprove: () -> Void
    let onReply: () -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void
    var onOpenFile: ((TaskAttachment) -> Void)?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                summary
                if card.hasActions {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    // The details' files are buttons of their own, so the summary is a button only on a
    // list, where it has none.
    @ViewBuilder
    private var summary: some View {
        if card.opensDetails {
            Button(action: onOpen) {
                ComplaintCardSummary(card: card, details: nil, onOpenFile: nil)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint(localizer(.complaintDetails))
        } else {
            ComplaintCardSummary(card: card, details: details, onOpenFile: onOpenFile)
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsApprove {
            let title: LKey = card.reviewStatus == .escalated ? .reassign : .approve
            items.append(TaskActionItem(id: "approve", title: localizer(title), tint: .hex(ComplaintColors.green), perform: onApprove))
        }
        if card.showsReply {
            items.append(TaskActionItem(id: "reply", title: localizer(.reply), tint: .brand, perform: onReply))
        }
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.update), tint: .muted, perform: onEdit))
        }
        if card.showsDelete {
            items.append(TaskActionItem(id: "delete", title: localizer(.delete), tint: .danger, perform: onDelete))
        }
        return items
    }
}

/// What the details add to the card: the description, the files and the answer.
struct ComplaintCardDetails {
    let description: String
    let attachments: [TaskAttachment]
    let reply: String?
    let replyAttachments: [TaskAttachment]
}

private struct ComplaintCardSummary: View {
    let card: ComplaintCard
    let details: ComplaintCardDetails?
    let onOpenFile: ((TaskAttachment) -> Void)?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(card.subject)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            TaskBadgeRow(badges: badges)
            if let reporter = card.reporter {
                ComplaintReporterView(reporter: reporter)
            }
            if let summary = card.summary {
                Text(summary)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let details {
                ComplaintDetailSections(details: details, onOpenFile: onOpenFile ?? { (_: TaskAttachment) in })
            }
            ComplaintCardLines(card: card)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var badges: [TaskBadgeItem] {
        [
            TaskBadgeItem(id: "status", text: localizer(card.status.title), tint: card.status.tint),
            TaskBadgeItem(id: "priority", text: localizer(card.priority.title), tint: card.priority.tint),
        ]
    }
}

private struct ComplaintCardLines: View {
    let card: ComplaintCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            if let assignedTo = card.assignedTo {
                InfoRow(localizer(.assignTo), value: localizer.composed(assignedTo), systemImage: "person.badge.shield.checkmark")
            }
            InfoRow(localizer(.priority), value: localizer(card.priority.title), systemImage: "flag")
            InfoRow(
                localizer(.reviewStatus),
                value: localizer.composed(.capitalized(.key(card.reviewStatus.title))),
                systemImage: "checkmark.seal"
            )
            if !card.createdText.isEmpty {
                Text(card.createdText)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }
}

/// The person who raised a complaint: picture, name, email and mobile.
private struct ComplaintReporterView: View {
    let reporter: ComplaintReporter

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            AvatarView(name: reporter.name, imageURL: reporter.imageURL, size: 48)
            VStack(alignment: .leading, spacing: 2) {
                Text(reporter.name)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
                Text(reporter.email)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(1)
                Text(reporter.mobile)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}

/// The description, its files, the answer and the answer's files.
private struct ComplaintDetailSections: View {
    let details: ComplaintCardDetails
    let onOpenFile: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            TextBlock(title: localizer(.description), text: details.description)
            if !details.attachments.isEmpty {
                sectionTitle(localizer(.attachments, String(details.attachments.count)))
                AttachmentGrid(attachments: details.attachments, onOpen: onOpenFile)
            }
            if let reply = details.reply {
                TextBlock(title: localizer(.companyReply), text: reply)
            }
            if !details.replyAttachments.isEmpty {
                sectionTitle(localizer(.replyAttachments, String(details.replyAttachments.count)))
                AttachmentGrid(attachments: details.replyAttachments, onOpen: onOpenFile)
            }
        }
    }

    private func sectionTitle(_ text: String) -> some View {
        Text(text)
            .font(MahamFont.label)
            .foregroundStyle(MahamColor.textSecondary)
    }
}

/// A titled block of text on a muted ground.
struct TextBlock: View {
    let title: String
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .padding(MahamSpacing.medium)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        }
        .accessibilityElement(children: .combine)
    }
}

/// A stored file of a form with its place among the form's stored files, which is how
/// the form takes it out.
struct StoredFileItem: Identifiable {
    let index: Int
    let attachment: TaskAttachment

    var id: String { attachment.id }

    /// The files that can be shown; one without a path is left out but keeps the others'
    /// places.
    static func items(_ documents: [TaskDocument], configuration: AppConfiguration) -> [StoredFileItem] {
        documents.indices.compactMap { (index: Int) -> StoredFileItem? in
            guard let attachment = TaskAttachment.make(documents[index], index: index, configuration: configuration) else {
                return nil
            }
            return StoredFileItem(index: index, attachment: attachment)
        }
    }
}

/// The files field of a form: the stored files, which can be taken out, the files
/// picked now, and the button that adds more.
struct DocumentFilesField: View {
    let title: String
    let storedFiles: [StoredFileItem]
    let pickedFiles: [PickedFile]
    let onRemoveStored: (Int) -> Void
    let onRemovePicked: (PickedFile.ID) -> Void
    let onAdd: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(title) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if !storedFiles.isEmpty {
                    stored
                }
                if !pickedFiles.isEmpty {
                    PickedFilesWrap(files: pickedFiles, onRemove: onRemovePicked)
                }
                Button(action: onAdd) {
                    FieldValueLabel(text: nil, placeholder: localizer(.uploadDocuments), systemImage: "paperclip")
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var stored: some View {
        let columns: [GridItem] = [GridItem(.adaptive(minimum: 96), spacing: MahamSpacing.small, alignment: .leading)]
        return LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(storedFiles) { (item: StoredFileItem) in
                RemovableAttachmentTile(attachment: item.attachment) {
                    onRemoveStored(item.index)
                }
            }
        }
    }
}

/// A stored file of a form, with a button that takes it out.
private struct RemovableAttachmentTile: View {
    let attachment: TaskAttachment
    let onRemove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            AttachmentThumbnail(attachment: attachment, size: 76)
                .accessibilityLabel(attachment.name)
                .padding(.top, 14)
                .padding(.trailing, 14)
            Button(action: onRemove) {
                Image(systemName: "xmark.circle.fill")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(Color.white, MahamColor.error)
                    .frame(width: 28, height: 28)
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .topTrailing)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.delete) + " " + attachment.name)
        }
    }
}

/// The floating button that adds a record to a list.
struct ListAddButton: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "plus")
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.onBrand)
                .frame(width: 56, height: 56)
                .mahamGlass(in: Circle(), tint: MahamColor.brand, interactive: true)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .padding(MahamSpacing.normal)
    }
}

/// Tabs with the count of what waits in each, in one line that scrolls sideways when
/// the titles do not fit.
struct CountedTabBar<Tab: Hashable>: View {
    let tabs: [Tab]
    let selection: Tab
    let title: (Tab) -> String
    let count: (Tab) -> Int?
    let onSelect: (Tab) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(tabs, id: \.self) { (tab: Tab) in
                    tabButton(tab)
                }
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
    }

    private func tabButton(_ tab: Tab) -> some View {
        let isSelected: Bool = tab == selection
        return Button {
            onSelect(tab)
        } label: {
            HStack(spacing: MahamSpacing.xSmall) {
                Text(title(tab))
                    .font(MahamFont.label)
                    .foregroundStyle(isSelected ? MahamColor.onBrand : MahamColor.textPrimary)
                if let badge = BadgeCount.text(for: count(tab) ?? 0) {
                    CountBadge(badge)
                }
            }
            .padding(.horizontal, MahamSpacing.medium)
            .frame(minHeight: MahamSize.minimumTapTarget)
            .background(isSelected ? MahamColor.brand : MahamColor.surfaceMuted, in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
