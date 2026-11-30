package solutions.maham.navigation

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.feature.unavailable.NotAvailableScreen

/**
 * The page behind the bottom bar: one tab at a time, chosen by the account type.
 *
 * Decisions that differ from the Flutter shell:
 * - A tab keeps its state while the user is on another one. Whatever a tab holds in
 *   `rememberSaveable` (scroll position, an open filter) comes back with the tab, and the
 *   ViewModels of all tabs live as long as the shell. The Flutter app rebuilds a tab from
 *   nothing on every switch.
 * - The bar is the Material navigation bar in the colours of the Flutter theme, with every
 *   label visible, not the custom bar that shows only the selected label.
 *
 * A tab content draws its own top bar and handles the status bar inset (`MahamScreen` does
 * both). The space of the bottom bar is already taken off.
 */
@Composable
internal fun MainShell(
    navigation: MainNavigationState,
    features: FeatureRegistry,
    navigator: AppNavigator,
    onSelect: (MainDestination) -> Unit,
    onBack: () -> Unit,
    messageHost: @Composable () -> Unit,
    modifier: Modifier = Modifier,
) {
    // On Home the system closes the app; on any other tab back selects Home.
    BackHandler(enabled = navigation.selected != MainDestination.HOME, onBack = onBack)

    val tabStates = rememberSaveableStateHolder()
    Scaffold(
        modifier = modifier,
        bottomBar = { MainBottomBar(navigation, onSelect) },
        snackbarHost = messageHost,
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            val selected = navigation.selected
            tabStates.SaveableStateProvider(selected.id) {
                val content = features.tab(selected)
                if (content != null) {
                    content(navigator)
                } else {
                    NotAvailableScreen(title = stringResource(selected.labelRes))
                }
            }
        }
    }
}

@Composable
private fun MainBottomBar(navigation: MainNavigationState, onSelect: (MainDestination) -> Unit) {
    NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest) {
        navigation.destinations.forEach { destination ->
            val selected = destination == navigation.selected
            NavigationBarItem(
                selected = selected,
                onClick = { onSelect(destination) },
                icon = { Icon(painterResource(destination.iconRes(selected)), contentDescription = null) },
                label = { Text(stringResource(destination.labelRes), maxLines = 1, overflow = TextOverflow.Ellipsis) },
            )
        }
    }
}
