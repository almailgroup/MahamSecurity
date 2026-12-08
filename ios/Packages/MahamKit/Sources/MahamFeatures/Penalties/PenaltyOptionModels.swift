import Foundation
import Observation
import MahamCore

/// What one penalty option's card shows (Flutter `PenaltyOptionItem`).
public struct PenaltyOptionCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    /// The preset amount with two decimals, or a dash.
    public let amountText: String
    public let isActive: Bool
    public let showsToggle: Bool
    public let showsEdit: Bool

    /// "Active" or "Inactive".
    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The button offers the other status.
    public var toggleTitle: LKey { isActive ? .inactive : .active }

    /// A locked option, or a user who may not change it, gets "View details" instead.
    public var showsViewDetails: Bool { !showsToggle }
}

/// The question a status change asks before it happens.
public struct ActiveToggleQuestion: Sendable, Hashable {
    public let title: LKey
    public let message: LKey
    public let confirmTitle: LKey
}

/// What the penalty option form is opened for.
public struct PenaltyOptionFormArguments: Sendable, Hashable {
    /// Nil for a new option.
    public let option: PenaltyOption?
    public let isReadOnly: Bool

    public init(option: PenaltyOption?, isReadOnly: Bool) {
        self.option = option
        self.isReadOnly = isReadOnly
    }
}

