package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import solutions.maham.R
import solutions.maham.designsystem.theme.IconSizes

/** How long a list waits after the last key before it searches, as the Flutter lists do. */
val SEARCH_DELAY = 500.milliseconds

/**
 * The search box above a list. The ViewModel holds [state] and follows it with
 * [onSearchSettled].
 *
 * @param placeholder what can be searched for, such as "Search sites".
 */
@Composable
fun SearchField(state: TextFieldState, modifier: Modifier = Modifier, placeholder: String? = null) {
    MahamTextField(
        state = state,
        label = stringResource(R.string.search),
        modifier = modifier,
        placeholder = placeholder,
        leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null, modifier = Modifier.size(IconSizes.listLeading)) },
        trailingIcon = if (state.text.isNotEmpty()) {
            {
                MahamIconButton(
                    icon = painterResource(R.drawable.ic_close_circle),
                    contentDescription = stringResource(R.string.clear),
                    onClick = { state.clearText() },
                )
            }
        } else {
            null
        },
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
    )
}

/**
 * Calls [onSettled] with the text of the field each time the user has stopped typing for
 * [SEARCH_DELAY]. The text the field starts with is not reported. Run it in the ViewModel's
 * scope; it suspends for as long as the scope lives.
 */
suspend fun TextFieldState.onSearchSettled(onSettled: suspend (String) -> Unit) {
    snapshotFlow { text.toString() }
        .distinctUntilChanged()
        .drop(1)
        .collectLatest { text ->
            delay(SEARCH_DELAY)
            onSettled(text)
        }
}

/**
 * "Clear" for a list that only this search narrows (the `onClearFilters` of [PaginatedList]):
 * set while something is typed, it empties the field, and the list follows the search.
 */
fun TextFieldState.clearAction(): (() -> Unit)? = if (text.isNotEmpty()) ({ clearText() }) else null
