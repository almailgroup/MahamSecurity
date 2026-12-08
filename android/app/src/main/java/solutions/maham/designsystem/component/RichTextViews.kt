package solutions.maham.designsystem.component

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.IconToggleButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.richtext.InlineStyle
import solutions.maham.core.richtext.LinkAddress
import solutions.maham.core.richtext.ListKind
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextEditing
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * Formatted text as it is drawn: list markers in front of their paragraphs, formats as span
 * styles and, when [onLink] is given, links that can be tapped. [mapping] relates offsets of
 * [RichText.text] to offsets of [text].
 */
internal class DisplayedRichText(val text: AnnotatedString, val mapping: OffsetMapping)

internal fun RichText.displayed(linkStyle: SpanStyle, onLink: ((String) -> Unit)?): DisplayedRichText {
    val markers = markers()
    val ranges = paragraphs
    // Where each paragraph starts once the markers before it, and its own, are drawn.
    val shifts = IntArray(ranges.size)
    var shift = 0
    markers.forEachIndexed { index, marker ->
        shift += marker?.length ?: 0
        shifts[index] = shift
    }
    val text = buildAnnotatedString {
        ranges.forEachIndexed { index, range ->
            markers[index]?.let(::append)
            append(this@displayed.text.substring(range.first, range.last + 1))
            if (index < ranges.lastIndex) append('\n')
        }
        // Formats are applied paragraph by paragraph, so that a marker never takes them on.
        ranges.forEachIndexed { index, range ->
            val paragraphEnd = range.last + 1
            styles.forEach { span ->
                val start = maxOf(span.start, range.first)
                val end = minOf(span.end, paragraphEnd)
                if (start < end) addStyle(span.style.spanStyle, start + shifts[index], end + shifts[index])
            }
            links.forEach { link ->
                val start = maxOf(link.start, range.first)
                val end = minOf(link.end, paragraphEnd)
                if (start >= end) return@forEach
                if (onLink != null) {
                    addLink(
                        LinkAnnotation.Url(link.url, TextLinkStyles(style = linkStyle)) { onLink(link.url) },
                        start + shifts[index],
                        end + shifts[index],
                    )
                } else {
                    addStyle(linkStyle, start + shifts[index], end + shifts[index])
                }
            }
        }
    }
    val starts = ranges.map { it.first }
    val ends = ranges.map { it.last + 1 }
    val originalLength = this.text.length
    val mapping = object : OffsetMapping {
        override fun originalToTransformed(offset: Int): Int {
            val clamped = offset.coerceIn(0, originalLength)
            val index = paragraphOf(starts, clamped)
            return (clamped + shifts[index]).coerceIn(0, text.length)
        }

        override fun transformedToOriginal(offset: Int): Int {
            val clamped = offset.coerceIn(0, text.length)
            // The last paragraph whose marker starts at or before the offset.
            var index = 0
            for (candidate in starts.indices) {
                val markerStart = starts[candidate] + shifts[candidate] - (markers[candidate]?.length ?: 0)
                if (markerStart <= clamped) index = candidate else break
            }
            val original = clamped - shifts[index]
            return original.coerceIn(starts[index], ends[index])
        }
    }
    return DisplayedRichText(text, mapping)
}

private fun paragraphOf(starts: List<Int>, offset: Int): Int {
    var low = 0
    var high = starts.lastIndex
    while (low < high) {
        val middle = (low + high + 1) / 2
        if (starts[middle] <= offset) low = middle else high = middle - 1
    }
    return low
}

private val InlineStyle.spanStyle: SpanStyle
    get() = when (this) {
        InlineStyle.BOLD -> SpanStyle(fontWeight = FontWeight.Bold)
        InlineStyle.ITALIC -> SpanStyle(fontStyle = FontStyle.Italic)
        InlineStyle.UNDERLINE -> SpanStyle(textDecoration = TextDecoration.Underline)
    }

@Composable
private fun linkStyle(): SpanStyle =
    SpanStyle(color = MaterialTheme.colorScheme.tertiary, textDecoration = TextDecoration.Underline)

/**
 * Shows the HTML of a policy or an instruction. A link opens in the browser after the user has
 * seen its address and confirmed, as in the Flutter app.
 */
@Composable
fun RichTextView(
    html: String?,
    modifier: Modifier = Modifier,
    style: TextStyle = MaterialTheme.typography.bodyMedium,
    color: Color = MaterialTheme.colorScheme.onSurface,
) {
    var linkToOpen by rememberSaveable { mutableStateOf<String?>(null) }
    val link = linkStyle()
    val document = remember(html) { RichTextHtml.parse(html) }
    val displayed = remember(document, link) { document.displayed(link) { url -> linkToOpen = url } }
    Text(text = displayed.text, modifier = modifier, style = style, color = color)

    linkToOpen?.let { address ->
        val uriHandler = LocalUriHandler.current
        ConfirmationDialog(
            title = stringResource(R.string.open_link),
            message = address,
            confirmLabel = stringResource(R.string.open_link),
            onConfirm = {
                linkToOpen = null
                try {
                    uriHandler.openUri(address)
                } catch (_: IllegalArgumentException) {
                    // Nothing on this phone can open the address.
                }
            },
            onDismiss = { linkToOpen = null },
        )
    }
}

