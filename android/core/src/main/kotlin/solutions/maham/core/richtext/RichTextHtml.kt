package solutions.maham.core.richtext

/**
 * Reads and writes the HTML that policy and instruction texts are stored in. The Flutter app
 * and the web panel write it with a Quill editor: paragraphs, line breaks, bold, italic,
 * underline, links and bulleted and numbered lists. Anything else is read as its text.
 */
object RichTextHtml {

    /**
     * The rich text of [html]. A value without any tag is plain text, one paragraph per line,
     * as older records hold it.
     */
    fun parse(html: String?): RichText {
        if (html.isNullOrBlank()) return RichText.EMPTY
        if (!TAG.containsMatchIn(html)) return RichText.plain(html.trim())
        return HtmlReader(html).read()
    }

    /**
     * [text] as HTML: a `<p>` per paragraph (`<p><br></p>` when it is empty), `<ul>` and `<ol>`
     * around list items, and `<a href>`, `<strong>`, `<em>` and `<u>` inside them. Empty text
     * gives an empty string.
     */
    fun write(text: RichText): String {
        if (text.isEmpty) return ""
        val out = StringBuilder()
        var openList: ListKind? = null
        text.paragraphs.forEachIndexed { index, range ->
            val kind = text.lists[index]
            if (kind != openList) {
                openList?.let { out.append(if (it == ListKind.BULLET) "</ul>" else "</ol>") }
                kind?.let { out.append(if (it == ListKind.BULLET) "<ul>" else "<ol>") }
                openList = kind
            }
            val content = inline(text, range.first, range.last + 1)
            when {
                kind != null -> out.append("<li>").append(content).append("</li>")
                content.isEmpty() -> out.append("<p><br></p>")
                else -> out.append("<p>").append(content).append("</p>")
            }
        }
        openList?.let { out.append(if (it == ListKind.BULLET) "</ul>" else "</ol>") }
        return out.toString()
    }

    /** The characters from [start] to [end], with their formats as nested tags. */
    private fun inline(text: RichText, start: Int, end: Int): String {
        if (start >= end) return ""
        val cuts = sortedSetOf(start, end)
        text.styles.forEach { cuts += it.start.coerceIn(start, end); cuts += it.end.coerceIn(start, end) }
        text.links.forEach { cuts += it.start.coerceIn(start, end); cuts += it.end.coerceIn(start, end) }
        val out = StringBuilder()
        // Tags are kept open across pieces that share them: the link outermost, then the formats.
        val open = mutableListOf<Tag>()
        cuts.toList().zipWithNext().forEach { (from, to) ->
            if (from >= to) return@forEach
            val link = text.linkAt(from)
            val styles = text.stylesAt(from)
            val wanted = buildList {
                link?.let { add(Tag.Link(it.url)) }
                if (InlineStyle.BOLD in styles) add(Tag.Format("strong"))
                if (InlineStyle.ITALIC in styles) add(Tag.Format("em"))
                if (InlineStyle.UNDERLINE in styles) add(Tag.Format("u"))
            }
            var shared = 0
            while (shared < open.size && shared < wanted.size && open[shared] == wanted[shared]) shared++
            while (open.size > shared) out.append(open.removeAt(open.lastIndex).close)
            wanted.drop(shared).forEach { tag ->
                out.append(tag.open)
                open += tag
            }
            out.append(escape(text.text.substring(from, to)))
        }
        while (open.isNotEmpty()) out.append(open.removeAt(open.lastIndex).close)
        return out.toString()
    }

    private sealed interface Tag {
        val open: String
        val close: String

        data class Format(val name: String) : Tag {
            override val open: String get() = "<$name>"
            override val close: String get() = "</$name>"
        }

        data class Link(val url: String) : Tag {
            override val open: String get() = "<a href=\"${escape(url)}\" target=\"_blank\">"
            override val close: String get() = "</a>"
        }
    }

    internal fun escape(value: String): String = buildString(value.length) {
        value.forEach { char ->
            when (char) {
                '&' -> append("&amp;")
                '<' -> append("&lt;")
                '>' -> append("&gt;")
                '"' -> append("&quot;")
                else -> append(char)
            }
        }
    }

    private val TAG = Regex("<\\s*/?\\s*[a-zA-Z!]")
}

/**
 * A small HTML reader for [RichTextHtml.parse]: it walks the tags in order and builds the
 * paragraphs, the formats and the links. Whitespace is collapsed as a browser does.
 */
