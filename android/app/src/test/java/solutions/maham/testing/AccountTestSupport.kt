package solutions.maham.testing

import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.LegalTranslations
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.repository.LegalRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.session.user
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceStore

/**
 * An account service that answers what the test tells it to and remembers what it was asked,
 * in order, as short texts such as `enableTwoFactor(123456)`. Until told otherwise the profile
 * and the permissions cannot be reached, which leaves a stored session as it is.
 */
class ScriptedAccountRepository : AccountRepository {

    val calls = mutableListOf<String>()

    var profileAnswer: suspend () -> User = { throw ApiException.NoConnection() }
    var permissionsAnswer: suspend () -> List<String> = { throw ApiException.NoConnection() }
    var changePasswordAnswer: suspend () -> Unit = { error("changePassword was not expected") }
    var setupAnswer: suspend () -> TwoFactorSetup = { error("beginTwoFactorSetup was not expected") }
    var enableAnswer: suspend () -> Unit = { error("enableTwoFactor was not expected") }
    var disableAnswer: suspend () -> Unit = { error("disableTwoFactor was not expected") }
    var languageAnswer: suspend (String) -> Unit = { error("updateLanguage was not expected") }
    var deletionAnswer: suspend () -> Unit = { error("requestAccountDeletion was not expected") }
    var verifyAnswer: suspend () -> Unit = { error("verifyTwoFactorCode was not expected") }

    override suspend fun profile(): User {
        calls += "profile"
        return profileAnswer()
    }

    override suspend fun rolePermissions(): List<String> {
        calls += "rolePermissions"
        return permissionsAnswer()
    }

    override suspend fun changePassword(currentPassword: String, newPassword: String, confirmPassword: String) {
        calls += "changePassword($currentPassword, $newPassword, $confirmPassword)"
        changePasswordAnswer()
    }

    override suspend fun beginTwoFactorSetup(): TwoFactorSetup {
        calls += "beginTwoFactorSetup"
        return setupAnswer()
    }

    override suspend fun enableTwoFactor(code: String) {
        calls += "enableTwoFactor($code)"
        enableAnswer()
    }

    override suspend fun disableTwoFactor(code: String) {
        calls += "disableTwoFactor($code)"
        disableAnswer()
    }

    override suspend fun verifyTwoFactorCode(code: String) {
        calls += "verifyTwoFactorCode($code)"
        verifyAnswer()
    }

    override suspend fun updateLanguage(languageCode: String) {
        calls += "updateLanguage($languageCode)"
        languageAnswer(languageCode)
    }

    override suspend fun requestAccountDeletion() {
        calls += "requestAccountDeletion"
        deletionAnswer()
    }
}

/** An auth service of which only the sign-out matters. */
class SignOutAuthRepository : AuthRepository {
    var signOutAnswer: suspend () -> Unit = {}
    var signOutCalls = 0

    override suspend fun signOut() {
        signOutCalls++
        signOutAnswer()
    }

    override suspend fun forceSignOut() = Unit

    override suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult = unused()

    override suspend fun signInWithTwoFactor(identifier: SignInIdentifier, password: String, code: String): SignInResult =
        unused()

    override suspend fun requestPasswordReset(identifier: SignInIdentifier): PasswordResetChallenge = unused()

    override suspend fun verifyOtp(code: String, token: String, purpose: OtpPurpose, type: Int): String = unused()

    override suspend fun resendOtp(token: String, type: Int): String = unused()

    override suspend fun resetPassword(token: String, type: Int, password: String, confirmPassword: String) = unused()

    private fun unused(): Nothing = error("Only sign-out is part of these tests")
}

class ScriptedDashboardRepository : DashboardRepository {
    var calls = 0
    var answer: suspend () -> DashboardSummary = { DashboardSummary() }

    override suspend fun summary(): DashboardSummary {
        calls++
        return answer()
    }
}

class ScriptedLegalRepository : LegalRepository {
    val calls = mutableListOf<Pair<LegalDocumentType, String>>()
    var answer: suspend (language: String) -> LegalDocument = { LegalDocument() }

    /** The pages the editor asked for in every language. */
    val translationCalls = mutableListOf<LegalDocumentType>()
    var translationsAnswer: suspend () -> LegalTranslations = { LegalTranslations() }

    /** What the editor saved, by page. */
    val saves = mutableListOf<Pair<LegalDocumentType, Map<String, String>>>()
    var saveAnswer: suspend () -> Unit = {}

    override suspend fun document(type: LegalDocumentType, languageCode: String): LegalDocument {
        calls += type to languageCode
        return answer(languageCode)
    }

    override suspend fun translations(type: LegalDocumentType): LegalTranslations {
        translationCalls += type
        return translationsAnswer()
    }

    override suspend fun save(type: LegalDocumentType, descriptions: Map<String, String>) {
        saves += type to descriptions
        saveAnswer()
    }
}

fun testUser(
    type: AccountType,
    name: String = "Aisha Rahman",
    email: String = "aisha@example.com",
    twoFactor: Boolean = false,
): User = User(
    id = "user-${type.value}",
    name = name,
    email = email,
    accountType = type,
    twoFactorStatus = if (twoFactor) 1 else 2,
)

/** A session that has been restored for [user] from storage, with the permission keys of the role. */
suspend fun signedInSession(
    user: User,
    vararg permissions: Permission,
    accounts: AccountRepository = ScriptedAccountRepository(),
    auth: AuthRepository = SignOutAuthRepository(),
    store: PreferenceStore = InMemoryPreferenceStore(),
    endListeners: Set<SessionEndListener> = emptySet(),
): SessionManager {
    val storage = SessionStorage(store)
    storage.saveUser(user)
    storage.savePermissions(permissions.map { it.key })
    return SessionManager(auth, accounts, InMemoryTokenStore(AuthTokens("access", "refresh")), storage, SessionEvents(), endListeners)
        .also { it.restore() }
}

fun pendingCountsOf(sessionManager: SessionManager, dashboard: DashboardRepository = ScriptedDashboardRepository()) =
    PendingCounts(dashboard) { sessionManager.state.value.user }

val testMediaUrls = MediaUrls(bucket = "example-bucket", region = "me-south-1")
