package solutions.maham.platform

import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.SavedFile
import solutions.maham.data.push.DownloadNotifier

/**
 * Saves exports in [store] and, as the Flutter app does, announces each saved file in the
 * system tray, where a tap opens it later. The screen that exported still offers "Open" itself.
 */
class NotifyingExportFileStore(
    private val store: ExportFileStore,
    private val notifier: DownloadNotifier,
) : ExportFileStore {

    override suspend fun save(bytes: ByteArray, fileName: String, format: ExportFormat): SavedFile =
        store.save(bytes, fileName, format).also(notifier::downloadComplete)

    override fun open(file: SavedFile): Boolean = store.open(file)
}
