package solutions.maham.core.session

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys

@OptIn(ExperimentalCoroutinesApi::class)
class SessionManagerTest {

    private val tokens = InMemoryTokenStore()
    private val store = InMemoryPreferenceStore()
    private val storage = SessionStorage(store)
    private val events = SessionEvents()
    private val auth = FakeAuthRepository(tokens)
    private val accounts = FakeAccountRepository()
    private var listenerCalls = 0
    private val manager = SessionManager(
        auth = auth,
        accounts = accounts,
        tokens = tokens,
        storage = storage,
        events = events,
        endListeners = setOf(SessionEndListener { listenerCalls++ }),
    )

    private val identifier = SignInIdentifier.Email("someone@example.com")
    private val state: SessionState
        get() = manager.state.value

    /** What the HTTP layer does when the server refuses to renew the session. */
    private fun expireSession(): Nothing {
        tokens.clear()
        events.notifyEnded(SessionEndReason.REFRESH_REFUSED)
        throw ApiException.SessionEnded()
    }

    private fun TestScope.followSessionEnd() {
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { manager.collectSessionEnd() }
    }

    /** A start with nothing stored. The count restarts so that tests see only what follows. */
    private suspend fun startSignedOut() {
        manager.restore()
        listenerCalls = 0
    }

    private suspend fun signInAs(type: AccountType, vararg permissions: String): User {
        val user = user(type)
        auth.signInAnswer = { SignInResult.SignedIn(user) }
        accounts.permissionsAnswer = { permissions.toList() }
        manager.signIn(identifier, "password")
        return user
    }

    @Test
    fun `starts in launching`() {
        assertEquals(SessionState.Launching, state)
    }

    @Test
    fun `restore without tokens is signed out and makes no request`() = runTest {
        storage.saveUser(user(AccountType.GUARD))
        storage.savePermissions(listOf("site_list"))

        manager.restore()

        assertEquals(SessionState.SignedOut, state)
        assertEquals(0, accounts.profileCalls)
        assertNull("a user without tokens is a leftover and is removed", storage.user())
        assertEquals(emptySet<String>(), storage.permissions())
        assertEquals("holders of session data are told to drop leftovers too", 1, listenerCalls)
    }

    @Test
    fun `restore with tokens and a stored user signs in at once and then refreshes the profile`() = runTest {
        val stored = user(AccountType.SITE_SUPERVISOR, name = "Stored")
        val fresh = user(AccountType.SITE_SUPERVISOR, name = "Fresh")
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(stored)
        val answer = CompletableDeferred<User>()
        accounts.profileAnswer = { answer.await() }

        val restoring = launch { manager.restore() }
        runCurrent()
        assertEquals(SessionState.SignedIn(stored), state)

        answer.complete(fresh)
        restoring.join()
        assertEquals(SessionState.SignedIn(fresh), state)
        assertEquals(fresh, storage.user())
        assertEquals("only a company role asks for permissions", 0, accounts.permissionCalls)
    }

    @Test
    fun `restore with tokens but no stored user waits for the profile`() = runTest {
        val fresh = user(AccountType.GUARD)
        tokens.write(DUMMY_TOKENS)
        val answer = CompletableDeferred<User>()
        accounts.profileAnswer = { answer.await() }

        val restoring = launch { manager.restore() }
        runCurrent()
        assertEquals(SessionState.Launching, state)

        answer.complete(fresh)
        restoring.join()
        assertEquals(SessionState.SignedIn(fresh), state)
        assertEquals(fresh, storage.user())
    }

    @Test
    fun `restore of a company role uses the stored permissions first and then the fresh ones`() = runTest {
        val stored = user(AccountType.COMPANY_ROLE)
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(stored)
        storage.savePermissions(listOf("employee_list"))
        val answer = CompletableDeferred<User>()
        accounts.profileAnswer = { answer.await() }
        accounts.permissionsAnswer = { listOf("employee_list", "site_list") }

        val restoring = launch { manager.restore() }
        runCurrent()
        assertEquals(SessionState.SignedIn(stored, setOf("employee_list")), state)

        answer.complete(stored)
        restoring.join()
        assertEquals(SessionState.SignedIn(stored, setOf("employee_list", "site_list")), state)
        assertEquals(setOf("employee_list", "site_list"), storage.permissions())
    }

