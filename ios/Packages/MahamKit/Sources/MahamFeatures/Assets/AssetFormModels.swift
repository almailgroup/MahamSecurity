import Foundation
import Observation
import MahamCore

/// The text rules of the asset forms (Flutter `add_asset_sheet.dart` and
/// `add_asset_category_sheet.dart`, which the server repeats).
enum AssetTextRules {
    static let nameLimit = 50
    static let notesLimit = 255

    /// Letters, marks, digits, spaces, dots, underscores and hyphens.
    static func isName(_ text: String) -> Bool {
        text.unicodeScalars.allSatisfy { isLetterMarkOrNumber($0) || [" ", ".", "_", "-"].contains($0) }
    }

    /// Letters, digits, dots, underscores, hyphens and slashes.
    static func isSerial(_ text: String) -> Bool {
        text.unicodeScalars.allSatisfy { scalar in
            (isLetterMarkOrNumber(scalar) && !isMark(scalar)) || [".", "_", "-", "/"].contains(scalar)
        }
    }

    private static func isMark(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .nonspacingMark, .spacingMark, .enclosingMark: return true
        default: return false
        }
    }

    private static func isLetterMarkOrNumber(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter,
             .nonspacingMark, .spacingMark, .enclosingMark,
             .decimalNumber, .letterNumber, .otherNumber:
            return true
        default:
            return false
        }
    }

    /// A required text of 2 to 50 characters that must match `isValid`, with its own
    /// four messages.
    static func failure(
        of text: String,
        required: LKey,
        tooShort: LKey,
        tooLong: LKey,
        format: LKey,
        isValid: (String) -> Bool
    ) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(required) }
        let length = trimmed.utf16.count
        if length < 2 { return .key(tooShort) }
        if length > nameLimit { return .key(tooLong) }
        return isValid(trimmed) ? nil : .key(format)
    }

    /// Notes and descriptions: at most 255 characters.
    static func notesFailure(of text: String) -> DisplayText? {
        text.trimmingCharacters(in: .whitespacesAndNewlines).utf16.count > notesLimit ? .key(.assetDescriptionMaxLength) : nil
    }

    static func trimmedOrNil(_ text: String) -> String? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}

/// The rules of an asset's photos: five at most, 5 MB each, JPEG, PNG or WEBP.
enum AssetFiles {
    static let maxFiles = 5
    static let rules = FilePickRules(extensions: FilePickRules.images, maxCount: maxFiles, maxMegabytes: 5)
    /// The server's folder for asset photos.
    static let folder = "asset"
}

/// Adding an asset, or changing one (Flutter `showAddAssetSheet`): name, serial number,
/// category, condition, description and up to five photos.
@MainActor
@Observable
public final class AssetFormModel {
    public let asset: Asset?
    public var name: String
    public var serialNumber: String
    public private(set) var categoryID: String?
    public var condition: AssetCondition
    public var description: String
    public private(set) var storedPhotos: [TaskDocument]
    public private(set) var newPhotos: [PickedFile] = []
    public private(set) var categories: [AssetCategory] = []
    public private(set) var isLoadingCategories = false
    /// The fields' messages show from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSaving = false
    /// Set once the asset is saved: the sheet closes.
    public private(set) var isSaved = false

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private var hasStarted = false

    /// The sheet's fields, top to bottom.
    public enum Field: Hashable, Sendable {
        case name, serialNumber, category, description
    }

    public init(asset: Asset?, messages: MessageCenter, assets: any AssetRepository, uploads: any UploadRepository) {
        self.asset = asset
        self.name = asset?.name ?? ""
        self.serialNumber = asset?.serialNumber ?? ""
        self.categoryID = asset?.categoryID
        self.condition = asset?.condition.flatMap(AssetCondition.init(rawValue:)) ?? .good
        self.description = asset?.description ?? ""
        self.storedPhotos = asset?.photos ?? []
        self.messages = messages
        self.assets = assets
        self.uploads = uploads
    }

    public var isEditing: Bool { asset != nil }

    public var title: LKey { isEditing ? .editAsset : .addAsset }

    public var saveTitle: LKey { isEditing ? .update : .submit }

