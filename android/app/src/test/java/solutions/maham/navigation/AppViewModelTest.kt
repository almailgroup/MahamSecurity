package solutions.maham.navigation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.User
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigator
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.designsystem.message.AppMessenger

@OptIn(ExperimentalCoroutinesApi::class)
class AppViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val store = InMemoryPreferenceStore()
    private val introFlag = IntroFlag(store)
    private val themeManager = ThemeManager(store, RecordingThemeApplier())
    private val mainNavigator = MainNavigator()

    private fun TestScope.viewModel(sessionManager: SessionManager): AppViewModel {
        // The application does this at start; the bar has to follow the session here too.
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { mainNavigator.follow(sessionManager.state) }
        return AppViewModel(sessionManager, introFlag, themeManager, mainNavigator, AppMessenger())
    }

    @Test
    fun `the first state is the launch screen in the stored theme`() = runTest {
        store.putString(PreferenceKeys.THEME_MODE, ThemeMode.DARK.storageValue)
        themeManager.load()

        val state = viewModel(testSessionManager(store)).state.value

        assertEquals(AppRoute.Launch, state.entry)
        assertEquals(ThemeMode.DARK, state.themeMode)
        assertEquals(listOf(MainDestination.HOME, MainDestination.SETTING), state.navigation.destinations)
    }

    @Test
    fun `a fresh install goes to the intro and then to sign-in`() = runTest {
        val sessionManager = testSessionManager(store)
        val viewModel = viewModel(sessionManager)

        sessionManager.restore()
        assertEquals(AppRoute.Intro, viewModel.state.value.entry)

        introFlag.complete()
        assertEquals(AppRoute.SignIn, viewModel.state.value.entry)
    }

    @Test
    fun `a stored session goes to the shell with the bar of its account type`() = runTest {
        val sessionManager = testSessionManager(store, storedUser = guard())
        val viewModel = viewModel(sessionManager)

        sessionManager.restore()

        val state = viewModel.state.value
        assertEquals(AppRoute.Main, state.entry)
        assertEquals(
            listOf(MainDestination.HOME, MainDestination.TASKS, MainDestination.SHIFT, MainDestination.SETTING),
            state.navigation.destinations,
        )
    }

    @Test
    fun `a sign-in that needs a code shows the challenge, and leaving it returns to sign-in`() = runTest {
        introFlag.complete()
        val sessionManager = testSessionManager(store)
        val viewModel = viewModel(sessionManager)
        sessionManager.restore()

        sessionManager.signIn(SignInIdentifier.Email("guard@example.com"), "password")
        assertEquals(AppRoute.TwoFactorChallenge, viewModel.state.value.entry)

        viewModel.cancelTwoFactor()
        assertEquals(AppRoute.SignIn, viewModel.state.value.entry)
    }

    @Test
    fun `signing out returns to sign-in`() = runTest {
        introFlag.complete()
        val sessionManager = testSessionManager(store, storedUser = guard())
        val viewModel = viewModel(sessionManager)
        sessionManager.restore()

        sessionManager.signOut()

        assertEquals(AppRoute.SignIn, viewModel.state.value.entry)
    }

    @Test
    fun `a tab is selected only when the account has it`() = runTest {
        val sessionManager = testSessionManager(store, storedUser = guard())
        val viewModel = viewModel(sessionManager)
        sessionManager.restore()

        assertTrue(viewModel.selectTab(MainDestination.SHIFT))
        assertEquals(MainDestination.SHIFT, viewModel.state.value.navigation.selected)

        assertFalse(viewModel.selectTab(MainDestination.INSTRUCTION))
        assertEquals(MainDestination.SHIFT, viewModel.state.value.navigation.selected)
    }

    @Test
    fun `back on a tab selects home, and back on home is left to the system`() = runTest {
        val company = User(id = "company-1", accountType = AccountType.COMPANY)
        val sessionManager = testSessionManager(store, storedUser = company)
        val viewModel = viewModel(sessionManager)
        sessionManager.restore()
        viewModel.selectTab(MainDestination.SETTING)

        assertTrue(viewModel.backOnShell())
        assertEquals(MainDestination.HOME, viewModel.state.value.navigation.selected)
        assertFalse(viewModel.backOnShell())
    }

    @Test
    fun `every route belongs to one stage`() {
        assertEquals(AppStage.LAUNCHING, AppStage.of(AppRoute.Launch))
        listOf(AppRoute.Intro, AppRoute.SignIn, AppRoute.TwoFactorChallenge).forEach {
            assertEquals(AppStage.SIGNED_OUT, AppStage.of(it))
        }
        (listOf(AppRoute.Main) + MainDestination.entries.map { it.route }).forEach {
            assertEquals(AppStage.SIGNED_IN, AppStage.of(it))
        }
    }

    private fun AppViewModel.screenViewModel(stage: AppStage): ScreenViewModel =
        ViewModelProvider.create(viewModels(stage), ViewModelProvider.NewInstanceFactory())[ScreenViewModel::class.java]

    @Test
    fun `the view models of a stage are cleared when another stage is shown`() = runTest {
        val viewModel = viewModel(testSessionManager(store))
        val signedOutScreen = viewModel.screenViewModel(AppStage.SIGNED_OUT)
        val signedInScreen = viewModel.screenViewModel(AppStage.SIGNED_IN)

        viewModel.onStageShown(AppStage.SIGNED_IN)

        assertTrue(signedOutScreen.cleared)
        assertFalse(signedInScreen.cleared)
        assertSame(signedInScreen, viewModel.screenViewModel(AppStage.SIGNED_IN))

        viewModel.onStageShown(AppStage.SIGNED_OUT)

        assertTrue(signedInScreen.cleared)
        assertNotSame(signedInScreen, viewModel.screenViewModel(AppStage.SIGNED_IN))
    }

    @Test
    fun `showing the stage that is already shown clears nothing`() = runTest {
        val viewModel = viewModel(testSessionManager(store))
        val screen = viewModel.screenViewModel(AppStage.SIGNED_IN)

        viewModel.onStageShown(AppStage.SIGNED_IN)

        assertFalse(screen.cleared)
    }

    @Test
    fun `a new theme mode reaches the state at once`() = runTest {
        val viewModel = viewModel(testSessionManager(store))

        themeManager.select(ThemeMode.SYSTEM)

        assertEquals(ThemeMode.SYSTEM, viewModel.state.value.themeMode)
    }

    @Test
    fun `the stored accent is in the first state, and a new one reaches it at once`() = runTest {
        store.putString(PreferenceKeys.THEME_ACCENT, ThemeAccent.GREEN.storageValue)
        themeManager.load()
        val viewModel = viewModel(testSessionManager(store))
        assertEquals(ThemeAccent.GREEN, viewModel.state.value.accent)

        themeManager.selectAccent(ThemeAccent.YELLOW)

        assertEquals(ThemeAccent.YELLOW, viewModel.state.value.accent)
    }
}

/** Stands for the ViewModel of any feature screen. Public, because the provider creates it by reflection. */
class ScreenViewModel : ViewModel() {
    var cleared = false

    override fun onCleared() {
        cleared = true
    }
}
