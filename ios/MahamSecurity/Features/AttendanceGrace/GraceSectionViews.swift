import MahamCore
import MahamFeatures
import SwiftUI

/// The scrolling frame of each part of the grace screen: lazy, so that a list's rows load
/// their next page only as they come into view, with pull to refresh.
struct GraceScroll<Content: View>: View {
    private let onRefresh: @MainActor () async -> Void
    private let content: Content

    init(onRefresh: @escaping @MainActor () async -> Void, @ViewBuilder content: () -> Content) {
        self.onRefresh = onRefresh
        self.content = content()
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: MahamSpacing.medium) {
                content
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .refreshable {
            await runDetached(onRefresh)
        }
    }
}

/// Employees or site supervisors, how the rules cascade, and what this workforce's rules
/// mean: the top of every part.
struct GraceWorkforceHeader: View {
    let model: AttendanceGraceSettingsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            MahamSegmentedPicker(
                localizer(.appliesTo),
                selection: workforce,
                options: AttendanceGraceSettingsModel.workforces
            ) { (choice: GraceWorkforce) in
                localizer(choice.title)
            }
            StatusChip(localizer(.graceCascadeBadge), tone: .info, systemImage: "arrow.down.right")
                .frame(maxWidth: .infinity, alignment: .trailing)
            GraceInfoNote(text: localizer(model.banner))
        }
    }

    private var workforce: Binding<GraceWorkforce> {
        Binding(
            get: { model.workforce },
            set: { (chosen: GraceWorkforce) in
                Task { await model.selectWorkforce(chosen) }
            }
        )
    }
}

/// A note with an information symbol.
struct GraceInfoNote: View {
    let text: String
    var isHighlighted: Bool = false

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            Image(systemName: "info.circle")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.brandText)
                .accessibilityHidden(true)
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(fill, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(isHighlighted ? MahamColor.brand.opacity(0.35) : MahamColor.outline, lineWidth: 1)
        }
    }

    private var fill: Color {
        isHighlighted ? MahamColor.brand.opacity(0.12) : MahamColor.surface
    }
}

/// The title and explanation of a part.
struct GraceHeading: View {
    let title: String
    let description: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(description)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
    }
}

// MARK: Company

struct GraceCompanySection: View {
    let model: AttendanceGraceSettingsModel

    var body: some View {
        GraceScroll(onRefresh: { await model.refreshVisibleSection() }) {
            GraceWorkforceHeader(model: model)
            content
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.companyPhase {
        case .idle, .loading:
            LoadingStateView()
                .padding(.top, MahamSpacing.xLarge)
        case .failed(let summary):
            ErrorStateView(summary) {
                Task { await model.loadBaseline() }
            }
        case .loaded:
            GraceCompanySummaryView(summary: model.companySummary)
        }
    }
}

private struct GraceCompanySummaryView: View {
    let summary: GraceCompanySummary

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            GraceHeading(title: localizer(summary.title), description: localizer(summary.description))
            if summary.showsFallbackNote {
                GraceInfoNote(text: localizer(.graceFallbackNote), isHighlighted: true)
            }
            GraceMetricTile(
                label: localizer(.graceLateLabel),
                minutes: summary.lateMinutes,
                hint: localizer(.graceLateHint)
            )
            GraceMetricTile(
                label: localizer(.graceEarlyLabel),
                minutes: summary.earlyMinutes,
                hint: localizer(.graceEarlyHint)
            )
        }
    }
}

/// One allowance of the company default in large figures.
private struct GraceMetricTile: View {
    let label: String
    let minutes: Int
    let hint: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(label)
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                    value
                    Text(hint)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "clock")
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.brandText)
                    .accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var value: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.xSmall) {
                figure
                unit
            }
            VStack(alignment: .leading, spacing: 0) {
                figure
                unit
            }
        }
    }

    private var figure: some View {
        Text(String(minutes))
            .font(MahamFont.display)
            .monospacedDigit()
            .foregroundStyle(MahamColor.textPrimary)
    }

    private var unit: some View {
        Text(localizer(.graceMinutesUnit))
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textSecondary)
    }
}

// MARK: Lists

/// A list part: the heading, its search field, and the rows a page at a time.
struct GracePagedSection<Item: Identifiable & Sendable, Row: View>: View where Item.ID: Sendable {
    private let model: AttendanceGraceSettingsModel
    private let list: PagedList<Item>
    private let header: GraceListHeader
    private let searchText: Binding<String>
    private let empty: GraceEmptyState
    private let onEmptyAction: (() -> Void)?
    private let row: (Item) -> Row

    @Environment(Localizer.self) private var localizer

    init(
        model: AttendanceGraceSettingsModel,
        list: PagedList<Item>,
        header: GraceListHeader,
        searchText: Binding<String>,
        empty: GraceEmptyState,
        onEmptyAction: (() -> Void)?,
        @ViewBuilder row: @escaping (Item) -> Row
    ) {
        self.model = model
        self.list = list
        self.header = header
        self.searchText = searchText
        self.empty = empty
        self.onEmptyAction = onEmptyAction
        self.row = row
    }

