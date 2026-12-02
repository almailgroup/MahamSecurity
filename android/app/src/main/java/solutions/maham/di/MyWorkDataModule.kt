package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DefaultPayslipRepository
import solutions.maham.core.repository.DefaultPolicyRepository
import solutions.maham.core.repository.DefaultScheduleRepository
import solutions.maham.core.repository.PayslipRepository
import solutions.maham.core.repository.PolicyRepository
import solutions.maham.core.repository.ScheduleRepository
import solutions.maham.core.schedule.OpenedSchedules
import solutions.maham.core.session.SessionEndListener

/**
 * What the screens of the user's own work draw from: the schedules behind "Shift", the
 * payslips, and the company's policies.
 */
@Module
@InstallIn(SingletonComponent::class)
object MyWorkDataModule {

    @Provides
    @Singleton
    fun scheduleRepository(client: ApiClient): ScheduleRepository = DefaultScheduleRepository(client)

    @Provides
    @Singleton
    fun openedSchedules(): OpenedSchedules = OpenedSchedules()

    // The schedules belong to one user and must not show up for the next one on the same phone.
    @Provides
    @IntoSet
    fun openedSchedulesEndWithTheSession(opened: OpenedSchedules): SessionEndListener = opened

    @Provides
    @Singleton
    fun payslipRepository(client: ApiClient): PayslipRepository = DefaultPayslipRepository(client)

    @Provides
    @Singleton
    fun policyRepository(client: ApiClient): PolicyRepository = DefaultPolicyRepository(client)
}