private class HtmlReader(private val html: String) {

    private val text = StringBuilder()
    private val styles = mutableListOf<StyleSpan>()
    private val links = mutableListOf<LinkSpan>()
    private val lists = mutableListOf<ListKind?>(null)

    // Whether the last paragraph has been taken into use by content or by a block of its own.
    private var paragraphInUse = false

    // An empty paragraph that a <br> made deliberate, so that the next block does not reuse it.
    private var paragraphKept = false

    // A block has ended: inline content after it starts a new paragraph.
    private var blockEnded = false

    // A <br> after content: it becomes a new paragraph only if more content follows in the block.
    private var pendingBreak = false

    private val formatDepth = IntArray(InlineStyle.entries.size)
    private val linkStack = ArrayDeque<String?>()
    private val listStack = ArrayDeque<ListKind>()

    fun read(): RichText {
        var index = 0
        while (index < html.length) {
            val open = html.indexOf('<', index)
            if (open < 0) {
                appendText(html.substring(index))
                break
            }
            if (open > index) appendText(html.substring(index, open))
            index = when {
                html.startsWith("<!--", open) -> html.indexOf("-->", open + 4).let { if (it < 0) html.length else it + 3 }
                else -> {
                    val close = findTagEnd(open)
                    if (close < 0) {
                        appendText(html.substring(open))
                        html.length
                    } else {
                        handleTag(html.substring(open + 1, close))
                        close + 1
                    }
                }
            }
            if (skipUntil != null) {
                val endTag = html.indexOf("</$skipUntil", index, ignoreCase = true)
                index = if (endTag < 0) html.length else endTag
                skipUntil = null
            }
        }
        trimParagraphEnd()
        // A trailing empty paragraph that nothing asked for is not part of the text.
        while (lists.size > 1 && currentParagraphLength() == 0 && !paragraphKept) {
            text.setLength(text.length - 1)
            lists.removeAt(lists.lastIndex)
            paragraphKept = true
        }
        return RichText.of(text.toString(), styles, links, lists)
    }

    private var skipUntil: String? = null

    private fun findTagEnd(from: Int): Int {
        var quote: Char? = null
        for (position in from + 1 until html.length) {
            val char = html[position]
            when {
                quote != null -> if (char == quote) quote = null
                char == '"' || char == '\'' -> quote = char
                char == '>' -> return position
            }
        }
        return -1
    }

    private fun handleTag(raw: String) {
        val body = raw.trim()
        if (body.startsWith("!") || body.startsWith("?")) return
        val closing = body.startsWith("/")
        val name = body.removePrefix("/").trim().takeWhile { it.isLetterOrDigit() }.lowercase()
        if (name.isEmpty()) return
        if (closing) closeTag(name) else openTag(name, body)
    }

    private fun openTag(name: String, body: String) {
        when (name) {
            "br" -> lineBreak()
            "p", "div", "blockquote", "pre", "section", "article", "header", "footer" -> startBlock(null)
            "h1", "h2", "h3", "h4", "h5", "h6" -> {
                startBlock(null)
                formatDepth[InlineStyle.BOLD.ordinal]++
            }
            "li" -> startBlock(listStack.lastOrNull() ?: ListKind.BULLET)
            "ul" -> listStack.addLast(ListKind.BULLET)
            "ol" -> listStack.addLast(ListKind.NUMBERED)
            "strong", "b" -> formatDepth[InlineStyle.BOLD.ordinal]++
            "em", "i", "cite" -> formatDepth[InlineStyle.ITALIC.ordinal]++
            "u", "ins" -> formatDepth[InlineStyle.UNDERLINE.ordinal]++
            "a" -> linkStack.addLast(HREF.find(body)?.let { match -> decode(match.groupValues.drop(2).firstOrNull { it.isNotEmpty() }.orEmpty()) })
            "script", "style", "head", "title" -> if (!body.endsWith("/")) skipUntil = name
        }
    }

    private fun closeTag(name: String) {
        when (name) {
            "p", "div", "blockquote", "pre", "section", "article", "header", "footer", "li" -> endBlock()
            "h1", "h2", "h3", "h4", "h5", "h6" -> {
                endBlock()
                decrease(InlineStyle.BOLD)
            }
            "ul", "ol" -> {
                listStack.removeLastOrNull()
                endBlock()
            }
            "strong", "b" -> decrease(InlineStyle.BOLD)
            "em", "i", "cite" -> decrease(InlineStyle.ITALIC)
            "u", "ins" -> decrease(InlineStyle.UNDERLINE)
            "a" -> linkStack.removeLastOrNull()
        }
    }