    @Test
    fun `restore keeps the stored permissions when their refresh fails`() = runTest {
        val stored = user(AccountType.COMPANY_ROLE)
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(stored)
        storage.savePermissions(listOf("employee_list"))
        accounts.profileAnswer = { stored }
        accounts.permissionsAnswer = { throw ApiException.Timeout() }

        manager.restore()

        assertEquals(SessionState.SignedIn(stored, setOf("employee_list")), state)
    }

    @Test
    fun `restore with an expired session signs out and clears what was stored`() = runTest {
        followSessionEnd()
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(user(AccountType.COMPANY_ROLE))
        storage.savePermissions(listOf("employee_list"))
        accounts.profileAnswer = { expireSession() }

        manager.restore()
        runCurrent()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
        assertNull(storage.user())
        assertEquals(emptySet<String>(), storage.permissions())
        assertEquals("the session ends once, whichever path notices first", 1, listenerCalls)
    }

    @Test
    fun `restore with an expired session signs out even when nobody collects the signal`() = runTest {
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(user(AccountType.GUARD))
        accounts.profileAnswer = { expireSession() }

        manager.restore()

        assertEquals(SessionState.SignedOut, state)
        assertNull(storage.user())
    }

    @Test
    fun `restore without network stays signed in with the stored user`() = runTest {
        val stored = user(AccountType.COMPANY_ROLE)
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(stored)
        storage.savePermissions(listOf("employee_list"))
        accounts.profileAnswer = { throw ApiException.NoConnection() }

        manager.restore()

        assertEquals(SessionState.SignedIn(stored, setOf("employee_list")), state)
        assertEquals(DUMMY_TOKENS, tokens.read())
        assertEquals(stored, storage.user())
        assertEquals(0, auth.forceSignOutCalls)
    }

    @Test
    fun `restore stays signed in when the profile request fails for any reason but the session`() = runTest {
        val stored = user(AccountType.GUARD)
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(stored)
        accounts.profileAnswer = { throw ApiException.Http(status = 500, serverMessage = null) }

        manager.restore()

        assertEquals(SessionState.SignedIn(stored), state)
    }

    @Test
    fun `restore without network and without a stored user gives the session up`() = runTest {
        tokens.write(DUMMY_TOKENS)
        accounts.profileAnswer = { throw ApiException.NoConnection() }

        manager.restore()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
        assertEquals(1, auth.forceSignOutCalls)
    }

    @Test
    fun `restore refuses a stored account type that may not use the app`() = runTest {
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(user(AccountType.SITE_MANAGEMENT))

        manager.restore()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
        assertEquals(0, accounts.profileCalls)
    }

    @Test
    fun `restore refuses a profile whose account type may not use the app`() = runTest {
        tokens.write(DUMMY_TOKENS)
        accounts.profileAnswer = { user(AccountType.ADMIN) }

        manager.restore()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
    }

    @Test
    fun `restore runs once`() = runTest {
        startSignedOut()
        tokens.write(DUMMY_TOKENS)
        storage.saveUser(user(AccountType.GUARD))

        manager.restore()

        assertEquals(SessionState.SignedOut, state)
    }

    @Test
    fun `sign-in of a guard stores the user and asks for no permissions`() = runTest {
        startSignedOut()
        val user = user(AccountType.GUARD)
        auth.signInAnswer = { SignInResult.SignedIn(user) }

        val result = manager.signIn(identifier, "password")

        assertEquals(SignInResult.SignedIn(user), result)
        assertEquals(SessionState.SignedIn(user), state)
        assertEquals(user, storage.user())
        assertEquals(0, accounts.permissionCalls)
    }