/// "Penalty Options" (Flutter `PenaltyOptionListView`): the company's reasons for a
/// penalty, searched and filtered by status, added, changed and switched on or off as
/// the role allows. "Others" and the seeded defaults only open read-only.
@MainActor
@Observable
public final class PenaltyOptionListModel {
    public let list: PagedList<PenaltyOption>
    public private(set) var statusFilter: ActiveStatusFilter = .all
    /// The option whose status change is under way.
    public private(set) var busyOptionID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let penalties: any PenaltyRepository
    @ObservationIgnored private let changes: PenaltyOptionChangeLog
    @ObservationIgnored private let criteria: SharedValue<PenaltyOptionQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        penalties: any PenaltyRepository,
        changes: PenaltyOptionChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.penalties = penalties
        self.changes = changes
        self.seenRevision = changes.revision
        let criteria = SharedValue(PenaltyOptionQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: PenaltyOptionListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.statusFilter = rememberedStatus
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<PenaltyOption> { page, limit in
            let answer = try await penalties.penaltyOptions(criteria.current, page: page, limit: limit)
            return Page(items: answer.options, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(PenaltyRules.optionList) }

    public var canAdd: Bool { canView && session.access.allows(PenaltyRules.optionAdd) }

    public var canUpdate: Bool { canView && session.access.allows(PenaltyRules.optionUpdate) }

    public var isFilterApplied: Bool { statusFilter != .all }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: an option saved on its form makes
    /// the list load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func selectStatus(_ filter: ActiveStatusFilter) async {
        statusFilter = filter
        session.filterMemory.remember(filter, in: PenaltyOptionListModel.self, unfiltered: .all)
        criteria.current.activeStatus = filter.activeStatus
        await list.reload()
    }

    // MARK: Rows

    public func card(for option: PenaltyOption, languageCode: String) -> PenaltyOptionCard {
        let mayChange = canUpdate && !option.isLocked
        return PenaltyOptionCard(
            id: option.id,
            title: option.displayName(languageCode: languageCode),
            amountText: option.formattedAmount ?? PenaltyText.dash,
            isActive: option.isActiveStatus,
            showsToggle: mayChange,
            showsEdit: mayChange
        )
    }

    /// A card opens its option read-only.
    public func open(_ option: PenaltyOption) {
        navigation.push(.penaltyOptionForm(PenaltyOptionFormArguments(option: option, isReadOnly: true)))
    }

    public func edit(_ option: PenaltyOption) {
        guard canUpdate else { return }
        navigation.push(.penaltyOptionForm(PenaltyOptionFormArguments(option: option, isReadOnly: option.isLocked)))
    }

    public func add() {
        guard canAdd else { return }
        navigation.push(.penaltyOptionForm(PenaltyOptionFormArguments(option: nil, isReadOnly: false)))
    }

    public func toggleQuestion(for option: PenaltyOption) -> ActiveToggleQuestion {
        option.isActiveStatus
            ? ActiveToggleQuestion(title: .penaltyOptionInactiveTitle, message: .penaltyOptionInactiveDesc, confirmTitle: .inActive)
            : ActiveToggleQuestion(title: .penaltyOptionActiveTitle, message: .penaltyOptionActiveDesc, confirmTitle: .active)
    }

    /// Switches an option on or off after the user confirmed; the row changes in place.
    public func toggle(_ option: PenaltyOption) async {
        guard canUpdate, !option.isLocked, busyOptionID == nil else { return }
        busyOptionID = option.id
        defer { busyOptionID = nil }
        do {
            try await penalties.togglePenaltyOptionStatus(id: option.id)
            var updated = option
            updated.isActive = option.isActiveStatus ? 2 : 1
            list.update(updated)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// Adding a penalty option, changing one, or reading one (Flutter `AddPenaltyOptionView`
/// and `AddPenaltyOptionCubit`): a title in each of the four languages, 2 to 150
/// characters each, and an optional preset amount.
@MainActor
@Observable
public final class PenaltyOptionFormModel {
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]
    static let titleRule = ExtraInputRule(minLength: 2, maxLength: 150)

    public let option: PenaltyOption?
    /// Read-only: asked for, or a locked option.
    public let isViewMode: Bool
    /// The language whose title is shown.
    public var language: AppLanguage = .english
    public private(set) var amount: String
    /// Every field's message shows from the first tap on "Submit" or "Update".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSaving = false
    private var titles: [AppLanguage: String] = [:]
    private var editedLanguages: Set<AppLanguage> = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let penalties: any PenaltyRepository
    @ObservationIgnored private let changes: PenaltyOptionChangeLog

    /// The form's fields, top to bottom: the title in the shown language, then the
    /// amount.
    public enum Field: Hashable, Sendable {
        case title, amount
    }

    public init(
        arguments: PenaltyOptionFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        penalties: any PenaltyRepository,
        changes: PenaltyOptionChangeLog
    ) {
        self.option = arguments.option
        self.isViewMode = arguments.isReadOnly || (arguments.option?.isLocked ?? false)
        self.amount = arguments.option?.amount.map(SelfieRequestText.number) ?? ""
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.penalties = penalties
        self.changes = changes
        for language in Self.languages {
            titles[language] = arguments.option?.storedTitle(languageCode: language.code) ?? ""
        }
    }

    public var isEditMode: Bool { option != nil && !isViewMode }

    public var screenTitle: LKey {
        if isViewMode { return .viewPenaltyOption }
        return isEditMode ? .editPenaltyOption : .addPenaltyOption
    }

    public var saveTitle: LKey { isEditMode ? .update : .submit }

    /// Staff need the list key to read, the add key to add and the update key to change.
    public var canUse: Bool {
        if isViewMode { return session.access.allows(PenaltyRules.optionList) }
        return session.access.allows(option == nil ? PenaltyRules.optionAdd : PenaltyRules.optionUpdate)
    }

    public func title(for language: AppLanguage) -> String {
        titles[language] ?? ""
    }

    public func setTitle(_ text: String, for language: AppLanguage) {
        guard !isViewMode else { return }
        titles[language] = text
        editedLanguages.insert(language)
    }

    public func setAmount(_ text: String) {
        guard !isViewMode else { return }
        guard let accepted = PenaltyAmountRule.accepted(text) else { return }
        amount = accepted
    }

    /// The message under the shown title, once it was typed in or a save was tried.
    public var titleError: DisplayText? {
        check.shows(Self.failure(of: title(for: language), language: language), early: editedLanguages.contains(language))
    }

    static func failure(of text: String, language: AppLanguage) -> DisplayText? {
        switch titleRule.failure(for: text) {
        case .tooShort?: return .key(.penaltyOptionNameMinLength, [language.englishName])
        case .tooLong?: return .key(.penaltyOptionNameMaxLength, [language.englishName])
        case .required?, .noLetter?: return .key(.penaltyOptionNameRequired, [language.englishName])
        case nil: return nil
        }
    }

    /// Optional; when given, greater than 0.
    public var amountError: DisplayText? { check.shows(amountFailure) }

    private var amountFailure: DisplayText? {
        let trimmed = amount.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        guard let value = Double(trimmed), value > 0 else { return .key(.penaltyEnterValidPositiveAmount) }
        return nil
    }

    /// Checks the languages in order and shows the first that fails; otherwise saves and
    /// goes back.
    public func save() async {
        guard !isViewMode, !isSaving else { return }
        let invalidLanguage = Self.languages.first { Self.failure(of: title(for: $0), language: $0) != nil }
        if let invalidLanguage {
            language = invalidLanguage
        }
        guard check.attempt(FormCheck.failing((.title, invalidLanguage != nil), (.amount, amountFailure != nil))) else { return }
        var sent: [String: String] = [:]
        for language in Self.languages {
            sent[language.code] = title(for: language).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        let trimmedAmount = amount.trimmingCharacters(in: .whitespacesAndNewlines)
        isSaving = true
        defer { isSaving = false }
        do {
            try await penalties.savePenaltyOption(PenaltyOptionDraft(
                id: isEditMode ? option?.id : nil,
                titles: sent,
                amount: trimmedAmount.isEmpty ? nil : Double(trimmedAmount)
            ))
            messages.showSuccess(.key(isEditMode ? .penaltyOptionUpdatedSuccessfully : .penaltyOptionCreatedSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