    var body: some View {
        GraceScroll(onRefresh: { await model.refreshVisibleSection() }) {
            GraceWorkforceHeader(model: model)
            GraceHeading(title: localizer(header.title), description: localizer(header.description))
            MahamTextField(
                localizer(.search),
                text: searchText,
                prompt: localizer(header.searchPrompt),
                systemImage: "magnifyingglass"
            )
            .submitLabel(.search)
            .autocorrectionDisabled()
            content
        }
    }

    @ViewBuilder
    private var content: some View {
        switch list.phase {
        case .idle, .loading:
            LoadingStateView()
                .padding(.top, MahamSpacing.xLarge)
        case .failed(let summary):
            ErrorStateView(summary) {
                Task { await list.reload() }
            }
        case .loaded:
            if list.items.isEmpty {
                emptyView
            } else {
                rows
                footer
            }
        }
    }

    private var emptyView: some View {
        EmptyStateView(
            title: localizer(empty.title),
            message: empty.message.map { (key: LKey) in localizer(key) },
            systemImage: "tray",
            actionTitle: onEmptyAction == nil ? nil : empty.actionTitle.map { (key: LKey) in localizer(key) },
            action: onEmptyAction
        )
        .disabled(!model.canUpdate && empty.actionTitle != nil)
        .padding(.top, MahamSpacing.large)
    }

    private var rows: some View {
        ForEach(list.items) { (item: Item) in
            row(item)
                .onAppear {
                    Task { await list.rowAppeared(item) }
                }
        }
    }

    @ViewBuilder
    private var footer: some View {
        if list.isLoadingMore {
            ProgressView()
                .frame(maxWidth: .infinity)
                .padding(MahamSpacing.normal)
                .accessibilityLabel(localizer(.loading))
        } else if let failure = list.loadMoreFailure {
            VStack(spacing: MahamSpacing.small) {
                Text(localizer(failure))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
                MahamButton(localizer(.retry), systemImage: "arrow.clockwise", kind: .secondary) {
                    Task { await list.loadMore() }
                }
            }
            .frame(maxWidth: .infinity)
        }
    }
}

struct GraceSitesSection: View {
    let model: AttendanceGraceSettingsModel
    let onAction: (GraceCardAction, SiteGraceRow) -> Void

    var body: some View {
        GracePagedSection(
            model: model,
            list: model.sites,
            header: model.siteHeader,
            searchText: Binding(get: { model.siteSearchText }, set: { (text: String) in model.siteSearchText = text }),
            empty: model.siteEmptyState,
            onEmptyAction: nil
        ) { (site: SiteGraceRow) in
            GraceRuleCardView(card: model.card(for: site), isEnabled: model.canUpdate) { (action: GraceCardAction) in
                onAction(action, site)
            }
        }
        .task(id: model.siteSearchText) {
            await model.searchSites()
        }
    }
}

struct GracePeopleSection: View {
    let model: AttendanceGraceSettingsModel
    let onAction: (GraceCardAction, PersonGraceRow) -> Void

    var body: some View {
        GracePagedSection(
            model: model,
            list: model.people,
            header: model.personHeader,
            searchText: Binding(get: { model.personSearchText }, set: { (text: String) in model.personSearchText = text }),
            empty: model.personEmptyState,
            onEmptyAction: nil
        ) { (person: PersonGraceRow) in
            GraceRuleCardView(card: model.card(for: person), isEnabled: model.canUpdate) { (action: GraceCardAction) in
                onAction(action, person)
            }
        }
        .task(id: model.personSearchText) {
            await model.searchPeople()
        }
    }
}

struct GraceGroupsSection: View {
    let model: AttendanceGraceSettingsModel
    let onAction: (GraceCardAction, GraceGroup) -> Void
    let onCreate: () -> Void

    var body: some View {
        GracePagedSection(
            model: model,
            list: model.groups,
            header: model.groupHeader,
            searchText: Binding(get: { model.groupSearchText }, set: { (text: String) in model.groupSearchText = text }),
            empty: model.groupEmptyState,
            onEmptyAction: onCreate
        ) { (group: GraceGroup) in
            GraceGroupCardView(card: model.card(for: group), isEnabled: model.canUpdate) { (action: GraceCardAction) in
                onAction(action, group)
            }
        }
        .task(id: model.groupSearchText) {
            await model.searchGroups()
        }
    }
}

// MARK: Cards

/// Whether a card has its own rule, in words and colour.
struct GraceBadgeView: View {
    let badge: GraceBadge

    @Environment(Localizer.self) private var localizer

