package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.holiday.HolidayChanges
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DefaultHolidayRepository
import solutions.maham.core.repository.DefaultRoleRepository
import solutions.maham.core.repository.HolidayRepository
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.RoleChanges

/** What the role, company setting and sending screens draw from. */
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
}
