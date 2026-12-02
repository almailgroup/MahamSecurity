package solutions.maham.core.richtext

/** The character formats the editor offers, as in the toolbar of the Flutter editor. */
enum class InlineStyle { BOLD, ITALIC, UNDERLINE }

/** The lists the editor offers. */
enum class ListKind { BULLET, NUMBERED }

/** [style] applies to the characters from [start] up to, not including, [end]. */
data class StyleSpan(val start: Int, val end: Int, val style: InlineStyle)

/** The characters from [start] up to, not including, [end] lead to [url]. */
data class LinkSpan(val start: Int, val end: Int, val url: String)

/**
 * Formatted text as the policy and instruction texts use it, without markup: [text] holds the
 * paragraphs separated by `\n`, [lists] the list kind of each paragraph (null for a plain
 * paragraph), and [styles] and [links] the formatted ranges of [text].
 *
 * Build one with [of], which keeps the ranges inside the text and merges touching ranges of the
 * same format, so that two values with the same content are equal.
 */
class RichText private constructor(
    val text: String,
    val styles: List<StyleSpan>,
    val links: List<LinkSpan>,
    val lists: List<ListKind?>,
) {
    /** Where each paragraph starts and ends in [text], the end excluding its `\n`. */
    val paragraphs: List<IntRange> by lazy {
        buildList {
            var start = 0
            text.forEachIndexed { index, char ->
                if (char == '\n') {
                    add(start until index)
                    start = index + 1
                }
            }
            add(start until text.length)
        }
    }

    /** The index of the paragraph that holds [offset]; an offset on a `\n` belongs to the paragraph it ends. */
    fun paragraphAt(offset: Int): Int {
        val target = offset.coerceIn(0, text.length)
        var index = 0
        for (position in 0 until target) if (text[position] == '\n') index++
        return index
    }

    /** The formats of the character at [index]. */
    fun stylesAt(index: Int): Set<InlineStyle> =
        styles.filter { index >= it.start && index < it.end }.mapTo(mutableSetOf()) { it.style }

    /** The link of the character at [index], if any. */
    fun linkAt(index: Int): LinkSpan? = links.firstOrNull { index >= it.start && index < it.end }

    /**
     * What is drawn in front of each paragraph: `• ` for a bullet, `1. `, `2. ` … for a run of
     * numbered paragraphs, which any other paragraph ends; null for a plain paragraph.
     */
    fun markers(): List<String?> {
        var number = 0
        return lists.map { kind ->
            when (kind) {
                ListKind.BULLET -> {
                    number = 0
                    BULLET_MARKER
                }
                ListKind.NUMBERED -> {
                    number++
                    "$number. "
                }
                null -> {
                    number = 0
                    null
                }
            }
        }
    }

    /** True when there is nothing to show: no characters and no list. */
    val isEmpty: Boolean
        get() = text.isEmpty() && lists.all { it == null }

    /**
     * [text] with the range from [start] to [end] replaced by [inserted]. The inserted
     * characters get exactly the formats in [insertedStyles]; a link around the replaced range
     * grows over them. The paragraphs that the range joins take the list kind of the first one,
     * and the paragraphs that [inserted] starts take it too.
     */
    fun replace(start: Int, end: Int, inserted: String, insertedStyles: Set<InlineStyle>): RichText {
        val from = start.coerceIn(0, text.length)
        val to = end.coerceIn(from, text.length)
        val delta = inserted.length - (to - from)

        // A range that starts where text is inserted does not take it in, nor does one that
        // ends there; one that runs across the replaced range does.
        fun shiftedStart(position: Int): Int = when {
            position < from -> position
            position >= to -> position + delta
            else -> from
        }

        fun shiftedEnd(position: Int): Int = when {
            position <= from -> position
            position >= to -> position + delta
            else -> from
        }

        val insertedEnd = from + inserted.length
        val movedStyles = styles.map { StyleSpan(shiftedStart(it.start), shiftedEnd(it.end), it.style) }
        val newStyles = InlineStyle.entries.flatMap { style ->
            val ranges = movedStyles.filter { it.style == style }
            if (style in insertedStyles) {
                ranges + StyleSpan(from, insertedEnd, style)
            } else {
                ranges.flatMap { it.without(from, insertedEnd) }
            }
        }
        val newLinks = links.map { LinkSpan(shiftedStart(it.start), shiftedEnd(it.end), it.url) }

        val firstParagraph = paragraphAt(from)
        val lastParagraph = paragraphAt(to)
        val kind = lists[firstParagraph]
        val newLists = lists.take(firstParagraph) +
            List(inserted.count { it == '\n' } + 1) { kind } +
            lists.drop(lastParagraph + 1)

        return of(text.substring(0, from) + inserted + text.substring(to), newStyles, newLinks, newLists)
    }

    /** [style] over the range, added when part of the range lacks it and removed when all of it has it. */
    fun toggleStyle(start: Int, end: Int, style: InlineStyle): RichText {
        if (start >= end) return this
        val mine = styles.filter { it.style == style }
        val others = styles.filter { it.style != style }
        val covered = (start until end).all { index -> mine.any { index >= it.start && index < it.end } }
        val changed = if (covered) mine.flatMap { it.without(start, end) } else mine + StyleSpan(start, end, style)
        return of(text, others + changed, links, lists)
    }

    /** True when every character from [start] to [end] has [style]. */
    fun hasStyle(start: Int, end: Int, style: InlineStyle): Boolean =
        start < end && (start until end).all { index -> styles.any { it.style == style && index >= it.start && index < it.end } }

    /** [url] over the range, in place of any link there. */
    fun withLink(start: Int, end: Int, url: String): RichText {
        if (start >= end) return this
        val kept = links.flatMap { link ->
            listOf(LinkSpan(link.start, minOf(link.end, start), link.url), LinkSpan(maxOf(link.start, end), link.end, link.url))
        }
        return of(text, styles, kept + LinkSpan(start, end, url), lists)
    }

    /** The paragraphs from [first] to [last] (indexes) set to [kind]. */
    fun withList(first: Int, last: Int, kind: ListKind?): RichText =
        of(text, styles, links, lists.mapIndexed { index, current -> if (index in first..last) kind else current })

    override fun equals(other: Any?): Boolean =
        other is RichText && other.text == text && other.styles == styles && other.links == links && other.lists == lists

    override fun hashCode(): Int = listOf(text, styles, links, lists).hashCode()

    override fun toString(): String = "RichText(text=$text, styles=$styles, links=$links, lists=$lists)"

    private fun StyleSpan.without(from: Int, to: Int): List<StyleSpan> =
        listOf(StyleSpan(start, minOf(end, from), style), StyleSpan(maxOf(start, to), end, style)).filter { it.start < it.end }

    companion object {
        const val BULLET_MARKER = "• "

        val EMPTY: RichText = of("")

        /** Plain text: one paragraph per line, without formats. */
        fun plain(text: String): RichText = of(text.replace("\r\n", "\n").replace('\r', '\n'))

        /**
         * The rich text of [text]. Ranges are cut to the text, empty ones dropped and touching
         * ones of the same format merged; [lists] is cut or padded with plain paragraphs to
         * the number of paragraphs.
         */
        fun of(
            text: String,
            styles: List<StyleSpan> = emptyList(),
            links: List<LinkSpan> = emptyList(),
            lists: List<ListKind?> = emptyList(),
        ): RichText {
            val length = text.length
            val paragraphCount = text.count { it == '\n' } + 1
            val mergedStyles = InlineStyle.entries.flatMap { style ->
                merge(styles.filter { it.style == style }.map { it.start..it.end }, length).map { StyleSpan(it.first, it.last, style) }
            }
            val sortedLinks = links
                .map { LinkSpan(it.start.coerceIn(0, length), it.end.coerceIn(0, length), it.url) }
                .filter { it.start < it.end && it.url.isNotBlank() }
                .sortedBy { it.start }
            val mergedLinks = mutableListOf<LinkSpan>()
            for (link in sortedLinks) {
                val last = mergedLinks.lastOrNull()
                when {
                    last != null && last.url == link.url && link.start <= last.end ->
                        mergedLinks[mergedLinks.lastIndex] = last.copy(end = maxOf(last.end, link.end))
                    // A link that starts inside another one gives way to it.
                    last != null && link.start < last.end ->
                        if (link.end > last.end) mergedLinks += link.copy(start = last.end)
                    else -> mergedLinks += link
                }
            }
            val fittedLists = lists.take(paragraphCount) + List((paragraphCount - lists.size).coerceAtLeast(0)) { null }
            return RichText(text, mergedStyles, mergedLinks, fittedLists)
        }

        // The ranges here are start..end with an exclusive end.
        private fun merge(ranges: List<IntRange>, length: Int): List<IntRange> {
            val sorted = ranges
                .map { it.first.coerceIn(0, length)..it.last.coerceIn(0, length) }
                .filter { it.first < it.last }
                .sortedBy { it.first }
            val merged = mutableListOf<IntRange>()
            for (range in sorted) {
                val last = merged.lastOrNull()
                if (last != null && range.first <= last.last) {
                    merged[merged.lastIndex] = last.first..maxOf(last.last, range.last)
                } else {
                    merged += range
                }
            }
            return merged
        }
    }
}
