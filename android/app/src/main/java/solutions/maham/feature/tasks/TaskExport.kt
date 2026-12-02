package solutions.maham.feature.tasks

import java.io.IOException
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import solutions.maham.R
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.exportFileName
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.at
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageAction
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * Downloads an export with [download], saves it in the phone's Downloads under [prefix] and the
 * phone's clock, and offers to open it, as the export menus of the Flutter lists do.
 */
internal suspend fun saveTaskExport(
    files: ExportFileStore,
    messenger: AppMessenger,
    time: TimeSource,
    prefix: String,
    format: ExportFormat,
    download: suspend () -> ByteArray,
) {
    try {
        val bytes = download()
        val name = exportFileName(prefix, format, time.now().at(ZoneId.systemDefault()))
        val file = try {
            files.save(bytes, name, format)
        } catch (_: IOException) {
            messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
            return
        }
        messenger.showSuccess(
            uiText(R.string.file_downloaded_successfully),
            MessageAction(uiText(R.string.open)) {
                if (!files.open(file)) messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR)
            },
        )
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
    }
}
