package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.PictureFileStore
import solutions.maham.data.push.SystemNotifications
import solutions.maham.platform.DownloadsExportFileStore
import solutions.maham.platform.NotifyingExportFileStore

/** Where every exported list (Excel or PDF), and every picture the app saves, is saved and opened from. */
@Module
@InstallIn(SingletonComponent::class)
object ExportModule {

    @Provides
    fun exportFileStore(store: DownloadsExportFileStore, notifications: SystemNotifications): ExportFileStore =
        NotifyingExportFileStore(store, notifications)

    /** A picture the app draws, such as a site's QR code, is saved beside the exports and opened at once. */
    @Provides
    fun pictureFileStore(store: DownloadsExportFileStore): PictureFileStore = store
}
