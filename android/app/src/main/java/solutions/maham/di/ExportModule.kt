package solutions.maham.di

import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import solutions.maham.core.export.ExportFileStore
import solutions.maham.platform.DownloadsExportFileStore

/** Where every exported list (Excel or PDF) is saved and opened from. */
@Module
@InstallIn(SingletonComponent::class)
abstract class ExportModule {

    @Binds
    abstract fun exportFileStore(store: DownloadsExportFileStore): ExportFileStore
}
