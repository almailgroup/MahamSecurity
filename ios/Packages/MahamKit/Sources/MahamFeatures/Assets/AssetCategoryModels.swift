import Foundation
import Observation
import MahamCore

/// What one asset category's card shows (Flutter `AssetCategoryItem`).
public struct AssetCategoryCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let isActive: Bool
    public let showsEdit: Bool
    public let showsToggle: Bool

    /// "Active" or "Inactive".
    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The button offers the other status.
    public var toggleTitle: LKey { isActive ? .inactive : .active }

    public var hasActions: Bool { showsEdit || showsToggle }
}

/// "Categories" of assets (Flutter `AssetCategoryListView`): searched, filtered by
/// status, added, renamed and switched on or off as the role allows.
@MainActor
@Observable
public final class AssetCategoryListModel {
    public let list: PagedList<AssetCategory>
    public private(set) var statusFilter: ActiveStatusFilter = .all
    /// The category whose status change is under way.
    public private(set) var busyCategoryID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository
    @ObservationIgnored private let criteria: SharedValue<AssetCategoryQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(session: SessionStore, messages: MessageCenter, assets: any AssetRepository, timekeeper: Timekeeper = .system) {
        self.session = session
        self.messages = messages
        self.assets = assets
        let criteria = SharedValue(AssetCategoryQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: AssetCategoryListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.statusFilter = rememberedStatus
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<AssetCategory> { page, limit in
            let answer = try await assets.categories(criteria.current, page: page, limit: limit)
            return Page(items: answer.categories, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(AssetRules.categoryList) }

    public var canAdd: Bool { canView && session.access.allows(AssetRules.categoryAdd) }

    public var canUpdate: Bool { canView && session.access.allows(AssetRules.categoryUpdate) }

    public var isFilterApplied: Bool { statusFilter != .all }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func selectStatus(_ filter: ActiveStatusFilter) async {
        statusFilter = filter
        session.filterMemory.remember(filter, in: AssetCategoryListModel.self, unfiltered: .all)
        criteria.current.activeStatus = filter.activeStatus
        await list.reload()
    }

    /// After a category was saved on the form.
    public func saved() async {
        await list.refresh()
    }

    // MARK: Rows

    public func card(for category: AssetCategory) -> AssetCategoryCard {
        AssetCategoryCard(
            id: category.id,
            title: category.displayTitle,
            isActive: category.isActiveStatus,
            showsEdit: canUpdate,
            showsToggle: canUpdate
        )
    }

    public func toggleQuestion(for category: AssetCategory) -> ActiveToggleQuestion {
        category.isActiveStatus
            ? ActiveToggleQuestion(title: .assetCategoryInactiveTitle, message: .assetCategoryInactiveDesc, confirmTitle: .inActive)
            : ActiveToggleQuestion(title: .assetCategoryActiveTitle, message: .assetCategoryActiveDesc, confirmTitle: .active)
    }

    /// Switches a category on or off after the user confirmed; the row changes in place.
    public func toggle(_ category: AssetCategory) async {
        guard canUpdate, busyCategoryID == nil else { return }
        busyCategoryID = category.id
        defer { busyCategoryID = nil }
        do {
            try await assets.toggleCategoryStatus(id: category.id)
            var updated = category
            updated.isActive = category.isActiveStatus ? 2 : 1
            list.update(updated)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// Adding an asset category, or renaming one (Flutter `showAddAssetCategorySheet`): a
/// name of 2 to 50 letters, digits, spaces, dots, hyphens and underscores.
@MainActor
@Observable
public final class AssetCategoryFormModel {
    public let category: AssetCategory?
    public var title: String
    /// The name's message shows from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSaving = false
    /// True once the category was saved; the sheet closes then.
    public private(set) var isSaved = false

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository

    /// The sheet's one field.
    public enum Field: Hashable, Sendable {
        case title
    }

    public init(category: AssetCategory?, messages: MessageCenter, assets: any AssetRepository) {
        self.category = category
        self.title = category?.title ?? ""
        self.messages = messages
        self.assets = assets
    }

    public var isEditing: Bool { category != nil }

    public var screenTitle: LKey { isEditing ? .editAssetCategory : .addAssetCategory }

    public var saveTitle: LKey { isEditing ? .update : .submit }

    public var titleError: DisplayText? { check.shows(titleFailure) }

    private var titleFailure: DisplayText? {
        AssetTextRules.failure(
            of: title,
            required: .assetCategoryNameRequired,
            tooShort: .assetCategoryNameMinLength,
            tooLong: .assetCategoryNameMaxLength,
            format: .assetCategoryNameFormat,
            isValid: AssetTextRules.isName
        )
    }

    public func save() async {
        guard !isSaving, !isSaved else { return }
        guard check.attempt(FormCheck.failing((.title, titleFailure != nil))) else { return }
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        isSaving = true
        defer { isSaving = false }
        do {
            if let category, !category.id.isEmpty {
                try await assets.updateCategory(id: category.id, title: trimmed)
            } else {
                try await assets.createCategory(title: trimmed)
            }
            messages.showSuccess(.key(isEditing ? .assetCategoryUpdatedSuccessfully : .assetCategoryCreatedSuccessfully))
            isSaved = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
