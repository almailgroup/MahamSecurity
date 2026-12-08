package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.broadcast.EmailChanges
import solutions.maham.core.broadcast.NotificationChanges
import solutions.maham.core.holiday.HolidayChanges
import solutions.maham.core.leavepolicy.LeavePolicyChanges
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.AttendanceGraceRepository
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.core.repository.CompanyLeavePolicyRepository
import solutions.maham.core.repository.CompanySettingsRepository
import solutions.maham.core.repository.DefaultAttendanceGraceRepository
import solutions.maham.core.repository.DefaultBroadcastRepository
import solutions.maham.core.repository.DefaultCompanyLeavePolicyRepository
import solutions.maham.core.repository.DefaultCompanySettingsRepository
import solutions.maham.core.repository.DefaultHolidayRepository
import solutions.maham.core.repository.DefaultRoleRepository
import solutions.maham.core.repository.HolidayRepository
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.RoleChanges

/** What the role, company setting, grace setting and sending screens draw from. */
@Module
@InstallIn(SingletonComponent::class)
object CompanyAdminDataModule {

    @Provides
    @Singleton
    fun roleRepository(client: ApiClient): RoleRepository = DefaultRoleRepository(client)

    @Provides
    @Singleton
    fun roleChanges(): RoleChanges = RoleChanges()

    @Provides
    @Singleton
    fun holidayRepository(client: ApiClient): HolidayRepository = DefaultHolidayRepository(client)

    @Provides
    @Singleton
    fun holidayChanges(): HolidayChanges = HolidayChanges()

    @Provides
    @Singleton
    fun broadcastRepository(client: ApiClient): BroadcastRepository = DefaultBroadcastRepository(client)

    @Provides
    @Singleton
    fun notificationChanges(): NotificationChanges = NotificationChanges()

    @Provides
    @Singleton
    fun emailChanges(): EmailChanges = EmailChanges()

    @Provides
    @Singleton
    fun companySettingsRepository(client: ApiClient): CompanySettingsRepository = DefaultCompanySettingsRepository(client)

    @Provides
    @Singleton
    fun companyLeavePolicyRepository(client: ApiClient): CompanyLeavePolicyRepository = DefaultCompanyLeavePolicyRepository(client)

    @Provides
    @Singleton
    fun leavePolicyChanges(): LeavePolicyChanges = LeavePolicyChanges()

    @Provides
    @Singleton
    fun attendanceGraceRepository(client: ApiClient): AttendanceGraceRepository = DefaultAttendanceGraceRepository(client)
}
