import Foundation
import Observation
import MahamCore

/// Whom the company gives assets to at a site.
public enum AssetAssignTarget: Sendable, Hashable, CaseIterable {
    case siteSupervisor
    case employee

    public var title: LKey {
        switch self {
        case .siteSupervisor: return .assetAssignToSite
        case .employee: return .assetAssignToEmployee
        }
    }
}

/// One asset the assignment offers.
public struct AssetPick: Sendable, Hashable, Identifiable {
    public let id: String
    /// "Serial Name".
    public let label: String
}

/// One person the assignment offers.
public struct AssetRecipientChoice: Sendable, Hashable, Identifiable {
    public let id: String
    /// "Name (number)" for a site supervisor, "Name (site)" for an employee.
    public let label: String
}

/// Giving assets out, or moving one to someone else (Flutter `showAssignAssetSheet`).
/// The company chooses a site, then a site supervisor of it or one of its employees, and
/// the assets: from the pool for a supervisor; from the pool or held at that site for an
/// employee. A site supervisor gives assets held at their sites to an employee. Moving an
/// asset keeps it fixed and only chooses the new holder.
@MainActor
@Observable
public final class AssetAssignModel {
    public let asset: Asset?
    public let isReassignment: Bool
    public let isSiteSupervisor: Bool
    public private(set) var sites: [SiteOption] = []
    public private(set) var siteID: String?
    public private(set) var target: AssetAssignTarget
    public private(set) var siteSupervisors: [AssetRecipient] = []
    public private(set) var employees: [AssetRecipient] = []
    public private(set) var assets: [Asset] = []
    public private(set) var selectedAssetIDs: [String]
    public private(set) var recipientID: String?
    public var notes: String = ""
    public private(set) var isLoadingSites: Bool
    public private(set) var isLoadingPeople: Bool
    public private(set) var isLoadingAssets: Bool
    /// The fields' messages show from the first tap on the main button.
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSubmitting = false
    public private(set) var isDone = false

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let repository: any AssetRepository
    @ObservationIgnored private var generation = 0
    @ObservationIgnored private var hasStarted = false