    @Test
    fun `sign-in of a company role loads its permissions before the state changes`() = runTest {
        startSignedOut()

        val user = signInAs(AccountType.COMPANY_ROLE, "company_dashboard", "employee_list")

        assertEquals(SessionState.SignedIn(user, setOf("company_dashboard", "employee_list")), state)
        assertEquals(setOf("company_dashboard", "employee_list"), storage.permissions())
        assertEquals(1, accounts.permissionCalls)
    }

    @Test
    fun `sign-in of a company role succeeds without permissions when their request fails`() = runTest {
        startSignedOut()
        val user = user(AccountType.COMPANY_ROLE)
        auth.signInAnswer = { SignInResult.SignedIn(user) }
        accounts.permissionsAnswer = { throw ApiException.NoConnection() }

        manager.signIn(identifier, "password")

        assertEquals(SessionState.SignedIn(user), state)
    }

    @Test
    fun `sign-in fails when the session ends while the permissions load`() = runTest {
        startSignedOut()
        auth.signInAnswer = { SignInResult.SignedIn(user(AccountType.COMPANY_ROLE)) }
        accounts.permissionsAnswer = { expireSession() }

        try {
            manager.signIn(identifier, "password")
            fail("Expected the sign-in to fail")
        } catch (_: ApiException.SessionEnded) {
        }

        assertEquals(SessionState.SignedOut, state)
        assertNull(storage.user())
    }

    @Test
    fun `a failed sign-in changes nothing`() = runTest {
        startSignedOut()
        auth.signInAnswer = { throw ApiException.Http(status = 404, serverMessage = "User not found") }

        try {
            manager.signIn(identifier, "password")
            fail("Expected the sign-in to fail")
        } catch (failure: ApiException.Http) {
            assertEquals(404, failure.status)
        }

        assertEquals(SessionState.SignedOut, state)
        assertNull(storage.user())
    }

    @Test
    fun `a refused account type stays signed out and stores nothing`() = runTest {
        startSignedOut()
        auth.signInAnswer = { SignInResult.AccountTypeRefused(AccountType.SITE_MANAGEMENT) }

        val result = manager.signIn(identifier, "password")

        assertEquals(SignInResult.AccountTypeRefused(AccountType.SITE_MANAGEMENT), result)
        assertEquals(SessionState.SignedOut, state)
        assertNull(storage.user())
        assertNull(tokens.read())
    }

    @Test
    fun `two-factor sign-in goes through pending to signed in`() = runTest {
        startSignedOut()
        val user = user(AccountType.COMPANY)
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        auth.twoFactorAnswer = { code -> if (code == "123456") SignInResult.SignedIn(user) else error("wrong code") }

        assertEquals(SignInResult.TwoFactorRequired, manager.signIn(identifier, "password"))
        val pending = state as SessionState.TwoFactorPending
        assertEquals(identifier, pending.identifier)
        assertNull("nothing is stored while the code is pending", tokens.read())

        assertEquals(SignInResult.SignedIn(user), manager.confirmTwoFactor("123456"))
        assertEquals(SessionState.SignedIn(user), state)
        assertEquals(identifier to "password", auth.lastTwoFactorCredentials)
        assertEquals(user, storage.user())
    }

    @Test
    fun `a wrong two-factor code keeps the challenge open`() = runTest {
        startSignedOut()
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        auth.twoFactorAnswer = { throw ApiException.Http(status = 400, serverMessage = "Invalid code") }
        manager.signIn(identifier, "password")

        try {
            manager.confirmTwoFactor("000000")
            fail("Expected the code to be refused")
        } catch (failure: ApiException.Http) {
            assertEquals(400, failure.status)
        }

        assertTrue(state is SessionState.TwoFactorPending)
    }

    @Test
    fun `cancelling the two-factor challenge returns to signed out`() = runTest {
        startSignedOut()
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        manager.signIn(identifier, "password")

        manager.cancelTwoFactor()

        assertEquals(SessionState.SignedOut, state)
    }

    @Test
    fun `confirming a code without a pending challenge is a programming error`() = runTest {
        startSignedOut()

        try {
            manager.confirmTwoFactor("123456")
            fail("Expected IllegalStateException")
        } catch (_: IllegalStateException) {
        }
    }