/**
 * The text of a [RichTextEditor], held like a `TextFieldState`: by the ViewModel of the form,
 * which reads [document] and observes it with `snapshotFlow`.
 */
@Stable
class RichTextFieldState(initial: RichText = RichText.EMPTY) {

    var editing: RichTextEditing by mutableStateOf(RichTextEditing().replacingDocument(initial))
        private set

    /** What the text field shows, with the keyboard's composition. */
    var value: TextFieldValue by mutableStateOf(TextFieldValue(initial.text, TextRange(initial.text.length)))
        private set

    val document: RichText
        get() = editing.document

    fun onValueChange(new: TextFieldValue) {
        val next = editing.change(new.text, new.selection.start, new.selection.end)
        editing = next
        // A key that changed a list instead of the text: the field shows the document's text.
        value = if (next.document.text == new.text) new else next.fieldValue()
    }

    fun toggle(style: InlineStyle) {
        editing = editing.toggle(style)
    }

    fun toggleList(kind: ListKind) {
        editing = editing.toggleList(kind)
    }

    fun insertLink(text: String, url: String) {
        editing = editing.insertLink(text, url)
        value = editing.fieldValue()
    }

    /** Replaces the whole text, for a form that fills it in itself. */
    fun setDocument(document: RichText) {
        editing = RichTextEditing().replacingDocument(document)
        value = editing.fieldValue()
    }

    private fun RichTextEditing.fieldValue() = TextFieldValue(document.text, TextRange(selectionStart, selectionEnd))
}

/** Draws the document of the field over the plain text the field edits. */
private class RichTextTransformation(private val document: RichText, private val linkStyle: SpanStyle) : VisualTransformation {

    override fun filter(text: AnnotatedString): TransformedText {
        // Only while the field and the document disagree for a moment; the next frame agrees.
        if (text.text != document.text) return TransformedText(text, OffsetMapping.Identity)
        val displayed = document.displayed(linkStyle, onLink = null)
        return TransformedText(displayed.text, displayed.mapping)
    }

    override fun equals(other: Any?): Boolean =
        other is RichTextTransformation && other.document == document && other.linkStyle == linkStyle

    override fun hashCode(): Int = 31 * document.hashCode() + linkStyle.hashCode()
}

/**
 * A rich-text field with the toolbar of the Flutter editor: bold, italic, underline, bulleted
 * and numbered lists, and links.
 *
 * @param rightToLeft lays the field out right to left, for Arabic and Urdu text, whatever the
 *   language of the app.
 * @param error shown under the field in the error colour.
 */
@Composable
fun RichTextEditor(
    state: RichTextFieldState,
    placeholder: String,
    modifier: Modifier = Modifier,
    rightToLeft: Boolean = LocalLayoutDirection.current == LayoutDirection.Rtl,
    error: String? = null,
) {
    val colors = MaterialTheme.colorScheme
    var linkDialog by rememberSaveable { mutableStateOf(false) }
    val link = linkStyle()
    val transformation = remember(state.document, link) { RichTextTransformation(state.document, link) }

    Column(modifier = modifier.then(errorAnchor(error != null)), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        RichTextToolbar(
            active = state.editing.activeStyles,
            activeList = state.editing.activeList,
            onToggle = state::toggle,
            onToggleList = state::toggleList,
            onLink = { linkDialog = true },
        )
        CompositionLocalProvider(LocalLayoutDirection provides if (rightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr) {
            BasicTextField(
                value = state.value,
                onValueChange = state::onValueChange,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 160.dp)
                    .semantics { contentDescription = placeholder },
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = colors.onSurface, textDirection = TextDirection.Content),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, keyboardType = KeyboardType.Text),
                visualTransformation = transformation,
                cursorBrush = SolidColor(colors.primary),
                decorationBox = { field ->
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 160.dp)
                            .background(colors.surfaceContainerLowest, MaterialTheme.shapes.small)
                            .border(BorderStroke(1.dp, if (error != null) colors.error else colors.outline), MaterialTheme.shapes.small)
                            .padding(horizontal = Spacing.medium, vertical = Spacing.medium),
                    ) {
                        if (state.value.text.isEmpty()) {
                            Text(placeholder, style = MaterialTheme.typography.bodyLarge, color = colors.onSurfaceVariant)
                        }
                        field()
                    }
                },
            )
        }
        if (error != null) {
            Text(
                text = error,
                modifier = Modifier.padding(start = Spacing.normal),
                style = MaterialTheme.typography.bodySmall,
                color = colors.error,
            )
        }
    }

    if (linkDialog) {
        LinkDialog(
            initialText = state.editing.selectedText,
            initialAddress = state.editing.selectedLink,
            onConfirm = { text, address ->
                linkDialog = false
                state.insertLink(text, address)
            },
            onDismiss = { linkDialog = false },
        )
    }
}

