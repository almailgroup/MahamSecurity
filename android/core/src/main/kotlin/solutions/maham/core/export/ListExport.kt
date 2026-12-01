package solutions.maham.core.export

import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * The two files a list can be exported to. [value] is the `exportType` every export endpoint
 * takes.
 */
enum class ExportFormat(val value: Int, val extension: String, val mimeType: String) {
    EXCEL(1, "xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    PDF(2, "pdf", "application/pdf"),
}

/**
 * The name an export is saved under, `attendance-list-report-20261112150000.xlsx`: the list's
 * prefix and the phone's own clock, as the Flutter app names it. The name the server suggests
 * is not used.
 */
fun exportFileName(prefix: String, format: ExportFormat, at: LocalDateTime): String =
    "$prefix-${at.format(STAMP)}.${format.extension}"

// Latin digits whatever the app's language, so that the files sort by time.
private val STAMP: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyyMMddHHmmss", Locale.ROOT)

/**
 * A file an export was saved to.
 *
 * @property location where the phone keeps it, in the form the store that saved it can open again.
 */
data class SavedFile(val name: String, val location: String, val format: ExportFormat)

/** Where exported lists are kept on the phone, and how one is opened again. */
interface ExportFileStore {

    /** Saves [bytes] under [fileName]. Throws [java.io.IOException] when the file cannot be written. */
    suspend fun save(bytes: ByteArray, fileName: String, format: ExportFormat): SavedFile

    /**
     * Opens [file] in the app the phone has for it, or else the folder it is in. False when
     * neither can be opened.
     */
    fun open(file: SavedFile): Boolean
}
