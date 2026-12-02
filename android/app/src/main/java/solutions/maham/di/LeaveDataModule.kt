package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DefaultLeaveRepository
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.SessionEndListener

/** What the leave screens draw from: the leave requests, and the records the screens hand each other. */
@Module
@InstallIn(SingletonComponent::class)
object LeaveDataModule {

    @Provides
    @Singleton
    fun leaveRepository(client: ApiClient): LeaveRepository = DefaultLeaveRepository(client)

    @Provides
    @Singleton
    fun leaveRecords(): LeaveRecords = LeaveRecords()

    // The records belong to one user and must not show up for the next one on the same phone.
    @Provides
    @IntoSet
    fun leaveRecordsEndWithTheSession(records: LeaveRecords): SessionEndListener = records
}
