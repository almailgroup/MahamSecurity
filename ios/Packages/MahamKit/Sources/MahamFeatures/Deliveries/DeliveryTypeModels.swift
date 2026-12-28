import Foundation
import Observation
import MahamCore

/// The status filter of the delivery type list.
public typealias DeliveryTypeStatusFilter = ActiveStatusFilter

/// What a delivery type's card shows.
public struct DeliveryTypeCard: Sendable, Hashable, Identifiable {
    public let id: String
    /// "—" when the type has no name in any language.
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

/// What the status change of a type asks before it happens.
public struct DeliveryTypeToggleQuestion: Sendable, Hashable {
    public let title: LKey
    public let message: LKey
    public let confirmTitle: LKey
}

/// Who may do what with the delivery types: the owner everything; a Company role what the
/// server's `/delivery/types` routes ask of it.
public enum DeliveryTypeRules {
    /// The list: `delivery_type_list`, or `delivery_type_add`, which the server lets read the
    /// list so that a type can be added among the others. The server also lets
    /// `delivery_list` read it, for the type filter of the delivery list, which works without
    /// this screen.
    public static let list = AccessRule.company(.any([.deliveryTypeList, .deliveryTypeAdd]))
    /// Adding a type: `delivery_type_add`.
    public static let add = AccessRule.company(.key(.deliveryTypeAdd))
    /// Renaming a type and switching it on or off: `delivery_type_update`.
    public static let update = AccessRule.company(.key(.deliveryTypeUpdate))
}

/// "Types" (Flutter `DeliveryTypeListView`): the company's kinds of parcel, searched and
/// filtered by status, added, renamed and switched on or off as the role allows.
@MainActor
@Observable
public final class DeliveryTypeListModel {
    public let list: PagedList<DeliveryType>
    public private(set) var statusFilter: DeliveryTypeStatusFilter = .all
    /// The type whose status change is under way.
    public private(set) var busyTypeID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let deliveries: any DeliveryRepository
    @ObservationIgnored private let criteria: SharedValue<DeliveryTypeQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        session: SessionStore,
        messages: MessageCenter,
        deliveries: any DeliveryRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.messages = messages
        self.deliveries = deliveries
        let criteria = SharedValue(DeliveryTypeQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(DeliveryTypeStatusFilter.self, in: DeliveryTypeListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.statusFilter = rememberedStatus
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<DeliveryType> { page, limit in
            let answer = try await deliveries.deliveryTypes(criteria.current, page: page, limit: limit)
            return Page(items: answer.types, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(DeliveryTypeRules.list) }

    public var canAdd: Bool { session.access.allows(DeliveryTypeRules.add) }

    /// Renaming and the status change, on the types the list shows.
    public var canUpdate: Bool { canView && session.access.allows(DeliveryTypeRules.update) }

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

    public func selectStatus(_ filter: DeliveryTypeStatusFilter) async {
        statusFilter = filter
        session.filterMemory.remember(filter, in: DeliveryTypeListModel.self, unfiltered: .all)
        criteria.current.activeStatus = filter.activeStatus
        await list.reload()
    }

    /// After a type was saved on the form.
    public func saved() async {
        await list.refresh()
    }

    // MARK: Rows

    public func card(for type: DeliveryType, languageCode: String) -> DeliveryTypeCard {
        let title = type.title(for: languageCode)
        return DeliveryTypeCard(
            id: type.id,
            title: title.isEmpty ? "\u{2014}" : title,
            isActive: type.isActive,
            showsEdit: canUpdate,
            showsToggle: canUpdate
        )
    }

    public func toggleQuestion(for type: DeliveryType) -> DeliveryTypeToggleQuestion {
        type.isActive
            ? DeliveryTypeToggleQuestion(title: .deliveryTypeInactiveTitle, message: .deliveryTypeInactiveDesc, confirmTitle: .inActive)
            : DeliveryTypeToggleQuestion(title: .deliveryTypeActiveTitle, message: .deliveryTypeActiveDesc, confirmTitle: .active)
    }

    /// Switches a type on or off after the user confirmed; the row changes in place.
    public func toggle(_ type: DeliveryType) async {
        guard canUpdate, busyTypeID == nil else { return }
        busyTypeID = type.id
        defer { busyTypeID = nil }
        do {
            try await deliveries.toggleDeliveryTypeStatus(id: type.id)
            var updated = type
            updated.activeStatus = type.isActive ? 2 : 1
            list.update(updated)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// Adding a delivery type or renaming one (Flutter `AddDeliveryTypeSheet`): a name in each
/// of the four languages, all required.
@MainActor
@Observable
public final class DeliveryTypeFormModel {
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]
    public nonisolated static let nameLimit = 50

    public let type: DeliveryType?
    /// The language whose name is shown.
    public var language: AppLanguage = .english
    public private(set) var isSaving = false
    /// Set by the first "Submit": from then on the shown name says what is wrong with it.
    public private(set) var check = FormCheck<Field>()
    /// True once the type was saved; the sheet closes then.
    public private(set) var isSaved = false
    private var names: [AppLanguage: String] = [:]

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let deliveries: any DeliveryRepository

    /// The sheet's one field: the name in the shown language.
    public enum Field: Hashable, Sendable {
        case name
    }

    public init(type: DeliveryType?, session: SessionStore, messages: MessageCenter, deliveries: any DeliveryRepository) {
        self.type = type
        self.session = session
        self.messages = messages
        self.deliveries = deliveries
        for language in Self.languages {
            names[language] = type?.titles[language.code]?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        }
    }

    public var isEditing: Bool { type != nil }

    public var titleKey: LKey { isEditing ? .deliveryEditType : .deliveryAddType }

    public var saveTitle: LKey { isEditing ? .update : .submit }

    public func name(for language: AppLanguage) -> String {
        names[language] ?? ""
    }

    public func setName(_ text: String, for language: AppLanguage) {
        names[language] = String(text.prefix(Self.nameLimit))
    }

    /// The message under the shown name, once "Submit" was tapped.
    public var error: DisplayText? {
        check.shows(Self.failure(of: name(for: language), language: language))
    }

    /// Flutter `_validate`: required (naming the language), 2 to 50 characters, and a
    /// letter first among letters, digits, spaces, dots, underscores and hyphens.
    static func failure(of text: String, language: AppLanguage) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.deliveryTypeNameRequired, [language.englishName]) }
        let length = trimmed.utf16.count
        if length < 2 { return .key(.deliveryTypeNameMin) }
        if length > nameLimit { return .key(.deliveryTypeNameMax) }
        return isTypeName(trimmed) ? nil : .key(.deliveryTypeNameFormat)
    }

    /// The Flutter pattern `^(?=.*\p{L})[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._-]*$`.
    static func isTypeName(_ text: String) -> Bool {
        let scalars = Array(text.unicodeScalars)
        guard let first = scalars.first, isWordCharacter(first) else { return false }
        guard scalars.contains(where: isLetter) else { return false }
        return scalars.dropFirst().allSatisfy { isWordCharacter($0) || [" ", ".", "_", "-"].contains($0) }
    }

    private static func isLetter(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter: return true
        default: return false
        }
    }

    private static func isWordCharacter(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter,
             .nonspacingMark, .spacingMark, .enclosingMark,
             .decimalNumber, .letterNumber, .otherNumber:
            return true
        default:
            return false
        }
    }

    /// Checks the languages in order and shows the first that fails; otherwise saves.
    public func save() async {
        guard !isSaving, !isSaved else { return }
        let invalid = Self.languages.first { Self.failure(of: name(for: $0), language: $0) != nil }
        if let invalid {
            language = invalid
        }
        guard check.attempt(invalid == nil ? [] : [.name]) else { return }
        var titles: [String: String] = [:]
        for language in Self.languages {
            titles[language.code] = name(for: language).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        isSaving = true
        defer { isSaving = false }
        do {
            if let type {
                try await deliveries.updateDeliveryType(id: type.id, titles: titles)
            } else {
                try await deliveries.createDeliveryType(titles: titles)
            }
            messages.showSuccess(.key(.deliveryTypeSaved))
            isSaved = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