    private fun decrease(style: InlineStyle) {
        if (formatDepth[style.ordinal] > 0) formatDepth[style.ordinal]--
    }

    private fun startBlock(kind: ListKind?) {
        pendingBreak = false
        blockEnded = false
        // A block inside an empty block (a <p> inside an <li>) stays in the same paragraph.
        if (paragraphInUse && currentParagraphLength() == 0 && !paragraphKept) {
            if (kind != null) lists[lists.lastIndex] = kind
            return
        }
        newParagraph(kind)
    }

    private fun endBlock() {
        pendingBreak = false
        if (paragraphInUse) blockEnded = true
    }

    private fun lineBreak() {
        when {
            blockEnded || !paragraphInUse -> {
                newParagraph(null)
                paragraphKept = true
            }
            pendingBreak -> {
                newParagraph(lists.last())
                paragraphKept = true
            }
            currentParagraphLength() == 0 -> paragraphKept = true
            else -> pendingBreak = true
        }
    }

    private fun appendText(raw: String) {
        var piece = WHITESPACE.replace(raw, " ")
        if (piece.isBlank() && (blockEnded || !paragraphInUse || pendingBreak || currentParagraphLength() == 0)) return
        when {
            pendingBreak -> {
                newParagraph(lists.last())
                pendingBreak = false
            }
            blockEnded || !paragraphInUse -> newParagraph(null)
        }
        if (currentParagraphLength() == 0 || text.endsWith(' ')) piece = piece.trimStart(' ')
        // An encoded line break is a space here: paragraphs come from tags only.
        val decoded = decode(piece).replace('\n', ' ')
        if (decoded.isEmpty()) return
        val start = text.length
        text.append(decoded)
        val end = text.length
        InlineStyle.entries.forEach { style -> if (formatDepth[style.ordinal] > 0) styles += StyleSpan(start, end, style) }
        linkStack.lastOrNull()?.let { url -> links += LinkSpan(start, end, url) }
    }

    private fun newParagraph(kind: ListKind?) {
        if (!paragraphInUse) {
            lists[lists.lastIndex] = kind
        } else {
            trimParagraphEnd()
            text.append('\n')
            lists += kind
        }
        paragraphInUse = true
        paragraphKept = false
        blockEnded = false
    }

    private fun trimParagraphEnd() {
        val before = text.length
        while (text.isNotEmpty() && text.last() == ' ' && currentParagraphLength() > 0) text.setLength(text.length - 1)
        if (text.length == before) return
        // Ranges that covered the removed spaces must not reach into the next paragraph.
        val end = text.length
        styles.replaceAll { if (it.end > end) it.copy(end = end) else it }
        links.replaceAll { if (it.end > end) it.copy(end = end) else it }
    }

    private fun currentParagraphLength(): Int = text.length - (text.lastIndexOf('\n') + 1)

    private fun decode(value: String): String {
        if ('&' !in value) return value
        return ENTITY.replace(value) { match ->
            val name = match.groupValues[1]
            when {
                name.startsWith("#x") || name.startsWith("#X") -> name.drop(2).toIntOrNull(16)?.let(::codePoint)
                name.startsWith("#") -> name.drop(1).toIntOrNull()?.let(::codePoint)
                else -> NAMED[name.lowercase()]
            } ?: match.value
        }
    }

    private fun codePoint(value: Int): String? =
        if (Character.isValidCodePoint(value) && value != 0) String(Character.toChars(value)) else null

    private companion object {
        val WHITESPACE = Regex("[ \\t\\n\\r\\u000C]+")
        val ENTITY = Regex("&(#[xX][0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);")
        val HREF = Regex("href\\s*=\\s*(\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", RegexOption.IGNORE_CASE)
        val NAMED = mapOf(
            "amp" to "&",
            "lt" to "<",
            "gt" to ">",
            "quot" to "\"",
            "apos" to "'",
            "nbsp" to "\u00A0",
            "ndash" to "–",
            "mdash" to "—",
            "hellip" to "…",
            "lsquo" to "‘",
            "rsquo" to "’",
            "ldquo" to "“",
            "rdquo" to "”",
            "bull" to "•",
            "copy" to "©",
            "reg" to "®",
        )
    }
}
