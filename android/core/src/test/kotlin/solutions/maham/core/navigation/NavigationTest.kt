package solutions.maham.core.navigation

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination.HOME
import solutions.maham.core.navigation.MainDestination.INSTRUCTION
import solutions.maham.core.navigation.MainDestination.SETTING
import solutions.maham.core.navigation.MainDestination.SHIFT
import solutions.maham.core.navigation.MainDestination.SHIFTING
import solutions.maham.core.navigation.MainDestination.TASKS
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.SessionState

private fun signedIn(type: AccountType, id: String = "user-1", name: String = "Test User"): SessionState.SignedIn =
    SessionState.SignedIn(User(id = id, name = name, accountType = type))

class MainDestinationTest {

    @Test
    fun `the company and its staff get Home, Shifting, Instruction, Setting`() {
        val expected = listOf(HOME, SHIFTING, INSTRUCTION, SETTING)

        assertEquals(expected, MainDestination.forAccountType(AccountType.COMPANY))
        assertEquals(expected, MainDestination.forAccountType(AccountType.COMPANY_ROLE))
    }

    @Test
    fun `a site supervisor and a guard get Home, Tasks, Shift, Setting`() {
        val expected = listOf(HOME, TASKS, SHIFT, SETTING)

        assertEquals(expected, MainDestination.forAccountType(AccountType.SITE_SUPERVISOR))
        assertEquals(expected, MainDestination.forAccountType(AccountType.GUARD))
    }

    @Test
    fun `no user and every other account type get only Home and Setting`() {
        val expected = listOf(HOME, SETTING)
        val others = listOf(null, AccountType.ADMIN, AccountType.SUB_ADMIN, AccountType.SITE_MANAGEMENT, AccountType.UNKNOWN)

        for (type in others) assertEquals(expected, MainDestination.forAccountType(type))
    }

    @Test
    fun `every destination has its own typed route and path`() {
        assertEquals(
            mapOf(
                HOME to "/home/tab/home",
                TASKS to "/home/tab/tasks",
                SHIFT to "/home/tab/shift",
                SHIFTING to "/home/tab/shifting",
                INSTRUCTION to "/home/tab/instruction",
                SETTING to "/home/tab/setting",
            ),
            MainDestination.entries.associateWith { it.path },
        )
        assertEquals(MainDestination.entries.size, MainDestination.entries.map { it.route }.toSet().size)
        for (destination in MainDestination.entries) {
            assertEquals(destination, MainDestination.fromPath(destination.path))
            assertEquals("/home/tab/${destination.id}", destination.path)
        }
        assertNull(MainDestination.fromPath("/home/instruction"))
    }

    @Test
    fun `the start-up routes keep the Flutter paths`() {
        assertEquals("/", AppRoute.Launch.path)
        assertEquals("/intro", AppRoute.Intro.path)
        assertEquals("/login", AppRoute.SignIn.path)
        assertEquals("/login/google-auth-verify", AppRoute.TwoFactorChallenge.path)
        assertEquals("/home", AppRoute.Main.path)
    }

    @Test
    fun `routes can be serialized, which type-safe navigation needs`() {
        val routes = listOf(AppRoute.Launch, AppRoute.Intro, AppRoute.SignIn, AppRoute.TwoFactorChallenge, AppRoute.Main) +
            MainDestination.entries.map { it.route }

        for (route in routes) {
            val text = Json.encodeToString(AppRoute.serializer(), route)
            assertEquals(route, Json.decodeFromString(AppRoute.serializer(), text))
        }
    }
}

class EntryRouteTest {

    @Test
    fun `while launching the launch screen stays`() {
        assertEquals(AppRoute.Launch, entryRoute(SessionState.Launching, introPending = true))
        assertEquals(AppRoute.Launch, entryRoute(SessionState.Launching, introPending = false))
    }

    @Test
    fun `signed out goes to the intro first and to sign-in once the intro is done`() {
        assertEquals(AppRoute.Intro, entryRoute(SessionState.SignedOut, introPending = true))
        assertEquals(AppRoute.SignIn, entryRoute(SessionState.SignedOut, introPending = false))
    }

    @Test
    fun `a pending code goes to the two-factor challenge`() {
        val pending = SessionState.TwoFactorPending(SignInIdentifier.Email("someone@example.com"), "password")

        assertEquals(AppRoute.TwoFactorChallenge, entryRoute(pending, introPending = false))
    }

