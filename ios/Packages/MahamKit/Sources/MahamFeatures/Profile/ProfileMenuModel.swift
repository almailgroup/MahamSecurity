import Foundation
import Observation
import MahamCore

/// What the top of the profile menu shows about the user.
public struct ProfileHeader: Sendable, Hashable {
    public let name: String
    public let email: String
    /// The company the account belongs to. Nil when the profile names none.
    public let companyName: String?
    /// The stored path of the profile picture. Nil when there is none.
    public let imagePath: String?
    /// The account type's name. Nil for a type the app does not know.
    public let accountTypeLabel: LKey?
    /// Whether the "Edit Profile" button is shown. A Company role needs
    /// `company_profile_view`.
    public let showsEditProfile: Bool

    /// Shown in place of a missing name or email address.
    public static let placeholder = "-"

    /// The button's word says that it edits, as the message that points to it does.
    public static let editProfileTitle: LKey = .editProfile

    public init(user: User?, access: AccessControl) {
        name = Self.text(user?.name) ?? Self.placeholder
        email = Self.text(user?.email) ?? Self.placeholder
        companyName = Self.text(user?.companyDetails?.companyName)
        imagePath = Self.text(user?.profileImage)
        accountTypeLabel = access.accountType.localizationKey.map { LKey($0) }
        showsEditProfile = access.allows(.companyProfileView)
    }

    private static func text(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }
}

/// The profile menu: the way into every module of the account, and the place to sign out
/// and to ask for the account to be deleted.
@MainActor
@Observable
public final class ProfileMenuModel {
    /// The question the menu is asking before it acts.
    public enum Dialog: Sendable, Hashable {
        case signOut
        case deleteAccount
    }

    /// The word that must be typed to confirm an account deletion request. It is the same
    /// in every language.
    public static let deletionConfirmationWord = "DELETE"

    public private(set) var dialog: Dialog?
    /// True while the deletion request is being sent; the screen blocks input.
    public private(set) var isSendingDeletionRequest = false

    private var storedDeletionConfirmation = ""

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let users: any UserRepository
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let isCheckedIn: @MainActor () -> Bool
    @ObservationIgnored private let checkIn: @MainActor () -> Void
    @ObservationIgnored private let unreadChats: @MainActor () -> Int

    /// - Parameters:
    ///   - isCheckedIn: Whether the user is checked in now; a guard opens the SOS screen
    ///     only then.
    ///   - checkIn: Starts a check-in from Home, for the button of the message that
    ///     refuses the SOS screen before check-in.
    ///   - unreadChats: The unread chat messages, for the Chat row's badge.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        counts: PendingCounts,
        users: any UserRepository,
        messages: MessageCenter,
        isCheckedIn: @escaping @MainActor () -> Bool = { false },
        checkIn: @escaping @MainActor () -> Void = {},
        unreadChats: @escaping @MainActor () -> Int = { 0 }
    ) {
        self.session = session
        self.navigation = navigation
        self.counts = counts
        self.users = users
        self.messages = messages
        self.isCheckedIn = isCheckedIn
        self.checkIn = checkIn
        self.unreadChats = unreadChats
    }

    public var header: ProfileHeader {
        ProfileHeader(user: session.user, access: session.access)
    }

    public var entries: [MenuEntry] {
        ProfileMenu.entries(for: session.access, summary: counts.summary, unreadChats: unreadChats())
    }

    /// Fetches the badges and, for a Company role, the permissions of the role again. Call
    /// it every time the menu appears, which includes every return from a screen it opened.
    public func refresh() async {
        async let badges: Void = counts.refresh()
        await session.refreshPermissions()
        await badges
    }

    // MARK: Rows

    public func select(_ action: MenuAction) {
        switch action {
        case .open(let route):
            if route == .sos, !SOSAlertModel.mayOpen(accountType: session.accountType, isCheckedIn: isCheckedIn()) {
                messages.showSOSNeedsCheckIn(checkIn: checkIn)
                return
            }
            navigation.push(route)
        case .returnToDashboard:
            navigation.popToRoot()
            navigation.select(.home)
        case .askToDeleteAccount:
            storedDeletionConfirmation = ""
            dialog = .deleteAccount
        case .askToSignOut:
            dialog = .signOut
        }
    }

    public func openEditProfile() {
        navigation.push(.editProfile)
    }

    public func dismissDialog() {
        dialog = nil
    }

    // MARK: Sign-out

    /// Signs out after the user confirmed. When the server cannot be told, the error is
    /// shown and the user stays signed in.
    public func signOut() async {
        dialog = nil
        do {
            try await session.signOut()
        } catch {
            messages.showFailure(error)
        }
    }

    // MARK: Account deletion

    /// What was typed to confirm. Letters only, upper-cased as they are typed.
    public var deletionConfirmation: String {
        get { storedDeletionConfirmation }
        set {
            let letters = newValue.unicodeScalars.filter { scalar in
                ("A"..."Z").contains(scalar) || ("a"..."z").contains(scalar)
            }
            let filtered = String(String.UnicodeScalarView(letters)).uppercased()
            guard filtered != storedDeletionConfirmation else { return }
            storedDeletionConfirmation = filtered
        }
    }

    public var canRequestDeletion: Bool {
        storedDeletionConfirmation == Self.deletionConfirmationWord
    }

    /// Sends the deletion request. The account stays signed in: the request waits for
    /// approval, and an approved one arrives as a forced sign-out.
    public func requestAccountDeletion() async {
        guard canRequestDeletion, !isSendingDeletionRequest else { return }
        dialog = nil
        isSendingDeletionRequest = true
        defer { isSendingDeletionRequest = false }
        do {
            try await users.requestAccountDeletion()
            messages.showSuccess(.key(.accountDeleteRequestSubmittedSuccessfully))
        } catch {
            messages.showFailure(error)
        }
    }
}

extension MessageCenter {
    /// Shows why a request failed. The repositories throw `APIError` only; anything else
    /// has no text of its own.
    func showFailure(_ error: any Error) {
        guard let apiError = error as? APIError else {
            show(.key(.unknownErrorDescription), kind: .error)
            return
        }
        showError(apiError)
    }
}
