package solutions.maham.feature.unavailable

import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import solutions.maham.R
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.SecondaryButton

/**
 * The one screen for every destination whose feature is not built yet: a tab, an entry screen
 * or a route that nothing has registered. It disappears from a place as soon as a feature
 * registers a screen there (see `AppFeature`); nothing here needs to change.
 *
 * @param title the name of the place, when it has one, such as the label of the tab.
 * @param onBack null where there is nothing to go back to, as on a tab.
 */
@Composable
fun NotAvailableScreen(
    modifier: Modifier = Modifier,
    title: String = "",
    onBack: (() -> Unit)? = null,
) {
    MahamScreen(title = title, modifier = modifier, onBack = onBack) { padding ->
        NotAvailableContent(modifier = Modifier.padding(padding), onBack = onBack)
    }
}

/** The message alone, for a place that already has its own frame. */
@Composable
fun NotAvailableContent(modifier: Modifier = Modifier, onBack: (() -> Unit)? = null) {
    EmptyState(
        title = stringResource(R.string.feature_unavailable_title),
        modifier = modifier,
        message = stringResource(R.string.feature_unavailable_message),
        icon = painterResource(R.drawable.ic_info),
        action = onBack?.let { back ->
            { SecondaryButton(text = stringResource(R.string.go_back), onClick = back) }
        },
    )
}
