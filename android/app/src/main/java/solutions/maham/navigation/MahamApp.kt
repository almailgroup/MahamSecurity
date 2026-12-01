package solutions.maham.navigation

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.LocalViewModelStoreOwner
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.brand
import solutions.maham.feature.launch.LaunchScreen

/**
 * The root of the UI: the theme, and the part of the app the session calls for.
 *
 * The session decides what is in front, not navigation calls: while it is being restored the
 * launch screen, without one the signed-out screens, with one the shell. A session that ends,
 * for whatever reason and on whatever screen, therefore lands the user on sign-in.
 */
@Composable
fun MahamApp(features: FeatureRegistry, viewModel: AppViewModel = hiltViewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val messages = remember { SnackbarHostState() }

    MahamTheme(darkTheme = state.themeMode.isDark(isSystemInDarkTheme()), accent = state.accent.brand) {
        MessageEffect(viewModel.messages, messages)

        val entry = features.entryFor(state.entry)
        val stage = AppStage.of(entry)
        // Runs once the screens of the stage before have left, which is when their ViewModels can go.
        LaunchedEffect(stage) { viewModel.onStageShown(stage) }

        when (stage) {
            AppStage.LAUNCHING -> LaunchScreen()
            AppStage.SIGNED_OUT -> CompositionLocalProvider(LocalViewModelStoreOwner provides viewModel.viewModels(stage)) {
                SignedOutNavHost(
                    entry = entry,
                    features = features,
                    onCancelTwoFactor = viewModel::cancelTwoFactor,
                    messages = messages,
                )
            }
            AppStage.SIGNED_IN -> CompositionLocalProvider(LocalViewModelStoreOwner provides viewModel.viewModels(stage)) {
                SignedInNavHost(
                    navigation = state.navigation,
                    features = features,
                    onSelectTab = viewModel::selectTab,
                    onBackOnShell = { viewModel.backOnShell() },
                    messages = messages,
                )
            }
        }
    }
}
