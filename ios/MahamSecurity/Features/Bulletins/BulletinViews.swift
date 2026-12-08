import MahamCore
import MahamFeatures
import SwiftUI

/// What a card of the company's list may do, as the role's permissions allow.
struct BulletinCardActions {
    let showsStatus: Bool
    let showsEdit: Bool
    let showsDelete: Bool
    let onToggleStatus: () -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void

    var isEmpty: Bool { !showsStatus && !showsEdit && !showsDelete }
}

/// One news item or announcement: title, status, the start of its text, who sees it, when
/// it was made, its roles, who sent it and how many files it has. Tapping it opens the item
/// in full; the company's list adds its actions underneath.
struct BulletinCardView: View {
    let card: BulletinCard
    let actions: BulletinCardActions?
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
                    BulletinActionRow(isActive: card.isActive, actions: actions)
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
            BulletinFactsBox(
                audience: card.audience,
                createdText: card.createdText,
                isActive: nil,
                authorName: actions == nil ? card.authorName : nil,
                roleNames: card.roleNames
            )
            if card.documentCount > 0 {
                Label(String(card.documentCount) + " " + localizer(.documents).lowercased(), systemImage: "paperclip")
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: "bell")
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.brand)
                .frame(width: MahamSize.avatarSmall, height: MahamSize.avatarSmall)
                .background(MahamColor.surfaceMuted, in: Circle())
                .accessibilityHidden(true)
            Text(card.title)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            PolicyStatusChip(isActive: card.isActive)
        }
    }
}

/// The facts of an item in a quiet box: who sees it, when it was made, and where given, its
/// status, who sent it and its roles.
struct BulletinFactsBox: View {
    let audience: PolicyAudience?
    let createdText: String
    let isActive: Bool?
    let authorName: String?
    let roleNames: [String]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.visibleTo), value: audience.map { (value: PolicyAudience) in localizer(value.title) } ?? "-")
            InfoRow(localizer(.createdAt), value: createdText)
            if let isActive {
                HStack(spacing: MahamSpacing.small) {
                    Text(localizer(.status) + ":")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                    PolicyStatusChip(isActive: isActive)
                }
            }
            if let authorName {
                InfoRow(localizer(.sentBy), value: authorName)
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

/// Switch on or off, edit and delete: buttons with their words, the destructive ones
/// apart below the safe ones.
private struct BulletinActionRow: View {
    let isActive: Bool
    let actions: BulletinCardActions

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCardActions(items: items)
            .padding(MahamSpacing.normal)
    }

    private var items: [MahamActionItem] {
        var items: [MahamActionItem] = []
        if actions.showsStatus {
            items.append(MahamActionItem(
                id: "status",
                title: localizer(isActive ? .inactive : .active),
                systemImage: isActive ? "pause.circle" : "checkmark.circle",
                isDestructive: isActive,
                perform: actions.onToggleStatus
            ))
        }
        if actions.showsEdit {
            items.append(MahamActionItem(id: "edit", title: localizer(.edit), systemImage: "pencil", perform: actions.onEdit))
        }
        if actions.showsDelete {
            items.append(MahamActionItem(id: "delete", title: localizer(.delete), systemImage: "trash", isDestructive: true, perform: actions.onDelete))
        }
        return items
    }
}

/// An item in full, in a sheet over its list: its facts, its title and text in each of
/// the four languages, and its files.
struct BulletinDetailsSheet: View {
    let details: BulletinDetails

    @Environment(Localizer.self) private var localizer
    @State private var language: AppLanguage = .english
    @State private var viewer: AttachmentRequest?

    var body: some View {
        MahamSheet(localizer(details.kind.detailsTitle), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                BulletinFactsBox(
                    audience: details.audience,
                    createdText: details.createdText,
                    isActive: details.isActive,
                    authorName: details.authorName,
                    roleNames: details.roleNames
                )
                MahamRowDivider()
                languageContent
                if !details.attachments.isEmpty {
                    MahamRowDivider()
                    attachments
                }
            }
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private var languageContent: some View {
        let content: PolicyDetails.Content = details.content(in: language)
        return VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.contentByLanguage))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamSegmentedPicker(localizer(.contentByLanguage), selection: $language, options: BulletinDetails.languages) { (option: AppLanguage) in
                option.tabLabel
            }
            BulletinSheetSection(title: localizer(.title)) {
                Text(content.title)
                    .font(MahamFont.body.weight(.medium))
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
            }
            BulletinSheetSection(title: localizer(.description)) {
                if let text = content.text {
                    RichTextView(document: text, language: language)
                } else {
                    Text(verbatim: "-")
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                }
            }
        }
    }

    private var attachments: some View {
        BulletinSheetSection(title: localizer(.documents)) {
            AttachmentGrid(attachments: details.attachments) { (attachment: TaskAttachment) in
                viewer = AttachmentRequest(attachment: attachment)
            }
        }
    }
}

/// A titled part of the details sheet.
private struct BulletinSheetSection<Content: View>: View {
    let title: String
    let content: Content

    init(title: String, @ViewBuilder content: () -> Content) {
        self.title = title
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The filter of the company's list: who sees the items, and their status. Nothing
/// reaches the list until "Apply".
struct BulletinFilterSheet: View {
    let kind: BulletinKind
    let canClear: Bool
    let onApply: (BulletinFilters) -> Void
    let onClear: () -> Void

    @State private var filters: BulletinFilters

    @Environment(Localizer.self) private var localizer

    init(
        kind: BulletinKind,
        filters: BulletinFilters,
        canClear: Bool,
        onApply: @escaping (BulletinFilters) -> Void,
        onClear: @escaping () -> Void
    ) {
        self.kind = kind
        self.canClear = canClear
        self.onApply = onApply
        self.onClear = onClear
        _filters = State(initialValue: filters)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(kind.filterSubtitle))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                audiencePicker
                statusPicker
                actions
            }
        }
    }

    private var audiencePicker: some View {
        LabeledField(localizer(.visibleTo)) {
            MahamMenuPicker(
                localizer(.selectVisibleTo),
                selection: $filters.audience,
                options: [PolicyAudience?.none] + PolicyAudience.formOrder.map { (audience: PolicyAudience) -> PolicyAudience? in audience }
            ) { (choice: PolicyAudience?) in
                choice.map { (audience: PolicyAudience) -> String in localizer(audience.title) } ?? localizer(.all)
            }
        }
    }

    private var statusPicker: some View {
        LabeledField(localizer(.status)) {
            MahamMenuPicker(
                localizer(.selectStatus),
                selection: $filters.status,
                options: [Int?.none] + BulletinFilters.statuses.map { (status: Int) -> Int? in status }
            ) { (choice: Int?) in
                choice.map { (status: Int) -> String in localizer(BulletinFilters.title(ofStatus: status)) } ?? localizer(.all)
            }
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.apply), systemImage: "checkmark") {
                onApply(filters)
            }
            if canClear {
                MahamButton(localizer(.clear), systemImage: "xmark", kind: .secondary, action: onClear)
            }
        }
        .padding(.top, MahamSpacing.small)
    }
}