    @Test
    fun `the pending state does not render the credentials`() {
        val pending = SessionState.TwoFactorPending(identifier, "dummy-password")

        assertFalse(pending.toString().contains("dummy-password"))
        assertFalse(pending.toString().contains(identifier.address))
    }

    @Test
    fun `sign-out clears the session and keeps the device settings`() = runTest {
        startSignedOut()
        signInAs(AccountType.COMPANY_ROLE, "employee_list")
        store.putBoolean("is_guard_check_in", true)
        store.putString("site_qr_key_site-1", "qr")
        store.putBoolean(PreferenceKeys.SHOW_INTRO, false)
        store.putString(PreferenceKeys.LANGUAGE_CODE, "ar")
        store.putBoolean(PreferenceKeys.NOTIFICATION_STATUS, false)
        store.putString(PreferenceKeys.THEME_MODE, "dark")
        store.putString(PreferenceKeys.DEVICE_ID, "device-1")

        manager.signOut()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
        assertNull(storage.user())
        assertEquals(emptySet<String>(), storage.permissions())
        assertNull(store.string(PreferenceKeys.USER))
        assertNull(store.string(PreferenceKeys.ROLE_PERMISSION_LIST))
        assertNull(store.boolean("is_guard_check_in"))
        assertNull(store.string("site_qr_key_site-1"))
        assertEquals(1, listenerCalls)
        assertEquals(1, auth.signOutCalls)

        assertEquals(false, store.boolean(PreferenceKeys.SHOW_INTRO))
        assertEquals("ar", store.string(PreferenceKeys.LANGUAGE_CODE))
        assertEquals(false, store.boolean(PreferenceKeys.NOTIFICATION_STATUS))
        assertEquals("dark", store.string(PreferenceKeys.THEME_MODE))
        assertEquals("device-1", store.string(PreferenceKeys.DEVICE_ID))
    }

    @Test
    fun `sign-in and sign-out forget the filters of the lists`() = runTest {
        startSignedOut()
        manager.filterMemory.remember(String::class, String::class, "pending", unfiltered = "")

        signInAs(AccountType.COMPANY)
        assertNull("a new sign-in starts without earlier filters", manager.filterMemory.recall(String::class, String::class))

        manager.filterMemory.remember(String::class, String::class, "pending", unfiltered = "")
        manager.signOut()
        assertNull(manager.filterMemory.recall(String::class, String::class))
    }

    @Test
    fun `the last three reasons are kept on the device, newest first and once each, until sign-out`() = runTest {
        startSignedOut()
        signInAs(AccountType.SITE_SUPERVISOR)

        listOf("Late", "No photo", " late ", "Wrong site", "Outside the shift", "  ").forEach { manager.recentReasons.remember(it) }

        assertEquals(listOf("Outside the shift", "Wrong site", "late"), manager.recentReasons.all())
        assertEquals("kept on the device", listOf("Outside the shift", "Wrong site", "late"), SessionStorage(store).recentReasons())
        manager.signOut()
        assertTrue(manager.recentReasons.all().isEmpty())
    }

    @Test
    fun `a sign-out the server does not confirm keeps the filters of the lists`() = runTest {
        startSignedOut()
        signInAs(AccountType.GUARD)
        manager.filterMemory.remember(String::class, String::class, "pending", unfiltered = "")
        auth.signOutFailure = ApiException.NoConnection()

        try {
            manager.signOut()
            fail("Expected the sign-out to fail")
        } catch (_: ApiException.NoConnection) {
        }

        assertEquals("pending", manager.filterMemory.recall(String::class, String::class))
    }

    @Test
    fun `sign-out that the server does not confirm keeps the user signed in`() = runTest {
        startSignedOut()
        val user = signInAs(AccountType.GUARD)
        auth.signOutFailure = ApiException.NoConnection()

        try {
            manager.signOut()
            fail("Expected the sign-out to fail")
        } catch (_: ApiException.NoConnection) {
        }

        assertEquals(SessionState.SignedIn(user), state)
        assertEquals(DUMMY_TOKENS, tokens.read())
        assertEquals(user, storage.user())
        assertEquals(0, listenerCalls)
    }

