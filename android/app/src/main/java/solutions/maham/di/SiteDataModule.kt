package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DefaultSiteRepository
import solutions.maham.core.repository.DefaultSiteSupervisorRepository
import solutions.maham.core.repository.SiteRepository
import solutions.maham.core.repository.SiteSupervisorRepository

/** What the site and site supervisor screens draw from. */
@Module
@InstallIn(SingletonComponent::class)
object SiteDataModule {

    @Provides
    @Singleton
    fun siteRepository(client: ApiClient): SiteRepository = DefaultSiteRepository(client)

    @Provides
    @Singleton
    fun siteSupervisorRepository(client: ApiClient): SiteSupervisorRepository = DefaultSiteSupervisorRepository(client)
}
