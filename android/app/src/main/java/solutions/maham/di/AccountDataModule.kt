package solutions.maham.di

import dagger.Lazy
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.BuildConfig
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.legal.LegalChanges
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.repository.DefaultDashboardRepository
import solutions.maham.core.repository.DefaultLegalRepository
import solutions.maham.core.repository.LegalRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user

/** What the menus of the signed-in user draw from besides the session itself. */
@Module
@InstallIn(SingletonComponent::class)
object AccountDataModule {

    @Provides
    @Singleton
    fun dashboardRepository(client: ApiClient): DashboardRepository = DefaultDashboardRepository(client)

    @Provides
    @Singleton
    fun legalRepository(client: ApiClient): LegalRepository = DefaultLegalRepository(client)

    @Provides
    @Singleton
    fun legalChanges(): LegalChanges = LegalChanges()

    // Lazy, because the session manager is built with the listeners below, this one included.
    @Provides
    @Singleton
    fun pendingCounts(dashboard: DashboardRepository, sessionManager: Lazy<SessionManager>): PendingCounts =
        PendingCounts(dashboard) { sessionManager.get().state.value.user }

    /** The counts of one user must not show up for the next one on the same phone. */
    @Provides
    @IntoSet
    fun pendingCountsEndWithTheSession(counts: PendingCounts): SessionEndListener = counts

    @Provides
    @Singleton
    fun mediaUrls(): MediaUrls = MediaUrls(bucket = BuildConfig.S3_BUCKET, region = BuildConfig.S3_REGION)
}