    @Test
    fun `signed in goes to the shell even if the intro was never seen`() {
        assertEquals(AppRoute.Main, entryRoute(signedIn(AccountType.GUARD), introPending = true))
        assertEquals(AppRoute.Main, entryRoute(signedIn(AccountType.COMPANY), introPending = false))
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class MainNavigatorTest {

    private val navigator = MainNavigator()
    private val state: MainNavigationState
        get() = navigator.state.value

    @Test
    fun `before anyone is signed in the bar has Home and Setting with Home selected`() {
        assertEquals(MainNavigationState(listOf(HOME, SETTING), HOME), state)
    }

    @Test
    fun `the bar follows the account type of the session`() {
        navigator.onSessionChanged(signedIn(AccountType.GUARD))
        assertEquals(MainNavigationState(listOf(HOME, TASKS, SHIFT, SETTING), HOME), state)

        navigator.onSessionChanged(SessionState.SignedOut)
        assertEquals(MainNavigationState(listOf(HOME, SETTING), HOME), state)

        navigator.onSessionChanged(signedIn(AccountType.COMPANY_ROLE))
        assertEquals(MainNavigationState(listOf(HOME, SHIFTING, INSTRUCTION, SETTING), HOME), state)
    }

    @Test
    fun `a destination of the bar can be selected, another one cannot`() {
        navigator.onSessionChanged(signedIn(AccountType.GUARD))

        assertTrue(navigator.select(TASKS))
        assertEquals(TASKS, state.selected)

        assertFalse(navigator.select(SHIFTING))
        assertEquals(TASKS, state.selected)
    }

    @Test
    fun `only a tap on another tab of the bar counts as switching tabs`() {
        navigator.onSessionChanged(signedIn(AccountType.GUARD))

        // The bar ticks for these: the user moves to another tab.
        assertTrue(state.isSwitchTo(TASKS))
        assertTrue(state.isSwitchTo(SETTING))
        // Tapping the tab already shown again is not a switch.
        assertFalse(state.isSwitchTo(HOME))
        // A destination this bar does not offer cannot be switched to.
        assertFalse(state.isSwitchTo(SHIFTING))

        navigator.select(TASKS)
        assertFalse(state.isSwitchTo(TASKS))
        assertTrue(state.isSwitchTo(HOME))
    }

    @Test
    fun `back on another tab selects Home, back on Home is left to the caller`() {
        navigator.onSessionChanged(signedIn(AccountType.COMPANY))
        navigator.select(INSTRUCTION)

        assertTrue(navigator.handleBack())
        assertEquals(HOME, state.selected)
        assertFalse(navigator.handleBack())
        assertEquals(HOME, state.selected)
    }

    @Test
    fun `a profile refresh keeps the selected tab`() {
        navigator.onSessionChanged(signedIn(AccountType.SITE_SUPERVISOR))
        navigator.select(SHIFT)

        navigator.onSessionChanged(signedIn(AccountType.SITE_SUPERVISOR, name = "Renamed"))

        assertEquals(SHIFT, state.selected)
    }

    @Test
    fun `every sign-in starts on Home, also after a sign-out in the same process`() {
        navigator.onSessionChanged(signedIn(AccountType.COMPANY))
        navigator.select(SETTING)

        navigator.onSessionChanged(SessionState.SignedOut)
        navigator.onSessionChanged(signedIn(AccountType.COMPANY))

        assertEquals(HOME, state.selected)
    }

    @Test
    fun `another user starts on Home even when the sign-out in between was not seen`() {
        navigator.onSessionChanged(signedIn(AccountType.COMPANY, id = "user-1"))
        navigator.select(SETTING)

        navigator.onSessionChanged(signedIn(AccountType.COMPANY, id = "user-2"))

        assertEquals(HOME, state.selected)
    }

    @Test
    fun `a selected tab that the account no longer has falls back to Home`() {
        navigator.onSessionChanged(signedIn(AccountType.COMPANY))
        navigator.select(SHIFTING)

        navigator.onSessionChanged(signedIn(AccountType.GUARD))

        assertEquals(MainNavigationState(listOf(HOME, TASKS, SHIFT, SETTING), HOME), state)
    }

    @Test
    fun `following a session flow keeps the bar up to date`() = runTest {
        val session = MutableStateFlow<SessionState>(SessionState.Launching)
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { navigator.follow(session) }

        session.value = signedIn(AccountType.GUARD)
        assertEquals(listOf(HOME, TASKS, SHIFT, SETTING), state.destinations)
        navigator.select(TASKS)

        session.value = SessionState.SignedOut
        assertEquals(MainNavigationState(listOf(HOME, SETTING), HOME), state)
    }
}
