package solutions.maham.di

import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.delivery.DeliveryRecords
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DefaultDeliveryRepository
import solutions.maham.core.repository.DefaultVisitorRepository
import solutions.maham.core.repository.DeliveryRepository
import solutions.maham.core.repository.VisitorRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.feature.visitors.PlateTextReader
import solutions.maham.platform.MlKitPlateTextReader

/** What the visitor and delivery screens draw from: their requests and the rows the lists hand on. */
@Module
@InstallIn(SingletonComponent::class)
object VisitorDeliveryDataModule {

    @Provides
    @Singleton
    fun visitorRepository(client: ApiClient): VisitorRepository = DefaultVisitorRepository(client)

    @Provides
    @Singleton
    fun deliveryRepository(client: ApiClient): DeliveryRepository = DefaultDeliveryRepository(client)

    @Provides
    @Singleton
    fun visitorRecords(): VisitorRecords = VisitorRecords()

    @Provides
    @Singleton
    fun deliveryRecords(): DeliveryRecords = DeliveryRecords()

    // The rows belong to one company and must not show up for the next user on the same phone.
    @Provides
    @IntoSet
    fun visitorRecordsEndWithTheSession(records: VisitorRecords): SessionEndListener = records

    @Provides
    @IntoSet
    fun deliveryRecordsEndWithTheSession(records: DeliveryRecords): SessionEndListener = records
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PlateReaderModule {

    @Binds
    abstract fun plateReader(reader: MlKitPlateTextReader): PlateTextReader
}
