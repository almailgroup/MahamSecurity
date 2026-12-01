package solutions.maham.navigation

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestDispatcher
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.rules.TestWatcher
import org.junit.runner.Description
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.settings.LocaleApplier
import solutions.maham.core.settings.ThemeApplier
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceStore

/** ViewModels run on the main dispatcher; this makes it an immediate one for a test. */
@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule(private val dispatcher: TestDispatcher = UnconfinedTestDispatcher()) : TestWatcher() {
    override fun starting(description: Description) = Dispatchers.setMain(dispatcher)

    override fun finished(description: Description) = Dispatchers.resetMain()
}

class FakeAuthRepository(var signInResult: SignInResult = SignInResult.TwoFactorRequired) : AuthRepository {
    override suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult = signInResult

    override suspend fun signInWithTwoFactor(identifier: SignInIdentifier, password: String, code: String): SignInResult =
        throw UnsupportedOperationException()

    override suspend fun requestPasswordReset(identifier: SignInIdentifier): PasswordResetChallenge =
        throw UnsupportedOperationException()

    override suspend fun verifyOtp(code: String, token: String, purpose: OtpPurpose, type: Int): String =
        throw UnsupportedOperationException()

    override suspend fun resendOtp(token: String, type: Int): String = throw UnsupportedOperationException()

    override suspend fun resetPassword(token: String, type: Int, password: String, confirmPassword: String) =
        throw UnsupportedOperationException()

    override suspend fun signOut() = Unit

    override suspend fun forceSignOut() = Unit
}

/** An account service that cannot be reached, which leaves a restored session as it was stored. */
class OfflineAccountRepository : AccountRepository {
    override suspend fun profile(): User = throw ApiException.NoConnection()

    override suspend fun rolePermissions(): List<String> = throw ApiException.NoConnection()

    override suspend fun changePassword(currentPassword: String, newPassword: String, confirmPassword: String) =
        throw UnsupportedOperationException()

    override suspend fun beginTwoFactorSetup(): TwoFactorSetup = throw UnsupportedOperationException()

    override suspend fun enableTwoFactor(code: String) = throw UnsupportedOperationException()

    override suspend fun disableTwoFactor(code: String) = throw UnsupportedOperationException()

    override suspend fun verifyTwoFactorCode(code: String) = throw UnsupportedOperationException()

    override suspend fun updateLanguage(languageCode: String) = throw UnsupportedOperationException()

    override suspend fun requestAccountDeletion() = throw UnsupportedOperationException()
}

/** A session manager on fakes. Give it [storedUser] to make `restore()` end signed in. */
suspend fun testSessionManager(
    store: PreferenceStore = InMemoryPreferenceStore(),
    storedUser: User? = null,
    auth: AuthRepository = FakeAuthRepository(),
): SessionManager {
    val tokens = InMemoryTokenStore()
    val storage = SessionStorage(store)
    if (storedUser != null) {
        tokens.write(AuthTokens("access", "refresh"))
        storage.saveUser(storedUser)
    }
    return SessionManager(auth, OfflineAccountRepository(), tokens, storage, SessionEvents())
}

fun guard(id: String = "guard-1") = User(id = id, accountType = AccountType.GUARD)

class RecordingLocaleApplier : LocaleApplier {
    val applied = mutableListOf<String>()

    override fun appliedLanguageTag(): String? = applied.lastOrNull()

    override fun apply(languageTag: String) {
        applied += languageTag
    }
}

class RecordingThemeApplier : ThemeApplier {
    val applied = mutableListOf<ThemeMode>()

    override fun apply(mode: ThemeMode) {
        applied += mode
    }
}