    var body: some View {
        StatusChip(
            localizer(badge.text),
            tone: badge.isHighlighted ? .info : .neutral,
            systemImage: badge.isHighlighted ? "pin.fill" : "arrow.turn.down.right"
        )
    }
}

/// The buttons of a card, disabled for those who may only read.
struct GraceCardActionsView: View {
    let actions: [GraceCardAction]
    let isEnabled: Bool
    let onAction: (GraceCardAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCardActions(items: items)
            .disabled(!isEnabled)
    }

    private var items: [MahamActionItem] {
        actions.map { (action: GraceCardAction) in
            MahamActionItem(
                id: action.id,
                title: localizer(action.title),
                systemImage: GraceSymbols.symbol(for: action),
                isDestructive: action.isDestructive,
                perform: { onAction(action) }
            )
        }
    }
}

/// A site or a person with the rule they get.
struct GraceRuleCardView: View {
    let card: GraceCard
    let isEnabled: Bool
    let onAction: (GraceCardAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(card.title)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                    ForEach(card.details, id: \.self) { (detail: String) in
                        Text(detail)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                GraceBadgeView(badge: card.badge)
                ForEach(card.lines.indices, id: \.self) { (index: Int) in
                    Text(localizer.composed(card.lines[index]))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                if !card.actions.isEmpty {
                    GraceCardActionsView(actions: card.actions, isEnabled: isEnabled, onAction: onAction)
                }
            }
        }
    }
}

/// A group with its members and its own rule, or that it inherits.
struct GraceGroupCardView: View {
    let card: GraceGroupCard
    let isEnabled: Bool
    let onAction: (GraceCardAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(card.title)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                    if let description = card.description {
                        Text(description)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                    Text(localizer.composed(card.members))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                if let badge = card.badge {
                    GraceBadgeView(badge: badge)
                }
                if let note = card.inheritsNote {
                    Text(localizer(note))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if !card.actions.isEmpty {
                    GraceCardActionsView(actions: card.actions, isEnabled: isEnabled, onAction: onAction)
                }
            }
        }
    }
}

// MARK: Preview

struct GracePreviewSection: View {
    let model: AttendanceGraceSettingsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        GraceScroll(onRefresh: { await model.refreshVisibleSection() }) {
            GraceWorkforceHeader(model: model)
            GraceHeading(title: localizer(.gracePreviewTitle), description: localizer(model.previewDescription))
            GracePreviewPersonField(model: model)
            MahamButton(
                localizer(model.calculateTitle),
                systemImage: "checkmark.circle",
                isLoading: model.isResolvingPreview
            ) {
                Task { await model.calculatePreview() }
            }
            .disabled(model.previewPerson == nil)
            if let hint = model.previewHint {
                Text(localizer(hint))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let card = model.previewCard {
                GracePreviewResultView(card: card)
            }
        }
    }
}

/// The person the preview is for, chosen from everyone of the workforce.
private struct GracePreviewPersonField: View {
    let model: AttendanceGraceSettingsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer.composed(model.previewPickerTitle)) {
            switch model.previewOptionsPhase {
            case .idle, .loading:
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            case .failed(let summary):
                ErrorStateView(summary) {
                    Task { await model.loadPreviewOptions() }
                }
            case .loaded:
                NavigationLink {
                    OptionListScreen(
                        title: localizer.composed(model.previewPickerTitle),
                        options: choices,
                        selectedID: model.previewPerson?.id,
                        emptyTitle: localizer(model.personEmptyState.title)
                    ) { (id: String?) in
                        model.choosePreviewPerson(id: id)
                    }
                } label: {
                    FieldValueLabel(text: model.previewPerson?.name, placeholder: localizer(model.previewSearchPrompt))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var choices: [OptionChoice] {
        model.previewOptions.map { (option: GraceOption) in OptionChoice(id: option.id, label: option.label) }
    }
}

/// The rule the person gets, where it comes from, and why.
private struct GracePreviewResultView: View {
    let card: GracePreviewCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                    Image(systemName: "checkmark.circle")
                        .foregroundStyle(MahamColor.brandText)
                        .accessibilityHidden(true)
                    Text(localizer(.graceEffectivePolicy))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                }
                GraceBadgeView(badge: card.badge)
                ForEach(card.lines) { (line: GracePreviewLine) in
                    GracePreviewLineView(label: localizer(line.label), value: localizer.composed(line.value))
                }
                Text(explanation)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }

    private var explanation: String {
        card.explanation.map { (sentence: ComposedText) in localizer.composed(sentence) }.joined(separator: " ")
    }
}

private struct GracePreviewLineView: View {
    let label: String
    let value: String

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.medium) {
                labelText
                Spacer(minLength: MahamSpacing.small)
                valueText
            }
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                labelText
                valueText
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var labelText: some View {
        Text(label)
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textSecondary)
    }

    private var valueText: some View {
        Text(value)
            .font(MahamFont.bodyStrong)
            .foregroundStyle(MahamColor.textPrimary)
    }
}