    @Test
    fun `sign-out of a session the server has already ended still signs out`() = runTest {
        startSignedOut()
        signInAs(AccountType.GUARD)
        auth.signOutFailure = ApiException.SessionEnded()

        manager.signOut()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
        assertNull(storage.user())
    }

    @Test
    fun `forced sign-out clears the session`() = runTest {
        startSignedOut()
        signInAs(AccountType.SITE_SUPERVISOR)

        manager.forceSignOut()

        assertEquals(SessionState.SignedOut, state)
        assertNull(tokens.read())
        assertNull(storage.user())
        assertEquals(1, auth.forceSignOutCalls)
        assertEquals(1, listenerCalls)
    }

    @Test
    fun `the session-ended signal signs the user out`() = runTest {
        followSessionEnd()
        startSignedOut()
        signInAs(AccountType.COMPANY_ROLE, "employee_list")
        store.putBoolean("is_guard_check_in", true)

        tokens.clear()
        events.notifyEnded(SessionEndReason.REFRESH_REFUSED)
        runCurrent()

        assertEquals(SessionState.SignedOut, state)
        assertNull(storage.user())
        assertEquals(emptySet<String>(), storage.permissions())
        assertNull(store.boolean("is_guard_check_in"))
        assertEquals("the local push token is dropped as in any forced sign-out", 1, auth.forceSignOutCalls)
        assertEquals(1, listenerCalls)
    }

    @Test
    fun `the session-ended signal for a missing refresh token signs the user out too`() = runTest {
        followSessionEnd()
        startSignedOut()
        signInAs(AccountType.GUARD)

        tokens.clear()
        events.notifyEnded(SessionEndReason.REFRESH_TOKEN_MISSING)
        runCurrent()

        assertEquals(SessionState.SignedOut, state)
    }

    @Test
    fun `a session-ended signal about an earlier session does not end the new one`() = runTest {
        followSessionEnd()
        startSignedOut()
        val user = signInAs(AccountType.GUARD)

        events.notifyEnded(SessionEndReason.REFRESH_REFUSED)
        runCurrent()

        assertEquals(SessionState.SignedIn(user), state)
        assertEquals(0, auth.forceSignOutCalls)
    }

    @Test
    fun `the session-ended signal leaves a pending two-factor challenge alone`() = runTest {
        followSessionEnd()
        startSignedOut()
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        manager.signIn(identifier, "password")

        events.notifyEnded(SessionEndReason.REFRESH_REFUSED)
        runCurrent()

        assertTrue(state is SessionState.TwoFactorPending)
    }

    @Test
    fun `signing in again after a sign-out works in the same process`() = runTest {
        followSessionEnd()
        startSignedOut()
        signInAs(AccountType.COMPANY_ROLE, "employee_list")
        manager.signOut()

        val guard = signInAs(AccountType.GUARD)

        assertEquals(SessionState.SignedIn(guard), state)
        assertEquals(emptySet<String>(), storage.permissions())
    }

    @Test
    fun `permission refresh replaces the keys of a company role`() = runTest {
        startSignedOut()
        val user = signInAs(AccountType.COMPANY_ROLE, "employee_list")
        accounts.permissionsAnswer = { listOf("site_list", "policy_List") }

        manager.refreshPermissions()

        assertEquals(SessionState.SignedIn(user, setOf("site_list", "policy_List")), state)
        assertEquals(setOf("site_list", "policy_List"), storage.permissions())
    }

    @Test
    fun `permission refresh is not sent for the company, a site supervisor or a guard`() = runTest {
        startSignedOut()
        for (type in listOf(AccountType.COMPANY, AccountType.SITE_SUPERVISOR, AccountType.GUARD)) {
            signInAs(type)
            manager.refreshPermissions()
            manager.signOut()
        }

        assertEquals(0, accounts.permissionCalls)
    }

