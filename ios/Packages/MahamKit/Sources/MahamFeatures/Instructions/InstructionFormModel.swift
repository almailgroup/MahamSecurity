import Foundation
import Observation
import MahamCore

/// "Add Instruction" and "Edit Instruction" (Flutter `AddInstructionView`): the site, a
/// title and the instruction as rich text. A change keeps the site. "Create" stays
/// disabled until the site is chosen and both fields pass their rules.
@MainActor
@Observable
public final class InstructionFormModel {
    public let arguments: InstructionFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    public private(set) var sites: [EmployeeSiteOption] = []
    public private(set) var siteID: String?
    public private(set) var title: String
    public private(set) var details: RichTextDocument
    /// The fields the user has changed; their errors show from then on.
    public private(set) var hasEditedTitle = false
    public private(set) var hasEditedDetails = false

    /// The HTML the instruction was loaded with. It is sent back unchanged while the text
    /// is untouched, so that formatting the app cannot show is not lost.
    @ObservationIgnored private let originalHTML: String?
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let instructions: any InstructionRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let changes: InstructionChangeLog

    /// - Parameter employees: where the sites come from.
    public init(
        arguments: InstructionFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        instructions: any InstructionRepository,
        employees: any EmployeeRepository,
        changes: InstructionChangeLog
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.instructions = instructions
        self.employees = employees
        self.changes = changes
        if case .edit(let instruction) = arguments {
            siteID = instruction.site?.id
            title = instruction.title ?? ""
            originalHTML = instruction.details ?? ""
            details = RichTextDocument(html: instruction.details ?? "")
        } else {
            title = ""
            originalHTML = nil
            details = RichTextDocument()
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    private var editedInstruction: Instruction? {
        if case .edit(let instruction) = arguments { return instruction }
        return nil
    }

    public var canUse: Bool {
        session.access.allows(isEditing ? InstructionRules.update : InstructionRules.addForm)
    }

    public var titleKey: LKey { isEditing ? .editInstruction : .addInstruction }

    public var saveTitle: LKey { isEditing ? .update : .create }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the sites the instruction can be for.
    public func load() async {
        guard canUse else { return }
        if sites.isEmpty { phase = .loading }
        do {
            sites = try await employees.sites()
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: Site

    /// Only an active site can take a new instruction.
    public var activeSites: [EmployeeSiteOption] {
        sites.filter(\.isActiveSite)
    }

    public var canChooseSite: Bool { !isEditing }

    public var siteTitle: String? {
        guard let siteID else { return nil }
        return EmployeeText.filled(sites.first { $0.id == siteID }?.label)
            ?? EmployeeText.filled(editedInstruction?.site?.name)
    }

    public func selectSite(id: String) {
        guard canChooseSite, activeSites.contains(where: { $0.id == id }) else { return }
        siteID = id
    }

    // MARK: Title and text

    public func setTitle(_ text: String) {
        guard text != title else { return }
        title = text
        hasEditedTitle = true
    }

    public func setDetails(_ document: RichTextDocument) {
        guard document != details else { return }
        details = document
        hasEditedDetails = true
    }

    private var titleFailure: ExtraInputFailure? {
        (hasEditedTitle ? InstructionRules.titleRule : .untouched).failure(for: title)
    }

    /// The rules measure the plain text, trimmed as Dart trims.
    private var detailsFailure: ExtraInputFailure? {
        let text = InputValidator.dartTrimmed(details.plainText)
        return (hasEditedDetails ? InstructionRules.descriptionRule : .untouched).failure(for: text)
    }

    public var titleError: DisplayText? {
        guard hasEditedTitle, let titleFailure else { return nil }
        return InstructionRules.titleRule.message(for: titleFailure)
    }

    public var detailsError: DisplayText? {
        guard hasEditedDetails, let detailsFailure else { return nil }
        return InstructionRules.descriptionRule.message(for: detailsFailure)
    }

    // MARK: Prerequisites

    /// What has to exist before an instruction can be saved (Flutter
    /// `_missingPrerequisiteItems`). Empty until the sites were read.
    public var missingPrerequisites: [LKey] {
        guard phase == .loaded else { return [] }
        if activeSites.isEmpty { return [.guardPrerequisiteAddSite] }
        if isEditing {
            let site = sites.first { $0.id == siteID }
            if site == nil || site?.isActiveSite == false { return [.guardPrerequisiteInactiveSite] }
        }
        return []
    }

    public var prerequisiteIntro: LKey {
        isEditing ? .instructionPrerequisiteBannerIntroEdit : .instructionPrerequisiteBannerIntro
    }

    public var prerequisiteFooter: LKey {
        isEditing ? .instructionPrerequisiteBannerFooterEdit : .instructionPrerequisiteBannerFooter
    }

    // MARK: Saving

    public var canSave: Bool {
        guard canUse, !isSaving, phase == .loaded, missingPrerequisites.isEmpty else { return false }
        guard let siteID, !siteID.isEmpty else { return false }
        return titleFailure == nil && detailsFailure == nil
    }

    /// Sends the instruction. On success the screen goes back to the list, which loads
    /// again.
    public func save() async {
        guard canSave, let draft else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            if let instruction = editedInstruction {
                try await instructions.updateInstruction(id: instruction.id, draft)
                messages.showSuccess(.key(.instructionUpdatedSuccessfully))
            } else {
                try await instructions.createInstruction(draft)
                messages.showSuccess(.key(.instructionCreatedSuccessfully))
            }
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    var draft: InstructionDraft? {
        guard let siteID else { return nil }
        let html = !hasEditedDetails && originalHTML != nil ? (originalHTML ?? "") : details.html
        return InstructionDraft(siteID: siteID, title: InputValidator.dartTrimmed(title), details: html)
    }
}
