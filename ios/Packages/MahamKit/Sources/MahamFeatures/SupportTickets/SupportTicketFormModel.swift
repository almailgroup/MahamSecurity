import Foundation
import Observation
import MahamCore

/// The files a ticket or a message on it may carry (Flutter `pickFiles` with the support
/// extensions): PDFs, pictures and videos, 30 MB each.
public enum SupportTicketFiles {
    public static let extensions: Set<String> = ["pdf", "jpeg", "jpg", "png", "webp", "mp4", "mov", "mkv"]
    /// Five on a new ticket, six on a message.
    public static let ticketRules = FilePickRules(extensions: extensions, maxCount: 5, maxMegabytes: 30)
    public static let messageRules = FilePickRules(extensions: extensions, maxCount: 6, maxMegabytes: 30)
    static let folder = "support"

    /// Stores the files in the support folder and returns their paths, in order.
    static func upload(_ files: [PickedFile], with uploads: any UploadRepository) async throws -> [String] {
        var paths: [String] = []
        for file in files {
            let saved = try await uploads.upload(file.data, fileName: file.fileName, contentType: file.contentType, folder: folder)
            paths.append(saved.key)
        }
        return paths
    }

    static func isVideo(_ file: PickedFile) -> Bool {
        ["mp4", "mov", "mkv"].contains(file.fileExtension)
    }
}

/// "Create New Ticket" (Flutter `CreateTicketView`): a title, a message, files, and for a
/// guard or a site supervisor the company role the ticket goes to.
@MainActor
@Observable
public final class SupportTicketFormModel {
    /// Flutter's `ExtraInput.dirty(minLength: 5, atleastOneLetter: true)`.
    public static let titleRule = ExtraInputRule(minLength: 5, requiresLetter: true)
    public static let titleMaxLength = 100
    /// Flutter's `ExtraInput.dirty(minLength: 10, atleastOneLetter: true)`, capped at the
    /// server's 500 characters (`createTicketValidator`); Flutter allowed 2,000, which the
    /// server refuses.
    public static let messageRule = ExtraInputRule(minLength: 10, maxLength: 500, requiresLetter: true)
    public static let messageMaxLength = 500

    public private(set) var title = ""
    public private(set) var message = ""
    public private(set) var roles: [AssignableRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var selectedRole: AssignableRole?
    public private(set) var files: [PickedFile] = []
    public private(set) var isSubmitting = false

    private var titleTouched = false
    private var messageTouched = false
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tickets: any SupportTicketRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: SupportTicketChangeLog

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        tickets: any SupportTicketRepository,
        uploads: any UploadRepository,
        counts: PendingCounts,
        changes: SupportTicketChangeLog
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.tickets = tickets
        self.uploads = uploads
        self.counts = counts
        self.changes = changes
    }

    /// A guard and a site supervisor address a company role.
    public var requiresRole: Bool {
        session.accountType == .guard || session.accountType == .siteSupervisor
    }

    public func start() async {
        guard requiresRole, !hasStarted else { return }
        hasStarted = true
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        do {
            roles = try await tickets.roles().filter { !($0.roleName ?? "").isEmpty }
            selectedRole = OnlyChoice.pick(roles, current: selectedRole)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// One role on offer: it is chosen, and the field reads as fixed text.
    public var isRoleFixed: Bool {
        OnlyChoice.isFixed(roles.map(\.id), chosen: selectedRole?.id)
    }

    public func setTitle(_ text: String) {
        title = String(text.prefix(Self.titleMaxLength))
        titleTouched = true
    }

    public func setMessage(_ text: String) {
        message = String(text.prefix(Self.messageMaxLength))
        messageTouched = true
    }

    public func selectRole(id: String) {
        selectedRole = roles.first { $0.id == id }
    }

    // MARK: Checks

    /// Shown once the field was typed in, as the Flutter form does.
    public var titleError: DisplayText? {
        guard titleTouched else { return nil }
        return Self.titleRule.error(for: title)
    }

    public var messageError: DisplayText? {
        guard messageTouched else { return nil }
        return Self.messageRule.error(for: message)
    }

    public var canSubmit: Bool {
        !isSubmitting
            && Self.titleRule.failure(for: title) == nil
            && Self.messageRule.failure(for: message) == nil
            && (!requiresRole || selectedRole != nil)
    }

    // MARK: Files

    public var canAddFiles: Bool { files.count < SupportTicketFiles.ticketRules.maxCount }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = SupportTicketFiles.ticketRules.admit(picked, currentCount: files.count)
        files.append(contentsOf: outcome.accepted)
        for text in outcome.messages {
            messages.show(text, kind: .error)
        }
    }

    public func removeFile(id: PickedFile.ID) {
        files.removeAll { $0.id == id }
    }

    // MARK: Submitting

    public func submit() async {
        guard canSubmit else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            let paths = try await SupportTicketFiles.upload(files, with: uploads)
            let draft = SupportTicketDraft(
                subject: title.trimmingCharacters(in: .whitespacesAndNewlines),
                message: message.trimmingCharacters(in: .whitespacesAndNewlines),
                mediaMessage: paths,
                assignToRoleID: requiresRole ? (selectedRole?.id ?? "") : ""
            )
            try await tickets.createTicket(draft)
            changes.recordListChange()
            Task { await counts.refresh() }
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
