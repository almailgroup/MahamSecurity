package solutions.maham.di

import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.network.ApiClient
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.repository.DefaultPeerVerificationRepository
import solutions.maham.core.repository.DefaultSelfieReminderRepository
import solutions.maham.core.repository.DefaultSosRepository
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.repository.SosRepository
import solutions.maham.core.selfie.SelfieReminderRecords
import solutions.maham.core.session.SessionEndListener
import solutions.maham.feature.sos.ShakeSensor
import solutions.maham.platform.AccelerometerShakeSensor

/**
 * What the SOS, peer verification and selfie request screens draw from: their requests, the
 * rows the lists hand to the screens above them, and the alert that is under way.
 */
@Module
@InstallIn(SingletonComponent::class)
object FieldOpsDataModule {

    @Provides
    @Singleton
    fun sosRepository(client: ApiClient): SosRepository = DefaultSosRepository(client)

    @Provides
    @Singleton
    fun peerVerificationRepository(client: ApiClient): PeerVerificationRepository = DefaultPeerVerificationRepository(client)

    @Provides
    @Singleton
    fun selfieReminderRepository(client: ApiClient): SelfieReminderRepository = DefaultSelfieReminderRepository(client)

    @Provides
    @Singleton
    fun peerVerificationRecords(): PeerVerificationRecords = PeerVerificationRecords()

    @Provides
    @Singleton
    fun selfieReminderRecords(): SelfieReminderRecords = SelfieReminderRecords()

    // The rows belong to one company and must not show up for the next user on the same phone.
    @Provides
    @IntoSet
    fun peerRecordsEndWithTheSession(records: PeerVerificationRecords): SessionEndListener = records

    @Provides
    @IntoSet
    fun selfieRecordsEndWithTheSession(records: SelfieReminderRecords): SessionEndListener = records
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ShakeSensorModule {

    @Binds
    abstract fun shakeSensor(sensor: AccelerometerShakeSensor): ShakeSensor
}
