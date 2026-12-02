package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.network.ApiClient
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.repository.DefaultAssetRepository
import solutions.maham.core.repository.DefaultPenaltyRepository
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.session.SessionEndListener

/** What the penalty and asset screens draw from: their requests and the records a list hands on. */
@Module
@InstallIn(SingletonComponent::class)
object PenaltyAssetDataModule {

    @Provides
    @Singleton
    fun penaltyRepository(client: ApiClient): PenaltyRepository = DefaultPenaltyRepository(client)

    @Provides
    @Singleton
    fun assetRepository(client: ApiClient): AssetRepository = DefaultAssetRepository(client)

    @Provides
    @Singleton
    fun penaltyRecords(): PenaltyRecords = PenaltyRecords()

    @Provides
    @Singleton
    fun assetRecords(): AssetRecords = AssetRecords()

    // The records belong to one company and must not show up for the next user on the same phone.
    @Provides
    @IntoSet
    fun penaltyRecordsEndWithTheSession(records: PenaltyRecords): SessionEndListener = records

    @Provides
    @IntoSet
    fun assetRecordsEndWithTheSession(records: AssetRecords): SessionEndListener = records
}
