package solutions.maham.core.richtext

/**
 * The state of a rich-text editor: the [document], the selection, and the formats the next
 * typed characters get. The text field reports every change of text or selection to [change];
 * the toolbar calls [toggle], [toggleList] and [insertLink].
 *
 * Lists are a property of the paragraph, not characters of the text: Enter in a list item
 * continues the list, Enter in an empty item ends it, and Backspace at the start of an item
 * turns it back into a plain paragraph.
 *
 * @property typingStyles the formats of the next typed character: those of the character
 *   before the caret, until the toolbar turns one on or off.
 */
data class RichTextEditing(
    val document: RichText = RichText.EMPTY,
    val selectionStart: Int = 0,
    val selectionEnd: Int = 0,
    val typingStyles: Set<InlineStyle> = emptySet(),
) {
    val isCollapsed: Boolean
        get() = selectionStart == selectionEnd

    private val selectionMin: Int
        get() = minOf(selectionStart, selectionEnd)

    private val selectionMax: Int
        get() = maxOf(selectionStart, selectionEnd)

    /**
     * The editor after the field showed [newText] with the selection from [newStart] to
     * [newEnd]. The result's text can differ from [newText] where a key works on the list of a
     * paragraph rather than on the text; the field then shows the result's text.
     */
    fun change(newText: String, newStart: Int, newEnd: Int): RichTextEditing {
        val old = document.text
        val start = newStart.coerceIn(0, newText.length)
        val end = newEnd.coerceIn(0, newText.length)
        if (newText == old) {
            if (start == selectionStart && end == selectionEnd) return this
            return copy(selectionStart = start, selectionEnd = end, typingStyles = stylesForCaret(document, minOf(start, end)))
        }
        val edit = diff(old, newText, minOf(start, end), maxOf(start, end))

        // Enter in an empty list item ends the list instead of adding an item.
        if (edit.removedEnd == edit.removedStart && edit.inserted == "\n") {
            val paragraph = document.paragraphAt(edit.removedStart)
            if (document.lists[paragraph] != null && document.paragraphs[paragraph].isEmpty()) {
                return copy(document = document.withList(paragraph, paragraph, null), selectionStart = edit.removedStart, selectionEnd = edit.removedStart)
            }
        }
        // Backspace at the start of a list item makes it a plain paragraph.
        if (edit.inserted.isEmpty() && edit.removedEnd == edit.removedStart + 1 && old[edit.removedStart] == '\n' &&
            isCollapsed && selectionStart == edit.removedEnd
        ) {
            val next = document.paragraphAt(edit.removedEnd)
            if (document.lists[next] != null) {
                return copy(document = document.withList(next, next, null), selectionStart = edit.removedEnd, selectionEnd = edit.removedEnd)
            }
        }

        val styles = if (isCollapsed) typingStyles else stylesForCaret(document, selectionMin, inside = true)
        val edited = document.replace(edit.removedStart, edit.removedEnd, edit.inserted, styles)
        return RichTextEditing(edited, start, end, if (start == end && edit.inserted.isNotEmpty()) styles else stylesForCaret(edited, minOf(start, end)))
    }

    /**
     * Turns [style] on or off: over the selection when there is one, else for the characters
     * typed next.
     */
    fun toggle(style: InlineStyle): RichTextEditing = if (isCollapsed) {
        copy(typingStyles = if (style in typingStyles) typingStyles - style else typingStyles + style)
    } else {
        copy(document = document.toggleStyle(selectionMin, selectionMax, style))
    }

    /**
     * Makes the paragraphs of the selection items of a [kind] list, or plain paragraphs again
     * when all of them already are.
     */
    fun toggleList(kind: ListKind): RichTextEditing {
        val first = document.paragraphAt(selectionMin)
        val last = document.paragraphAt(selectionMax)
        val allOfKind = (first..last).all { document.lists[it] == kind }
        return copy(document = document.withList(first, last, if (allOfKind) null else kind))
    }

    /** Puts [text], leading to [url], in place of the selection, and the caret after it. */
    fun insertLink(text: String, url: String): RichTextEditing {
        if (text.isEmpty() || url.isBlank()) return this
        val styles = if (isCollapsed) typingStyles else stylesForCaret(document, selectionMin, inside = true)
        val replaced = document.replace(selectionMin, selectionMax, text, styles)
        val end = selectionMin + text.length
        return RichTextEditing(replaced.withLink(selectionMin, end, url.trim()), end, end, styles)
    }

    /** The formats the toolbar shows as on: those of the next typed character, or of the whole selection. */
    val activeStyles: Set<InlineStyle>
        get() = if (isCollapsed) {
            typingStyles
        } else {
            InlineStyle.entries.filterTo(mutableSetOf()) { document.hasStyle(selectionMin, selectionMax, it) }
        }

    /** The list kind the toolbar shows as on: the one every paragraph of the selection has. */
    val activeList: ListKind?
        get() {
            val first = document.paragraphAt(selectionMin)
            val last = document.paragraphAt(selectionMax)
            val kind = document.lists[first]
            return kind.takeIf { (first..last).all { document.lists[it] == kind } }
        }

    /** The selected characters on one line, which the link dialog offers as the link's text. */
    val selectedText: String
        get() = document.text.substring(selectionMin, selectionMax).replace("\n", "")

    /** The address of a link in the selection, which the link dialog offers to change. */
    val selectedLink: String
        get() = if (isCollapsed) "" else document.links.firstOrNull { it.start < selectionMax && it.end > selectionMin }?.url.orEmpty()

    /** The editor with [document] in place of the current one and the caret at its end. */
    fun replacingDocument(document: RichText): RichTextEditing {
        val end = document.text.length
        return RichTextEditing(document, end, end, stylesForCaret(document, end))
    }

    private data class Edit(val removedStart: Int, val removedEnd: Int, val inserted: String)

    /**
     * Which range of [old] was replaced to give [new]. Typing and deleting are recognised by
     * the caret, so that a character typed next to an identical one is placed where it was
     * typed; anything else is the shortest change between the common start and end.
     */
    private fun diff(old: String, new: String, newSelectionStart: Int, newSelectionEnd: Int): Edit {
        val grown = new.length - old.length
        if (newSelectionStart == newSelectionEnd) {
            val caret = newSelectionStart
            if (grown > 0) {
                val at = caret - grown
                if (at >= 0 && old.regionMatches(0, new, 0, at) && old.regionMatches(at, new, caret, old.length - at)) {
                    return Edit(at, at, new.substring(at, caret))
                }
            } else if (grown < 0) {
                val removed = -grown
                if (caret + removed <= old.length && old.regionMatches(0, new, 0, caret) &&
                    old.regionMatches(caret + removed, new, caret, new.length - caret)
                ) {
                    return Edit(caret, caret + removed, "")
                }
            }
        }
        var prefix = 0
        val shorter = minOf(old.length, new.length)
        while (prefix < shorter && old[prefix] == new[prefix]) prefix++
        var suffix = 0
        while (suffix < shorter - prefix && old[old.length - 1 - suffix] == new[new.length - 1 - suffix]) suffix++
        return Edit(prefix, old.length - suffix, new.substring(prefix, new.length - suffix))
    }

    private companion object {
        /**
         * The formats the caret takes on at [offset]: those of the character before it, or of
         * the first character at the very start. With [inside], those of the character at the
         * offset itself, which a replaced selection starts with.
         */
        fun stylesForCaret(document: RichText, offset: Int, inside: Boolean = false): Set<InlineStyle> {
            val text = document.text
            if (text.isEmpty()) return emptySet()
            val index = when {
                inside -> offset
                offset > 0 && text[offset - 1] != '\n' -> offset - 1
                offset < text.length && text[offset] != '\n' -> offset
                offset > 0 -> offset - 1
                else -> return emptySet()
            }.coerceIn(0, text.length - 1)
            return document.stylesAt(index)
        }
    }
}
