package solutions.maham.core.task

import java.util.Locale

/** What a stored or picked file is, which decides how it is shown and opened. */
enum class AttachmentKind {
    IMAGE,
    VIDEO,
    PDF,
    OTHER;

    companion object {
        private val IMAGES = setOf("jpg", "jpeg", "png", "webp", "gif", "bmp", "heic", "heif")
        private val VIDEOS = setOf("mp4", "mov", "m4v", "3gp", "webm", "mkv", "avi")

        /** By the extension of [path], as the Flutter file helpers tell images and videos apart. */
        fun of(path: String): AttachmentKind = when (extensionOf(path)) {
            in IMAGES -> IMAGE
            in VIDEOS -> VIDEO
            "pdf" -> PDF
            else -> OTHER
        }

        fun mimeTypeOf(path: String): String = when (val extension = extensionOf(path)) {
            "jpg", "jpeg" -> "image/jpeg"
            "png" -> "image/png"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "heic" -> "image/heic"
            "pdf" -> "application/pdf"
            "svg" -> "image/svg+xml"
            "doc" -> "application/msword"
            "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            "mp4", "m4v" -> "video/mp4"
            "mov" -> "video/quicktime"
            "3gp" -> "video/3gpp"
            "webm" -> "video/webm"
            else -> if (extension.isEmpty()) "application/octet-stream" else "application/$extension"
        }
    }
}

/** The extension of the last part of [path] in lower case, without a query; empty when it has none. */
fun extensionOf(path: String): String {
    val name = path.substringBefore('?').substringAfterLast('/')
    if ('.' !in name) return ""
    return name.substringAfterLast('.').lowercase(Locale.ROOT)
}

/**
 * What a pick of files leaves after the checks of the Flutter pickers.
 *
 * @property accepted the files that may be added, in the order they were picked.
 * @property hadUnsupported some files were of a type that is not allowed.
 * @property hadOversized some files were larger than allowed.
 * @property hitLimit more files were picked than there was room for; the rest were left out.
 */
data class AttachmentPick(
    val accepted: List<LocalFile>,
    val hadUnsupported: Boolean = false,
    val hadOversized: Boolean = false,
    val hitLimit: Boolean = false,
)

/**
 * The rules of a file field.
 *
 * @property extensions the allowed extensions, in lower case.
 * @property maxSizeMb the largest file, in megabytes.
 * @property maxCount the most files the field holds.
 */
data class AttachmentRules(val extensions: Set<String>, val maxSizeMb: Int, val maxCount: Int) {

    /** The media types the system picker is asked for. */
    val mimeTypes: List<String>
        get() = extensions.map { AttachmentKind.mimeTypeOf("file.$it") }.distinct()

    fun hasRoom(current: Int): Boolean = current < maxCount

    fun check(picked: List<LocalFile>, current: Int): AttachmentPick {
        var unsupported = false
        var oversized = false
        val valid = picked.filter { file ->
            val extension = extensionOf(file.name)
            when {
                extension !in extensions -> {
                    unsupported = true
                    false
                }
                file.size > maxSizeMb * BYTES_PER_MB -> {
                    oversized = true
                    false
                }
                else -> true
            }
        }
        val room = (maxCount - current).coerceAtLeast(0)
        return AttachmentPick(
            accepted = valid.take(room),
            hadUnsupported = unsupported,
            hadOversized = oversized,
            hitLimit = valid.size > room,
        )
    }

    companion object {
        private const val BYTES_PER_MB = 1024L * 1024L
        private val IMAGES = setOf("jpeg", "jpg", "png", "webp")

        /** The files of a task: documents and photos, five of at most 30 MB. */
        val TASK = AttachmentRules(IMAGES + "pdf", maxSizeMb = 30, maxCount = TaskDraft.MAX_FILES)

        /** The first pick of a day update offers photos only, as the Flutter form does. */
        val DAY_UPDATE_FIRST = AttachmentRules(IMAGES, maxSizeMb = 30, maxCount = TaskDayUpdateDraft.MAX_FILES)

        /** Adding more to a day update also offers PDF files. */
        val DAY_UPDATE_MORE = AttachmentRules(IMAGES + "pdf", maxSizeMb = 30, maxCount = TaskDayUpdateDraft.MAX_FILES)

        // The visitor form's pickers set no size limit.
        private const val UNLIMITED_MB = Int.MAX_VALUE

        /** The pages of a visitor's civil ID or passport: photos, two of each. */
        val VISITOR_DOCUMENT = AttachmentRules(IMAGES, maxSizeMb = UNLIMITED_MB, maxCount = 2)

        /** The photo of a visitor's vehicle. */
        val VISITOR_VEHICLE = AttachmentRules(IMAGES, maxSizeMb = UNLIMITED_MB, maxCount = 1)

        /** The proof of a delivery: photos and documents, five of at most 25 MB. */
        val DELIVERY = AttachmentRules(IMAGES + setOf("pdf", "doc", "docx"), maxSizeMb = 25, maxCount = 5)
    }
}