    @Test
    fun `a failed permission refresh keeps the old keys`() = runTest {
        startSignedOut()
        val user = signInAs(AccountType.COMPANY_ROLE, "employee_list")
        accounts.permissionsAnswer = { throw ApiException.NoConnection() }

        try {
            manager.refreshPermissions()
            fail("Expected the refresh to fail")
        } catch (_: ApiException.NoConnection) {
        }

        assertEquals(SessionState.SignedIn(user, setOf("employee_list")), state)
    }

    @Test
    fun `a permission refresh that is requested while one is running is dropped`() = runTest {
        startSignedOut()
        signInAs(AccountType.COMPANY_ROLE, "employee_list")
        val answer = CompletableDeferred<List<String>>()
        accounts.permissionsAnswer = { answer.await() }

        val first = launch { manager.refreshPermissions() }
        runCurrent()
        manager.refreshPermissions()
        answer.complete(listOf("site_list"))
        first.join()

        assertEquals("one at sign-in, one refresh", 2, accounts.permissionCalls)
        assertEquals(setOf("site_list"), (state as SessionState.SignedIn).permissions)
    }

    @Test
    fun `a permission answer that arrives after the sign-out is not applied`() = runTest {
        startSignedOut()
        signInAs(AccountType.COMPANY_ROLE, "employee_list")
        val answer = CompletableDeferred<List<String>>()
        accounts.permissionsAnswer = { answer.await() }

        val refreshing = launch { manager.refreshPermissions() }
        runCurrent()
        manager.signOut()
        answer.complete(listOf("site_list"))
        refreshing.join()

        assertEquals(SessionState.SignedOut, state)
        assertEquals(emptySet<String>(), storage.permissions())
    }

    @Test
    fun `profile refresh publishes and stores the new user and keeps the permissions`() = runTest {
        startSignedOut()
        signInAs(AccountType.COMPANY_ROLE, "employee_list")
        val fresh = user(AccountType.COMPANY_ROLE, name = "Renamed")
        accounts.profileAnswer = { fresh }

        manager.refreshProfile()

        assertEquals(SessionState.SignedIn(fresh, setOf("employee_list")), state)
        assertEquals(fresh, storage.user())
        assertEquals("a profile refresh of a company role also refreshes the keys", 2, accounts.permissionCalls)
    }

    @Test
    fun `profile refresh keeps the account type when the profile carries none`() = runTest {
        startSignedOut()
        signInAs(AccountType.GUARD)
        accounts.profileAnswer = { user(AccountType.UNKNOWN, name = "Renamed") }

        manager.refreshProfile()

        val signedIn = state as SessionState.SignedIn
        assertEquals(AccountType.GUARD, signedIn.accountType)
        assertEquals("Renamed", signedIn.user.name)
    }

    @Test
    fun `a profile answer that arrives after the sign-out is not applied`() = runTest {
        startSignedOut()
        signInAs(AccountType.GUARD)
        val answer = CompletableDeferred<User>()
        accounts.profileAnswer = { answer.await() }

        val refreshing = launch { manager.refreshProfile() }
        runCurrent()
        manager.signOut()
        answer.complete(user(AccountType.GUARD, name = "Late"))
        refreshing.join()

        assertEquals(SessionState.SignedOut, state)
        assertNull(storage.user())
    }

    @Test
    fun `a local change of the user is published and stored`() = runTest {
        startSignedOut()
        signInAs(AccountType.GUARD)

        manager.updateUser { it.copy(language = "ur") }

        assertEquals("ur", state.user?.language)
        assertEquals("ur", storage.user()?.language)
    }

    @Test
    fun `the state exposes user and account type only while signed in`() = runTest {
        assertNull(state.user)
        assertNull(state.accountType)
        manager.restore()

        val user = signInAs(AccountType.SITE_SUPERVISOR)

        assertSame(user, state.user)
        assertEquals(AccountType.SITE_SUPERVISOR, state.accountType)
    }

    @Test
    fun `a stored user that cannot be read counts as missing`() = runTest {
        store.putString(PreferenceKeys.USER, "not json")
        store.putString(PreferenceKeys.ROLE_PERMISSION_LIST, "{")

        assertNull(storage.user())
        assertEquals(emptySet<String>(), storage.permissions())
    }
}