@Composable
private fun RichTextToolbar(
    active: Set<InlineStyle>,
    activeList: ListKind?,
    onToggle: (InlineStyle) -> Unit,
    onToggleList: (ListKind) -> Unit,
    onLink: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceContainerHigh, MaterialTheme.shapes.medium)
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = Spacing.xSmall),
    ) {
        InlineStyle.entries.forEach { style ->
            ToolbarToggle(
                checked = style in active,
                iconRes = style.iconRes,
                labelRes = style.labelRes,
                onClick = { onToggle(style) },
            )
        }
        ListKind.entries.forEach { kind ->
            ToolbarToggle(
                checked = kind == activeList,
                iconRes = kind.iconRes,
                labelRes = kind.labelRes,
                onClick = { onToggleList(kind) },
            )
        }
        ToolbarToggle(checked = false, iconRes = R.drawable.ic_link, labelRes = R.string.insert_url, onClick = onLink)
    }
}

@Composable
private fun ToolbarToggle(checked: Boolean, @DrawableRes iconRes: Int, @StringRes labelRes: Int, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    // A chosen style is filled with the accent, so the state shows by more than a colour change.
    IconToggleButton(
        checked = checked,
        onCheckedChange = { onClick() },
        modifier = Modifier.sizeIn(minWidth = Sizes.touchTarget, minHeight = Sizes.touchTarget),
        colors = IconButtonDefaults.iconToggleButtonColors(
            contentColor = colors.onSurface,
            checkedContainerColor = colors.primary,
            checkedContentColor = colors.onPrimary,
        ),
    ) {
        Icon(painterResource(iconRes), contentDescription = stringResource(labelRes), modifier = Modifier.size(IconSizes.toolbar))
    }
}

@get:DrawableRes
private val InlineStyle.iconRes: Int
    get() = when (this) {
        InlineStyle.BOLD -> R.drawable.ic_format_bold
        InlineStyle.ITALIC -> R.drawable.ic_format_italic
        InlineStyle.UNDERLINE -> R.drawable.ic_format_underline
    }

@get:StringRes
private val InlineStyle.labelRes: Int
    get() = when (this) {
        InlineStyle.BOLD -> R.string.rich_text_bold
        InlineStyle.ITALIC -> R.string.rich_text_italic
        InlineStyle.UNDERLINE -> R.string.rich_text_underline
    }

@get:DrawableRes
private val ListKind.iconRes: Int
    get() = when (this) {
        ListKind.BULLET -> R.drawable.ic_format_list_bulleted
        ListKind.NUMBERED -> R.drawable.ic_format_list_numbered
    }

@get:StringRes
private val ListKind.labelRes: Int
    get() = when (this) {
        ListKind.BULLET -> R.string.rich_text_bulleted_list
        ListKind.NUMBERED -> R.string.rich_text_numbered_list
    }

/**
 * Asks for the text and the address of a link. "OK" waits until both are filled in and the
 * address starts with a known scheme; the address is marked wrong only once something is typed.
 * A tap on "OK" before that names the empty fields.
 */
@Composable
private fun LinkDialog(
    initialText: String,
    initialAddress: String,
    onConfirm: (text: String, address: String) -> Unit,
    onDismiss: () -> Unit,
) {
    val text = rememberTextFieldState(initialText)
    val address = rememberTextFieldState(initialAddress)
    val typedText = text.text.toString().trim()
    val typedAddress = address.text.toString().trim()
    val addressValid = LinkAddress.isValid(typedAddress)
    val canConfirm = typedText.isNotEmpty() && typedAddress.isNotEmpty() && addressValid
    var showsMissing by rememberSaveable { mutableStateOf(false) }
    val required = stringResource(R.string.error_extra_input_required)
    MahamDialog(
        title = stringResource(R.string.insert_url),
        onDismissRequest = onDismiss,
        buttons = {
            PrimaryButton(
                text = stringResource(R.string.ok),
                onClick = { onConfirm(typedText, typedAddress) },
                enabled = canConfirm,
                onIncomplete = { showsMissing = true },
            )
            SecondaryButton(text = stringResource(R.string.cancel), onClick = onDismiss)
        },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            MahamTextField(
                state = text,
                label = stringResource(R.string.rich_text_link_text),
                placeholder = stringResource(R.string.please_enter_text_for_your_link),
                error = required.takeIf { showsMissing && typedText.isEmpty() },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
            )
            MahamTextField(
                state = address,
                label = stringResource(R.string.rich_text_link_address),
                placeholder = stringResource(R.string.please_enter_the_link_url),
                error = when {
                    typedAddress.isNotEmpty() && !addressValid -> stringResource(R.string.please_enter_valid_link)
                    showsMissing && typedAddress.isEmpty() -> required
                    else -> null
                },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, autoCorrectEnabled = false, imeAction = ImeAction.Done),
                textDirection = TextDirection.Ltr,
            )
        }
    }
}
