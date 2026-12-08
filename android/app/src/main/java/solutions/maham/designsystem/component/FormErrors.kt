package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import solutions.maham.designsystem.theme.Spacing

/**
 * The fields of a screen that show an error message right now. A tap on the button of an
 * unfinished form (see `onIncomplete` of [PrimaryButton]) brings the highest of them into view,
 * so a guard sees what is missing instead of a button that does nothing.
 *
 * [MahamScreen] gives one to its content and its bottom bar; [MahamTextField] and [PickerField]
 * join it while they show an error.
 */
@Stable
class FormErrorFields {
    // Read only in answer to a tap, so the list need not be observed.
    private val fields = LinkedHashMap<Any, Field>()

    private class Field(val requester: BringIntoViewRequester, var coordinates: LayoutCoordinates? = null)

    internal fun join(key: Any, requester: BringIntoViewRequester) {
        fields[key] = Field(requester)
    }

    internal fun place(key: Any, coordinates: LayoutCoordinates) {
        fields[key]?.coordinates = coordinates
    }

    internal fun leave(key: Any) {
        fields.remove(key)
    }

    /**
     * Waits for the messages that the tap just turned on to be laid out, then scrolls the
     * highest field with a message into view.
     */
    suspend fun revealFirst() {
        // The first frame recomposes with the messages, the second has them laid out.
        withFrameNanos { }
        withFrameNanos { }
        val first = fields.values
            .filter { it.coordinates?.isAttached == true }
            .minByOrNull { it.coordinates!!.boundsInRoot().top }
            ?: return
        first.requester.bringIntoView()
    }
}

/** The [FormErrorFields] of the screen, or null outside a [MahamScreen]. */
val LocalFormErrorFields = staticCompositionLocalOf<FormErrorFields?> { null }

/**
 * Lets a field that shows an error be found by [FormErrorFields.revealFirst]. Apply the result
 * to the field's outermost layout.
 */
@Composable
internal fun errorAnchor(hasError: Boolean): Modifier {
    val fields = LocalFormErrorFields.current ?: return Modifier
    val requester = remember { BringIntoViewRequester() }
    val key = remember { Any() }
    DisposableEffect(fields, hasError) {
        if (hasError) fields.join(key, requester)
        onDispose { fields.leave(key) }
    }
    if (!hasError) return Modifier
    return Modifier
        .bringIntoViewRequester(requester)
        .onGloballyPositioned { fields.place(key, it) }
}

/**
 * A field made of its own parts, such as a row of chips, a group of checkboxes or a card that
 * opens a picker, with its message under it while [error] is set. Like a text field, it is found
 * by the scroll to the first field that says what it needs.
 */
@Composable
fun FieldWithError(
    error: String?,
    modifier: Modifier = Modifier,
    verticalArrangement: Arrangement.Vertical = Arrangement.spacedBy(Spacing.small),
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(modifier = modifier.then(errorAnchor(error != null)), verticalArrangement = verticalArrangement) {
        content()
        if (error != null) FieldErrorMessage(error)
    }
}

/** The message under a field, in the error colour, as text fields and pickers show it. */
@Composable
fun FieldErrorMessage(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        modifier = modifier.padding(start = Spacing.normal),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.error,
    )
}
