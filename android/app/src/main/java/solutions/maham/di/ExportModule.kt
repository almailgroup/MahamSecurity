package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import solutions.maham.core.export.ExportFileStore
import solutions.maham.data.push.SystemNotifications
import solutions.maham.platform.DownloadsExportFileStore
import solutions.maham.platform.NotifyingExportFileStore

/** Where every exported list (Excel or PDF) is saved and opened from. */
@Module
@InstallIn(SingletonComponent::class)
object ExportModule {

    @Provides
    fun exportFileStore(store: DownloadsExportFileStore, notifications: SystemNotifications): ExportFileStore =
        NotifyingExportFileStore(store, notifications)
}
