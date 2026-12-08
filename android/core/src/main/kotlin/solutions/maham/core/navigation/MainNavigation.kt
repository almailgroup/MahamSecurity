package solutions.maham.core.navigation

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.session.SessionState

/**
 * A destination of the bottom bar.
 *
 * @property id the name the Flutter app gives the destination.
 */
enum class MainDestination(val id: String, val route: AppRoute.Tab) {
    HOME("home", AppRoute.HomeTab),
    TASKS("tasks", AppRoute.TasksTab),
    SHIFT("shift", AppRoute.ShiftTab),
    SHIFTING("shifting", AppRoute.ShiftingTab),
    INSTRUCTION("instruction", AppRoute.InstructionTab),
    SETTING("setting", AppRoute.SettingTab);

    val path: String
        get() = route.path

    companion object {
        /**
         * The bar of an account type, first to last. A company role gets Shifting and
         * Instruction even without the matching permission; the tab itself then shows the
         * access-denied view. While no user is loaded, and for any other type, only Home and
         * Setting are shown.
         */
        fun forAccountType(accountType: AccountType?): List<MainDestination> = when (accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> listOf(HOME, SHIFTING, INSTRUCTION, SETTING)
            AccountType.SITE_SUPERVISOR, AccountType.GUARD -> listOf(HOME, TASKS, SHIFT, SETTING)
            else -> listOf(HOME, SETTING)
        }

        fun fromPath(path: String): MainDestination? = entries.firstOrNull { it.path == path }
    }
}

/** The bottom bar as the shell draws it. [selected] is always one of [destinations]. */
data class MainNavigationState(
    val destinations: List<MainDestination> = MainDestination.forAccountType(null),
    val selected: MainDestination = MainDestination.HOME,
) {
    /**
     * Whether a tap on [tapped] in the bar takes the user to another tab: a tab the bar offers
     * that is not the one already shown. The bar ticks only then; tapping the current tab
     * again, or the app changing the tab by itself, does not.
     */
    fun isSwitchTo(tapped: MainDestination): Boolean = tapped != selected && tapped in destinations
}

/**
 * Holds the bottom bar: which destinations the signed-in account gets and which one is
 * selected. Switching tabs is not history; pushed screens belong to the navigation graph.
 */
class MainNavigator {

    private val current = MutableStateFlow(MainNavigationState())

    val state: StateFlow<MainNavigationState> = current.asStateFlow()

    // The user the bar was last built for, to tell a new sign-in from a profile refresh.
    private var userId: String? = null
    private var signedIn = false

    /** Selects [destination] when the current bar offers it. Returns whether it did. */
    fun select(destination: MainDestination): Boolean {
        var offered = false
        current.update { state ->
            offered = destination in state.destinations
            if (offered) state.copy(selected = destination) else state
        }
        return offered
    }

    /**
     * The back button on the shell. On another tab it selects Home and returns true; on Home it
     * returns false and the caller closes the app. There is no "press twice to exit".
     */
    fun handleBack(): Boolean {
        if (current.value.selected == MainDestination.HOME) return false
        current.update { it.copy(selected = MainDestination.HOME) }
        return true
    }

    /**
     * Rebuilds the bar for [session]. Every sign-in starts on Home, also a sign-in in the same
     * process after a sign-out (the Flutter app keeps the old tab there, which can land a
     * guard on a company tab). A profile refresh keeps the selected tab.
     */
    fun onSessionChanged(session: SessionState) {
        val user = (session as? SessionState.SignedIn)?.user
        val isNewSignIn = user != null && (!signedIn || user.id != userId)
        signedIn = user != null
        userId = user?.id
        val destinations = MainDestination.forAccountType(user?.accountType)
        current.update { state ->
            val keepSelection = user != null && !isNewSignIn && state.selected in destinations
            MainNavigationState(destinations, if (keepSelection) state.selected else MainDestination.HOME)
        }
    }

    /** Keeps the bar in line with the session. It returns only when [session] completes. */
    suspend fun follow(session: Flow<SessionState>) {
        session.collect(::onSessionChanged)
    }
}
