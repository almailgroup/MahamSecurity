package solutions.maham.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.lifecycle.SavedStateHandle
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph
import androidx.navigation.NavHostController
import kotlin.reflect.KClass
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.serialization.Serializable
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination

/**
 * How a screen moves the user through the app. Every screen content registered through
 * [FeatureRegistry] can reach one; screens pass its functions down as plain callbacks.
 */
@Stable
interface AppNavigator {

    /**
     * Opens the screen of [route] on top of the current one. A route is a `@Serializable`
     * object or data class declared by the feature that owns the screen.
     *
     * A route whose screen has not been registered yet opens the shared "not available in
     * this version yet" screen, so a feature can link to its neighbours before they exist.
     */
    fun open(route: Any)

    /**
     * Opens the screen of [route] in place of the current one, for a step of a flow that must
     * not be returned to, such as a one-time code that has been used. Back then leads to the
     * screen below the replaced one.
     */
    fun replace(route: Any)

    /** Leaves the current screen. Returns false when it is a root and there is nothing to go back to. */
    fun back(): Boolean

    /**
     * Closes every pushed screen: back to sign-in while signed out, back to the shell while
     * signed in. For the end of a flow that spans several screens.
     */
    fun backToRoot()

    /**
     * Leaves the current screen and hands [value] to the screen below, which receives it in a
     * [NavResultEffect] with the same [key]. For pickers and for "saved, please reload".
     *
     * [value] must be something a saved-state bundle can hold: a string, a number, a boolean,
     * or a `Parcelable`.
     */
    fun backWithResult(key: String, value: Any): Boolean

    /**
     * Closes every pushed screen and selects [destination] in the bottom bar. Returns false
     * when the signed-in account has no such tab, and always while signed out.
     */
    fun selectTab(destination: MainDestination): Boolean
}

/** The shared screen for a destination whose feature is not built yet. */
@Serializable
internal data object NotAvailableRoute

/**
 * @param root the screen at the bottom of the host's back stack: sign-in or the shell.
 */
internal class NavControllerNavigator(
    private val navController: NavHostController,
    private val root: AppRoute,
    private val onSelectTab: (MainDestination) -> Boolean,
) : AppNavigator {

    override fun open(route: Any) {
        // A second tap that arrives before the first screen is drawn must not open it twice.
        navController.navigate(target(route)) { launchSingleTop = true }
    }

    private fun target(route: Any): Any = if (navController.graph.declares(route::class)) route else NotAvailableRoute

    override fun replace(route: Any) {
        val current = navController.currentDestination
        navController.navigate(target(route)) {
            if (current != null) popUpTo(current.id) { inclusive = true }
        }
    }

    override fun backToRoot() {
        navController.popBackStack(root, inclusive = false)
    }

    override fun back(): Boolean {
        // Popping the last entry would leave an empty window.
        if (navController.previousBackStackEntry == null) return false
        return navController.popBackStack()
    }

    override fun backWithResult(key: String, value: Any): Boolean {
        val receiver = navController.previousBackStackEntry ?: return false
        receiver.savedStateHandle[key] = value
        return navController.popBackStack()
    }

    override fun selectTab(destination: MainDestination): Boolean {
        if (!onSelectTab(destination)) return false
        backToRoot()
        return true
    }
}

private fun NavGraph.declares(route: KClass<*>): Boolean =
    any { node -> node.hasRoute(route) || (node is NavGraph && node.declares(route)) }

internal val LocalNavResults = staticCompositionLocalOf<SavedStateHandle?> { null }

/** Makes [NavResultEffect] work inside [content]. Every registered screen is wrapped in it. */
@PublishedApi
@Composable
internal fun ScreenFrame(entry: NavBackStackEntry, content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalNavResults provides entry.savedStateHandle, content = content)
}

/**
 * Receives what a screen opened from here handed back with [AppNavigator.backWithResult].
 * Each result is delivered once, also after the process was restored.
 */
@Composable
fun <T : Any> NavResultEffect(key: String, onResult: (T) -> Unit) {
    val results = LocalNavResults.current ?: return
    val deliver by rememberUpdatedState(onResult)
    LaunchedEffect(results, key) {
        results.getStateFlow<T?>(key, null).filterNotNull().collect { value ->
            results[key] = null
            deliver(value)
        }
    }
}
