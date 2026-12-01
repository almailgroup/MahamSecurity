package solutions.maham.core.push

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.SignInResult
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.FakeDevice
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.DUMMY_TOKENS
import solutions.maham.core.session.FakeAccountRepository
import solutions.maham.core.session.FakeAuthRepository
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.session.user
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys

@OptIn(ExperimentalCoroutinesApi::class)
class PushTokenRegistrationTest {

    private class RecordingNotifications : NotificationRepository {
        val registered = mutableListOf<Pair<String, String>>()
        var failure: ApiException? = null

        override suspend fun registerPushToken(pushToken: String, deviceId: String) {
            failure?.let { throw it }
            registered += pushToken to deviceId
        }

        override suspend fun list(page: Int, pageSize: Int): List<AppNotification> = emptyList()

        override suspend fun markRead(notificationId: String) = Unit

        override suspend fun markAllRead() = Unit

        override suspend fun delete(notificationId: String) = Unit

        override suspend fun deleteAll() = Unit
    }

    private val preferences = InMemoryPreferenceStore()
    private val tokens = InMemoryTokenStore()
    private val auth = FakeAuthRepository(tokens)
    private val accounts = FakeAccountRepository()
    private val storage = SessionStorage(preferences)
    private val manager = SessionManager(auth, accounts, tokens, storage, SessionEvents())
    private val notifications = RecordingNotifications()
    private val reconnections = MutableSharedFlow<Unit>(extraBufferCapacity = 4)
    private val registration =
        PushTokenRegistration(manager, tokens, FakeDevice(id = "device-1"), notifications, preferences, reconnections)

    private fun TestScope.start() {
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { registration.run() }
    }

    private suspend fun signIn() {
        manager.restore()
        auth.signInAnswer = { SignInResult.SignedIn(user(AccountType.GUARD)) }
        manager.signIn(SignInIdentifier.Email("someone@example.com"), "password")
    }

    private suspend fun pending(): String? = preferences.string(PreferenceKeys.PENDING_PUSH_TOKEN)

    @Test
    fun `a new token while signed in is sent with the device id`() = runTest {
        start()
        signIn()

        registration.onTokenChanged("token-2")

        assertEquals(listOf("token-2" to "device-1"), notifications.registered)
        assertNull(pending())
    }

    @Test
    fun `a token while nobody is signed in waits for the next sign-in, which carries its own`() = runTest {
        start()
        manager.restore()

        registration.onTokenChanged("token-2")
        signIn()

        assertTrue(notifications.registered.isEmpty())
        assertNull(pending())
    }

    @Test
    fun `a token that arrives during start-up is sent once the session is restored`() = runTest {
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(user(AccountType.GUARD))
        accounts.profileAnswer = { user(AccountType.GUARD) }
        start()

        registration.onTokenChanged("token-2")
        assertTrue(notifications.registered.isEmpty())

        manager.restore()

        assertEquals(listOf("token-2" to "device-1"), notifications.registered)
    }

    @Test
    fun `a token that arrives during a start-up that ends signed out is dropped`() = runTest {
        start()

        registration.onTokenChanged("token-2")
        manager.restore()

        assertTrue(manager.state.value is SessionState.SignedOut)
        assertNull(pending())
    }

    @Test
    fun `a token that could not be sent goes again when the socket reconnects`() = runTest {
        start()
        signIn()
        notifications.failure = ApiException.NoConnection()

        registration.onTokenChanged("token-2")
        assertEquals("token-2", pending())

        notifications.failure = null
        reconnections.emit(Unit)

        assertEquals(listOf("token-2" to "device-1"), notifications.registered)
        assertNull(pending())
    }

    @Test
    fun `a sign-out drops a token that was not sent`() = runTest {
        start()
        signIn()
        notifications.failure = ApiException.NoConnection()
        registration.onTokenChanged("token-2")

        manager.signOut()
        notifications.failure = null
        reconnections.emit(Unit)

        assertNull(pending())
        assertTrue(notifications.registered.isEmpty())
    }

    @Test
    fun `a token issued once the session tokens are gone belongs to nobody`() = runTest {
        start()
        signIn()
        // What a sign-out does first; deleting the push token then makes the service issue a new one.
        tokens.clear()

        registration.onTokenChanged("token-3")

        assertTrue(notifications.registered.isEmpty())
    }

    @Test
    fun `a blank token is not a token`() = runTest {
        start()
        signIn()

        registration.onTokenChanged(" ")

        assertTrue(notifications.registered.isEmpty())
        assertNull(pending())
    }
}
