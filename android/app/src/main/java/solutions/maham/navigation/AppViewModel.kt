package solutions.maham.navigation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.navigation.MainNavigator
import solutions.maham.core.navigation.entryRoute
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger

/** The three parts of the app. Exactly one is on screen. */
enum class AppStage {
    /** The stored session is being looked at. */
    LAUNCHING,
    SIGNED_OUT,
    SIGNED_IN;

    companion object {
        fun of(entry: AppRoute): AppStage = when (entry) {
            AppRoute.Launch -> LAUNCHING
            AppRoute.Intro, AppRoute.SignIn, AppRoute.TwoFactorChallenge -> SIGNED_OUT
            AppRoute.Main, is AppRoute.Tab -> SIGNED_IN
        }
    }
}

/**
 * What the root of the UI draws from.
 *
 * @property entry the screen the session asks for: launch, intro, sign-in, the two-factor
 *   challenge or the shell.
 */
data class AppUiState(
    val entry: AppRoute,
    val themeMode: ThemeMode,
    val navigation: MainNavigationState,
    val accent: ThemeAccent = ThemeAccent.DEFAULT,
)

/** The state of the root: which part of the app is in front, in which theme, on which tab. */
@HiltViewModel
class AppViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    introFlag: IntroFlag,
    themeManager: ThemeManager,
    private val mainNavigator: MainNavigator,
    messenger: AppMessenger,
) : ViewModel() {

    val state: StateFlow<AppUiState> = combine(
        sessionManager.state,
        introFlag.pending,
        themeManager.mode,
        mainNavigator.state,
        themeManager.accent,
    ) { session, introPending, themeMode, navigation, accent ->
        AppUiState(entryRoute(session, introPending), themeMode, navigation, accent)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        // Read directly, so that the first frame is already the right screen in the right theme.
        initialValue = AppUiState(
            entry = entryRoute(sessionManager.state.value, introFlag.pending.value),
            themeMode = themeManager.mode.value,
            navigation = mainNavigator.state.value,
            accent = themeManager.accent.value,
        ),
    )

    val messages: Flow<AppMessage> = messenger.messages

    // The ViewModels of a stage's screens live here instead of in the activity. They survive a
    // rotation and a language change like any other, and are gone the moment the stage is:
    // nothing a signed-in screen loaded stays in memory after sign-out, and the sign-in form
    // does not outlive the sign-in.
    private val stageStores = AppStage.entries.associateWith { StageViewModels() }

    /** The owner of every ViewModel created by the screens of [stage]. */
    fun viewModels(stage: AppStage): ViewModelStoreOwner = stageStores.getValue(stage)

    /** Call when [stage] has replaced another on screen: the ViewModels of the others are cleared. */
    fun onStageShown(stage: AppStage) {
        stageStores.forEach { (other, owner) -> if (other != stage) owner.viewModelStore.clear() }
    }

    override fun onCleared() {
        stageStores.values.forEach { it.viewModelStore.clear() }
    }

    fun selectTab(destination: MainDestination): Boolean = mainNavigator.select(destination)

    /** The back button on the shell. False on the Home tab, where back closes the app. */
    fun backOnShell(): Boolean = mainNavigator.handleBack()

    /** Leaving the two-factor challenge returns to sign-in. */
    fun cancelTwoFactor() = sessionManager.cancelTwoFactor()
}

private class StageViewModels : ViewModelStoreOwner {
    override val viewModelStore = ViewModelStore()
}
