package solutions.maham.navigation

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.designsystem.message.MahamSnackbarHost
import solutions.maham.feature.signedout.SignedOutPlaceholderScreen
import solutions.maham.feature.unavailable.NotAvailableScreen

/**
 * Everything a signed-out user can see: the three entry screens and what the features push on
 * top of sign-in.
 *
 * Which entry screen is in front is not a navigation decision. It follows [entry], which comes
 * from the session: a sign-in that needs a code puts the challenge on top of the sign-in
 * screen, and cancelling it takes it off again.
 */
@Composable
internal fun SignedOutNavHost(
    entry: AppRoute,
    features: FeatureRegistry,
    onCancelTwoFactor: () -> Unit,
    messages: SnackbarHostState,
    modifier: Modifier = Modifier,
) {
    val navController = rememberNavController()
    val navigator = remember(navController) { NavControllerNavigator(navController, onSelectTab = { false }) }
    // Decided once and kept across process death, because a restored back stack needs the
    // graph it was saved with.
    val startsAtIntro = rememberSaveable { entry == AppRoute.Intro }

    Box(modifier = modifier.fillMaxSize()) {
        NavHost(
            navController = navController,
            startDestination = if (startsAtIntro) AppRoute.Intro else AppRoute.SignIn,
        ) {
            composable<AppRoute.Intro> { backStackEntry ->
                // Only reached when an intro screen is registered; see FeatureRegistry.entryFor.
                ScreenFrame(backStackEntry) { features.entryScreen(EntryScreen.INTRO)?.invoke(navigator) }
            }
            composable<AppRoute.SignIn> { backStackEntry ->
                ScreenFrame(backStackEntry) {
                    // THE SIGN-IN SEAM: the placeholder shows until a feature registers
                    // EntryScreen.SIGN_IN.
                    features.entryScreen(EntryScreen.SIGN_IN)?.invoke(navigator) ?: SignedOutPlaceholderScreen()
                }
            }
            composable<AppRoute.TwoFactorChallenge> { backStackEntry ->
                // Going back must also drop the pending sign-in, or the session would still
                // ask for the challenge and bring it straight back.
                BackHandler(onBack = onCancelTwoFactor)
                ScreenFrame(backStackEntry) {
                    features.entryScreen(EntryScreen.TWO_FACTOR)?.invoke(navigator)
                        ?: NotAvailableScreen(onBack = onCancelTwoFactor)
                }
            }
            notAvailableScreen(navigator)
            features.addSignedOutScreens(ScreenScope(this, navigator))
        }
        MahamSnackbarHost(messages, Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.safeDrawing))
    }

    LaunchedEffect(entry) { navController.showEntry(entry) }
}

/** Brings the entry screen the session asks for to the front, keeping what it can of the back stack. */
private fun NavHostController.showEntry(entry: AppRoute) {
    when (entry) {
        AppRoute.Intro ->
            if (!isOnBackStack<AppRoute.Intro>()) navigate(AppRoute.Intro) { popUpTo(graph.id) { inclusive = true } }
        AppRoute.SignIn -> {
            if (isOnBackStack<AppRoute.TwoFactorChallenge>()) popBackStack<AppRoute.TwoFactorChallenge>(inclusive = true)
            // Coming from the intro, sign-in replaces it: back must not return to the intro.
            if (!isOnBackStack<AppRoute.SignIn>()) navigate(AppRoute.SignIn) { popUpTo(graph.id) { inclusive = true } }
        }
        AppRoute.TwoFactorChallenge ->
            if (!isOnBackStack<AppRoute.TwoFactorChallenge>()) navigate(AppRoute.TwoFactorChallenge)
        // The launch screen and the shell are not part of this host.
        else -> Unit
    }
}

private inline fun <reified R : Any> NavHostController.isOnBackStack(): Boolean =
    try {
        getBackStackEntry<R>()
        true
    } catch (_: IllegalArgumentException) {
        false
    }

/**
 * Everything a signed-in user can see: the shell with the bottom bar, and the screens the
 * features push on top of it. One back stack for the whole app, as in the Flutter app; a
 * pushed screen covers the bottom bar.
 *
 * The host exists only while a session does. Signing out removes it with its whole back
 * stack, from whatever screen the user was on.
 */
@Composable
internal fun SignedInNavHost(
    navigation: MainNavigationState,
    features: FeatureRegistry,
    onSelectTab: (MainDestination) -> Boolean,
    onBackOnShell: () -> Unit,
    messages: SnackbarHostState,
    modifier: Modifier = Modifier,
) {
    val navController = rememberNavController()
    val navigator = remember(navController, onSelectTab) { NavControllerNavigator(navController, onSelectTab) }
    // Read through a state inside the graph, so that switching tabs does not rebuild the graph.
    val currentNavigation by rememberUpdatedState(navigation)
    val current by navController.currentBackStackEntryAsState()
    val onShell = current?.destination?.hasRoute<AppRoute.Main>() != false

    Box(modifier = modifier.fillMaxSize()) {
        NavHost(navController = navController, startDestination = AppRoute.Main) {
            composable<AppRoute.Main> { backStackEntry ->
                ScreenFrame(backStackEntry) {
                    MainShell(
                        navigation = currentNavigation,
                        features = features,
                        navigator = navigator,
                        onSelect = { destination -> onSelectTab(destination) },
                        onBack = onBackOnShell,
                        // Inside the shell's own frame, so that messages sit above the bottom bar.
                        messageHost = { MahamSnackbarHost(messages) },
                    )
                }
            }
            notAvailableScreen(navigator)
            features.addSignedInScreens(ScreenScope(this, navigator))
        }
        if (!onShell) {
            MahamSnackbarHost(
                messages,
                Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.safeDrawing),
            )
        }
    }
}

private fun NavGraphBuilder.notAvailableScreen(navigator: AppNavigator) {
    composable<NotAvailableRoute> { NotAvailableScreen(onBack = { navigator.back() }) }
}
