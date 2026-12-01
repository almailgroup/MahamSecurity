package solutions.maham.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import androidx.navigation.toRoute
import java.util.EnumMap
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination

/**
 * HOW A FEATURE ADDS ITS SCREENS
 *
 * 1. Write the screens under `feature/<name>/`. A screen is a composable that takes its state
 *    and plain callbacks; its `@HiltViewModel` is obtained with `hiltViewModel()` where the
 *    screen is registered.
 * 2. Declare a route for every screen that is opened on top of another one: a `@Serializable`
 *    object, or a data class whose properties are the screen's arguments.
 * 3. Implement [AppFeature] and register the screens in the place they belong:
 *
 * ```
 * @Serializable data object SiteListRoute
 * @Serializable data class SiteDetailsRoute(val siteId: String)
 *
 * class SiteFeature @Inject constructor() : AppFeature {
 *     override fun register(app: FeatureRegistry) {
 *         // The content of a bottom bar tab.
 *         app.tab(MainDestination.HOME) { navigator -> HomeScreen(onOpenSites = { navigator.open(SiteListRoute) }) }
 *
 *         // Screens opened on top of the shell. They cover the bottom bar.
 *         app.signedInScreens {
 *             screen<SiteListRoute> {
 *                 SiteListScreen(onOpenSite = { navigator.open(SiteDetailsRoute(it)) }, onBack = navigator::back)
 *             }
 *             screen<SiteDetailsRoute> { route -> SiteDetailsScreen(route.siteId, onBack = navigator::back) }
 *         }
 *     }
 * }
 * ```
 *
 * 4. Bind it into the set of features, in a Hilt module next to the feature:
 *
 * ```
 * @Module
 * @InstallIn(SingletonComponent::class)
 * abstract class SiteModule {
 *     @Binds @IntoSet abstract fun feature(feature: SiteFeature): AppFeature
 * }
 * ```
 *
 * Nothing else changes: no central route list, no edit to the navigation hosts. Until a tab, an
 * entry screen or a route is registered, the app shows the shared "not available in this
 * version yet" screen in its place.
 */
fun interface AppFeature {
    fun register(app: FeatureRegistry)
}

/** The content of a screen that is not opened with arguments: a tab or an entry screen. */
typealias ScreenContent = @Composable (navigator: AppNavigator) -> Unit

/**
 * The three screens the app itself decides to show while nobody is signed in. Which one is in
 * front follows the session (`entryRoute`); a feature never navigates to them.
 */
enum class EntryScreen(val route: AppRoute) {
    /** The first-launch pages. They end with `IntroFlag.complete()`. */
    INTRO(AppRoute.Intro),

    /** Sign-in. It ends with `SessionManager.signIn`. */
    SIGN_IN(AppRoute.SignIn),

    /**
     * The authenticator code after a sign-in that needs it. It ends with
     * `SessionManager.confirmTwoFactor`; the back button already cancels the challenge.
     */
    TWO_FACTOR(AppRoute.TwoFactorChallenge),
}

/**
 * Where the screens registered between [ScreenScope] braces are added.
 *
 * @property navigator moves between screens; capture it in the callbacks given to a screen.
 * @property graph the navigation graph itself, for the rare screen that needs more than
 *   [screen] offers (a dialog destination, a nested graph, a custom argument type).
 */
class ScreenScope @PublishedApi internal constructor(
    val graph: NavGraphBuilder,
    val navigator: AppNavigator,
) {
    /**
     * Adds the screen of route type [R]. [content] receives the route the screen was opened
     * with, which carries its arguments.
     */
    inline fun <reified R : Any> screen(noinline content: @Composable (route: R) -> Unit) {
        graph.composable<R> { entry ->
            ScreenFrame(entry) { content(remember(entry) { entry.toRoute<R>() }) }
        }
    }
}

/**
 * Everything the features have registered. Built once at start from the set of [AppFeature]
 * bindings and read by the navigation hosts.
 */
class FeatureRegistry internal constructor() {

    private val entryScreens = EnumMap<EntryScreen, ScreenContent>(EntryScreen::class.java)
    private val tabs = EnumMap<MainDestination, ScreenContent>(MainDestination::class.java)
    private val signedOut = mutableListOf<ScreenScope.() -> Unit>()
    private val signedIn = mutableListOf<ScreenScope.() -> Unit>()
    private val signedInEffects = mutableListOf<ScreenContent>()

    /** Supplies one of the three screens shown while signed out. Each can be supplied once. */
    fun entryScreen(screen: EntryScreen, content: ScreenContent) {
        check(entryScreens.put(screen, content) == null) { "The entry screen $screen is registered twice." }
    }

    /** Supplies the content of a bottom bar tab. Each tab can be supplied once. */
    fun tab(destination: MainDestination, content: ScreenContent) {
        check(tabs.put(destination, content) == null) { "The tab $destination is registered twice." }
    }

    /**
     * Adds screens that are opened while signed out, on top of sign-in: forgotten password,
     * the one-time code, the new password.
     */
    fun signedOutScreens(screens: ScreenScope.() -> Unit) {
        signedOut += screens
    }

    /** Adds screens that are opened while signed in, on top of the shell. They cover the bottom bar. */
    fun signedInScreens(screens: ScreenScope.() -> Unit) {
        signedIn += screens
    }

    /**
     * Adds something without a screen of its own that runs for as long as somebody is signed
     * in, next to the shell, such as opening the screen of a tapped notification. It draws
     * nothing; it gets the navigator of the signed-in screens.
     */
    fun whileSignedIn(effect: ScreenContent) {
        signedInEffects += effect
    }

    internal fun entryScreen(screen: EntryScreen): ScreenContent? = entryScreens[screen]

    internal fun signedInEffects(): List<ScreenContent> = signedInEffects

    internal fun tab(destination: MainDestination): ScreenContent? = tabs[destination]

    internal fun addSignedOutScreens(scope: ScreenScope) = signedOut.forEach { it(scope) }

    internal fun addSignedInScreens(scope: ScreenScope) = signedIn.forEach { it(scope) }

    /**
     * The screen to show for what the session asks for. The intro pages are skipped until an
     * intro feature exists; otherwise a fresh install would wait on them for ever.
     */
    internal fun entryFor(requested: AppRoute): AppRoute =
        if (requested == AppRoute.Intro && entryScreen(EntryScreen.INTRO) == null) AppRoute.SignIn else requested

    companion object {
        fun of(features: Iterable<AppFeature>): FeatureRegistry =
            FeatureRegistry().also { registry -> features.forEach { it.register(registry) } }
    }
}