    /// The sheet's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case site, recipient, assets, notes
    }

    public init(
        asset: Asset?,
        isReassignment: Bool,
        session: SessionStore,
        messages: MessageCenter,
        assets repository: any AssetRepository
    ) {
        let isSiteSupervisor = session.accountType == .siteSupervisor
        self.asset = asset
        self.isReassignment = isReassignment && asset != nil
        self.isSiteSupervisor = isSiteSupervisor
        self.messages = messages
        self.repository = repository
        if isSiteSupervisor || (isReassignment && asset?.isWithEmployee == true) {
            target = .employee
        } else {
            target = .siteSupervisor
        }
        if let asset, isReassignment || asset.isWithSite {
            siteID = asset.currentSiteID
        }
        selectedAssetIDs = asset.map { [$0.id] } ?? []
        isLoadingSites = !isSiteSupervisor
        isLoadingPeople = true
        isLoadingAssets = !(isReassignment && asset != nil)
    }

    // MARK: What is shown

    public var title: LKey {
        if isReassignment { return .reassignAsset }
        return isSiteSupervisor ? .assetAssignToEmployee : .assignAsset
    }

    public var submitTitle: LKey { isReassignment ? .reassignAsset : .assetAssign }

    public var hasSite: Bool { !(siteID ?? "").isEmpty }

    public var assignsToEmployee: Bool { isSiteSupervisor || target == .employee }

    public var assignsToSupervisor: Bool { !isSiteSupervisor && target == .siteSupervisor }

    /// The company side chooses the site, then whom at the site.
    public var showsSiteField: Bool { !isSiteSupervisor }

    public var showsTargetField: Bool { !isSiteSupervisor && hasSite }

    public var showsSupervisorField: Bool { assignsToSupervisor && hasSite }

    public var showsEmployeeField: Bool { assignsToEmployee && (isSiteSupervisor || hasSite) }

    public var site: SiteOption? { sites.first { $0.id == siteID } }

    public var siteSupervisorChoices: [AssetRecipientChoice] {
        siteSupervisors.map { (person: AssetRecipient) in
            AssetRecipientChoice(id: person.id, label: Self.label(person.name, detail: person.supervisorNumber))
        }
    }

    public var employeeChoices: [AssetRecipientChoice] {
        employees.map { (person: AssetRecipient) in
            AssetRecipientChoice(id: person.id, label: Self.label(person.name, detail: person.siteName))
        }
    }

    /// The choices of the person field on screen.
    public var recipientChoices: [AssetRecipientChoice] {
        assignsToEmployee ? employeeChoices : siteSupervisorChoices
    }

    public var recipientLabel: String? {
        recipientChoices.first { $0.id == recipientID }?.label
    }

    public var assetChoices: [AssetPick] {
        assets.map { AssetPick(id: $0.id, label: AssetText.pickLabel($0)) }
    }

    /// The asset being moved, which cannot be changed.
    public var fixedAssetLabel: String {
        guard let asset else { return "-" }
        let label = AssetText.pickLabel(asset)
        return label.isEmpty ? "-" : label
    }

    /// The assets can be chosen once the site is known.
    public var canChooseAssets: Bool { isSiteSupervisor || hasSite }

    /// "No assets available to assign" under an empty list.
    public var showsNoAssets: Bool {
        !isReassignment && !isLoadingAssets && canChooseAssets && assets.isEmpty
    }

    private static func label(_ name: String?, detail: String?) -> String {
        guard let name = AssetText.filled(name) else { return "-" }
        guard let detail = AssetText.filled(detail) else { return name }
        return "\(name) (\(detail))"
    }

    // MARK: Errors, shown once the user tried to save

    public var siteError: DisplayText? { check.shows(failure(of: .site)) }

    public var recipientError: DisplayText? { check.shows(failure(of: .recipient)) }

    public var assetsError: DisplayText? { check.shows(failure(of: .assets)) }

    public var notesError: DisplayText? { check.shows(failure(of: .notes)) }

    /// What is missing or wrong in a field on screen; nil for a field that passes or is
    /// not shown.
    private func failure(of field: Field) -> DisplayText? {
        switch field {
        case .site:
            return showsSiteField && !hasSite ? .key(.pleaseSelectSite) : nil
        case .recipient:
            guard recipientID == nil else { return nil }
            if assignsToEmployee { return showsEmployeeField ? .key(.assetPleaseSelectEmployee) : nil }
            return showsSupervisorField ? .key(.assetPleaseSelectSupervisor) : nil
        case .assets:
            return !isReassignment && selectedAssetIDs.isEmpty ? .key(.assetPleaseSelectAssets) : nil
        case .notes:
            return AssetTextRules.notesFailure(of: notes)
        }
    }

    // MARK: Loading

    /// The company's sites, then the people and the assets of the current choice.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        if !isSiteSupervisor {
            do {
                sites = try await repository.activeSites().filter { !$0.id.isEmpty }
            } catch {
                isLoadingSites = false
                TaskErrors.report(error, to: messages)
                return
            }
        }
        await reload()
    }

    private func reload() async {
        generation += 1
        let mine = generation
        let siteID = self.siteID
        let toEmployee = assignsToEmployee
        let toSupervisor = assignsToSupervisor
        let loadsPeople = toEmployee ? (isSiteSupervisor || hasSite) : (hasSite && toSupervisor)
        let loadsAssets = !isReassignment && (isSiteSupervisor || hasSite)
        isLoadingSites = false
        isLoadingPeople = loadsPeople
        isLoadingAssets = loadsAssets
        do {
            var supervisors: [AssetRecipient] = []
            if toSupervisor, let siteID, !siteID.isEmpty {
                supervisors = try await repository.activeSiteSupervisors(siteID: siteID).filter { !$0.id.isEmpty }
                if isReassignment, let current = asset?.currentSupervisorID {
                    supervisors.removeAll { $0.id == current }
                }
            }
            var people: [AssetRecipient] = []
            if toEmployee && (isSiteSupervisor || hasSite) {
                // A site supervisor's list is every employee they may see; a move keeps
                // to the asset's site.
                let employeeSiteID = isSiteSupervisor ? (isReassignment ? asset?.currentSiteID : nil) : siteID
                people = try await repository.activeEmployees(siteID: employeeSiteID).filter { !$0.id.isEmpty }
                if isReassignment, let current = asset?.currentGuardID {
                    people.removeAll { $0.id == current }
                }
            }
            var found: [Asset] = []
            if loadsAssets {
                let holding: AssetHolding? = isSiteSupervisor ? .withSite : (toSupervisor ? .available : nil)
                found = try await repository.assets(AssetQuery(holding: holding, activeStatus: 1), page: 1, limit: 200).assets
            }
            guard mine == generation else { return }
            siteSupervisors = supervisors
            employees = people
            if loadsAssets {
                applyAssets(found)
            }
            isLoadingPeople = false
            isLoadingAssets = false
        } catch {
            guard mine == generation else { return }
            isLoadingPeople = false
            isLoadingAssets = false
            TaskErrors.report(error, to: messages)
        }
    }

    /// The assets the current choice allows, with the asset the sheet was opened for
    /// first; a choice no longer offered is dropped.
    private func applyAssets(_ found: [Asset]) {
        var filtered = found.filter(matches)
        if let asset, !asset.id.isEmpty, matches(asset), !filtered.contains(where: { $0.id == asset.id }) {
            filtered.insert(asset, at: 0)
        }
        assets = filtered
        selectedAssetIDs = selectedAssetIDs.filter { id in filtered.contains { $0.id == id } }
    }

    func matches(_ asset: Asset) -> Bool {
        guard asset.isActiveStatus else { return false }
        if isSiteSupervisor { return asset.isWithSite }
        guard hasSite else { return false }
        if assignsToSupervisor { return asset.isInCompanyPool }
        return asset.isInCompanyPool || (asset.isWithSite && asset.currentSiteID == siteID)
    }

    // MARK: Choices

    /// A new site starts the choice of people again, on site supervisors; the assets too
    /// unless one asset is being moved.
    public func selectSite(id: String) async {
        guard sites.contains(where: { $0.id == id }) else { return }
        siteID = id
        recipientID = nil
        target = .siteSupervisor
        siteSupervisors = []
        employees = []
        if !isReassignment {
            selectedAssetIDs = []
            assets = []
        }
        await reload()
    }

    public func selectTarget(_ target: AssetAssignTarget) async {
        guard !isSiteSupervisor, target != self.target else { return }
        self.target = target
        recipientID = nil
        siteSupervisors = []
        employees = []
        if !isReassignment {
            selectedAssetIDs = []
            assets = []
        }
        await reload()
    }

    public func selectRecipient(id: String) {
        guard recipientChoices.contains(where: { $0.id == id }) else { return }
        recipientID = id
    }

    public func toggleAsset(id: String) {
        guard !isReassignment, canChooseAssets, !isLoadingAssets, assets.contains(where: { $0.id == id }) else { return }
        if let index = selectedAssetIDs.firstIndex(of: id) {
            selectedAssetIDs.remove(at: index)
        } else {
            selectedAssetIDs.append(id)
        }
    }

    public func isSelected(assetID: String) -> Bool {
        selectedAssetIDs.contains(assetID)
    }

    /// The chosen assets, as the field lists them.
    public var selectedAssetsText: String? {
        let labels = assets.filter { selectedAssetIDs.contains($0.id) }.map(AssetText.pickLabel)
        return labels.isEmpty ? nil : labels.joined(separator: ", ")
    }

    // MARK: Saving

    public func submit() async {
        guard !isSubmitting, !isDone else { return }
        let invalid = [Field.site, .recipient, .assets, .notes].filter { failure(of: $0) != nil }
        guard check.attempt(invalid) else { return }
        let ids = isReassignment ? [asset?.id].compactMap { $0 } : selectedAssetIDs
        if ids.isEmpty {
            messages.show(.key(.assetPleaseSelectAssets), kind: .error)
            return
        }
        if !isSiteSupervisor && !hasSite {
            messages.show(.key(.pleaseSelectSite), kind: .error)
            return
        }
        guard let recipientID, !recipientID.isEmpty else {
            messages.show(.key(assignsToEmployee ? .assetPleaseSelectEmployee : .assetPleaseSelectSupervisor), kind: .error)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await repository.assign(AssetAssignmentDraft(
                assetIDs: ids,
                level: assignsToEmployee ? .siteToEmployee : .companyToSite,
                siteID: assignsToEmployee ? nil : siteID,
                recipientID: recipientID,
                notes: AssetTextRules.trimmedOrNil(notes),
                isReassignment: isReassignment
            ))
            messages.showSuccess(.key(isReassignment ? .assetReassignedSuccessfully : .assetAssignedSuccessfully))
            isDone = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
