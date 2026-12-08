package solutions.maham.designsystem.text

import android.content.res.Resources
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.ui.res.stringResource
import solutions.maham.designsystem.text.leftToRight

/**
 * Text that a ViewModel hands to the screen: either one of the app's strings, which the screen
 * resolves in the current language, or text that is already final, such as a server message.
 */
@Immutable
sealed interface UiText {

    data class Resource(@StringRes val id: Int, val args: List<Any> = emptyList()) : UiText

    data class Plain(val value: String) : UiText
}

fun uiText(@StringRes id: Int, vararg args: Any): UiText = UiText.Resource(id, args.toList())

fun uiText(value: String): UiText = UiText.Plain(value)

@Composable
@ReadOnlyComposable
fun UiText.asString(): String = when (this) {
    is UiText.Plain -> value
    is UiText.Resource -> stringResource(id, *args.toTypedArray())
}

fun UiText.resolve(resources: Resources): String = when (this) {
    is UiText.Plain -> value
    is UiText.Resource -> resources.getString(id, *args.toTypedArray())
}

/**
 * A status as a chip or a detail row shows it, "Approved": some translations, the English
 * "approved" among them, start in lower case.
 */
@Composable
@ReadOnlyComposable
fun statusText(@StringRes id: Int): String = stringResource(id).replaceFirstChar { it.titlecase(currentLocale) }

/**
 * A phone number keeps its left-to-right order inside right-to-left text, where "+965 5555"
 * would read "5555 965+". An empty text stays empty, so a screen can still tell it apart.
 */
fun String.leftToRight(): String = if (isEmpty()) this else "\u2066$this\u2069"