    /// Loads the active categories once. The asset's own category stays on offer after it
    /// was switched off.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        isLoadingCategories = true
        defer { isLoadingCategories = false }
        do {
            var found = try await assets.activeCategories()
            if let asset, let id = asset.categoryID, !id.isEmpty, !found.contains(where: { $0.id == id }), asset.categoryName != nil {
                found.insert(AssetCategory(id: id, title: asset.categoryName, isActive: 1), at: 0)
            }
            categories = found
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    public func selectCategory(id: String) {
        guard categories.contains(where: { $0.id == id }) else { return }
        categoryID = id
    }

    public var categoryTitle: String? {
        guard let categoryID else { return nil }
        return categories.first { $0.id == categoryID }?.displayTitle
    }

    // MARK: Errors, shown once "Submit" was tapped

    public var nameError: DisplayText? { check.shows(nameFailure) }

    public var serialError: DisplayText? { check.shows(serialFailure) }

    public var categoryError: DisplayText? { check.shows(categoryFailure) }

    public var descriptionError: DisplayText? { check.shows(descriptionFailure) }

    private var nameFailure: DisplayText? {
        AssetTextRules.failure(
            of: name,
            required: .assetNameRequired,
            tooShort: .assetNameMinLength,
            tooLong: .assetNameMaxLength,
            format: .assetNameFormat,
            isValid: AssetTextRules.isName
        )
    }

    private var serialFailure: DisplayText? {
        AssetTextRules.failure(
            of: serialNumber,
            required: .assetSerialRequired,
            tooShort: .assetSerialMinLength,
            tooLong: .assetSerialMaxLength,
            format: .assetSerialFormat,
            isValid: AssetTextRules.isSerial
        )
    }

    private var categoryFailure: DisplayText? {
        categoryTitle == nil ? .key(.assetPleaseSelectCategory) : nil
    }

    private var descriptionFailure: DisplayText? {
        AssetTextRules.notesFailure(of: description)
    }

    // MARK: Photos

    public var photoCount: Int { storedPhotos.count + newPhotos.count }

    public var remainingPhotos: Int { max(0, AssetFiles.maxFiles - photoCount) }

    public func addPhotosRefusal() -> DisplayText? {
        photoCount < AssetFiles.maxFiles ? nil : FilePickRules.countLimit(AssetFiles.maxFiles)
    }

    public func addPhotos(_ picked: [PickedFile]) {
        let outcome = AssetFiles.rules.admit(picked, currentCount: photoCount)
        newPhotos.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewPhoto(id: PickedFile.ID) {
        newPhotos.removeAll { $0.id == id }
    }

    public func removeStoredPhoto(at index: Int) {
        guard storedPhotos.indices.contains(index) else { return }
        storedPhotos.remove(at: index)
    }

    // MARK: Saving

    /// Checks the fields, uploads the new photos and saves the asset with every photo it
    /// keeps.
    public func save() async {
        guard !isSaving, !isSaved else { return }
        let invalid = FormCheck<Field>.failing(
            (.name, nameFailure != nil),
            (.serialNumber, serialFailure != nil),
            (.category, categoryFailure != nil),
            (.description, descriptionFailure != nil)
        )
        guard check.attempt(invalid), let categoryID else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            var photos = storedPhotos.compactMap { AssetPhotoFile(stored: $0) }
            for file in newPhotos {
                let saved = try await uploads.upload(file.data, fileName: file.fileName, contentType: file.contentType, folder: AssetFiles.folder)
                photos.append(AssetPhotoFile(
                    name: file.fileName,
                    fileURL: saved.key,
                    fileType: file.contentType,
                    fileSize: file.data.count,
                    thumbnail: saved.thumbnailKey
                ))
            }
            let draft = AssetDraft(
                name: name.trimmingCharacters(in: .whitespacesAndNewlines),
                serialNumber: serialNumber.trimmingCharacters(in: .whitespacesAndNewlines),
                categoryID: categoryID,
                condition: condition.rawValue,
                description: AssetTextRules.trimmedOrNil(description),
                photos: photos
            )
            if let asset {
                try await assets.updateAsset(id: asset.id, draft)
            } else {
                try await assets.createAsset(draft)
            }
            messages.showSuccess(.key(isEditing ? .assetUpdatedSuccessfully : .assetCreatedSuccessfully))
            isSaved = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// Giving an asset back (Flutter `confirmReturnAsset`): notes, and for a guard whether it
/// goes to the company or to the site.
@MainActor
@Observable
public final class AssetReturnModel {
    public let asset: Asset
    /// A guard says where the asset goes.
    public let asksDestination: Bool
    public var destination: AssetReturnDestination = .company
    public var notes: String = ""
    /// The notes' message shows from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSubmitting = false
    public private(set) var isDone = false

    @ObservationIgnored private let isSiteSupervisor: Bool
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository

    /// The sheet's one field that can fail.
    public enum Field: Hashable, Sendable {
        case notes
    }

    public init(asset: Asset, asksDestination: Bool, session: SessionStore, messages: MessageCenter, assets: any AssetRepository) {
        self.asset = asset
        self.asksDestination = asksDestination
        self.isSiteSupervisor = session.accountType == .siteSupervisor
        self.messages = messages
        self.assets = assets
    }

    /// Where the asset goes, in words: back to the site for a site supervisor taking it
    /// from an employee, or for a guard choosing the site.
    public var explanation: LKey {
        if asksDestination { return destination == .site ? .assetReturnDescSite : .assetReturnDesc }
        return isSiteSupervisor && asset.isWithEmployee ? .assetReturnDescSite : .assetReturnDesc
    }

    public var notesError: DisplayText? { check.shows(AssetTextRules.notesFailure(of: notes)) }

    public func submit() async {
        guard !isSubmitting, !isDone else { return }
        guard check.attempt(FormCheck.failing((.notes, AssetTextRules.notesFailure(of: notes) != nil))) else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await assets.returnAsset(
                id: asset.id,
                destination: asksDestination ? destination : nil,
                notes: AssetTextRules.trimmedOrNil(notes)
            )
            messages.showSuccess(.key(.assetReturnedSuccessfully))
            isDone = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// A guard hands an asset they hold to another active employee at their site (Flutter
/// `showReassignAssetSheet`).
@MainActor
@Observable
public final class AssetHandoverModel {
    public let asset: Asset
    public private(set) var employees: [AssetRecipient] = []
    public private(set) var isLoading = true
    public private(set) var selectedID: String?
    public var notes: String = ""
    /// The fields' messages show from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSubmitting = false
    public private(set) var isDone = false

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository
    @ObservationIgnored private var hasStarted = false

    /// The sheet's fields, top to bottom.
    public enum Field: Hashable, Sendable {
        case employee, notes
    }

    public init(asset: Asset, messages: MessageCenter, assets: any AssetRepository) {
        self.asset = asset
        self.messages = messages
        self.assets = assets
    }

    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        defer { isLoading = false }
        do {
            employees = try await assets.handoverEmployees().filter { $0.id != asset.currentGuardID }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    public func select(id: String) {
        guard employees.contains(where: { $0.id == id }) else { return }
        selectedID = id
    }

    public var selectedName: String? {
        employees.first { $0.id == selectedID }.map { AssetText.text($0.name, dash: "-") }
    }

    /// The button waits for the list, and stays off without anyone to hand to.
    public var canSubmit: Bool { !isLoading && !employees.isEmpty && !isSubmitting }

    public var employeeError: DisplayText? {
        check.shows(selectedID == nil ? DisplayText.key(.assetPleaseSelectEmployee) : nil)
    }

    public var notesError: DisplayText? { check.shows(AssetTextRules.notesFailure(of: notes)) }

    public func submit() async {
        guard canSubmit, !isDone else { return }
        let invalid = FormCheck<Field>.failing(
            (.employee, selectedID == nil),
            (.notes, AssetTextRules.notesFailure(of: notes) != nil)
        )
        guard check.attempt(invalid), let selectedID else { return }
        guard let from = asset.currentGuardID, !from.isEmpty else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await assets.handOver(id: asset.id, fromEmployeeID: from, toEmployeeID: selectedID, notes: AssetTextRules.trimmedOrNil(notes))
            messages.showSuccess(.key(.assetReassignedSuccessfully))
            isDone = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// An asset's history in a sheet (Flutter `showAssetHistorySheet`): the asset is read
/// again and its events shown oldest first.
@MainActor
@Observable
public final class AssetHistoryModel {
    public let asset: Asset
    public private(set) var items: [AssetHistoryItem] = []
    public private(set) var phase: LoadPhase = .idle

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let assets: any AssetRepository
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(asset: Asset, session: SessionStore, assets: any AssetRepository, timekeeper: Timekeeper = .system) {
        self.asset = asset
        self.session = session
        self.assets = assets
        self.timekeeper = timekeeper
    }

    public var name: String { AssetText.text(asset.name) }

    public func load() async {
        phase = .loading
        do {
            let found = try await assets.asset(id: asset.id)
            items = AssetHistoryItem.timeline(found.history, clock: session.companyClock(now: timekeeper.now))
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                return
            }
            phase = .failed((error as? APIError)?.summary ?? AssetDetailsModel.loadFailure)
        }
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }
}
