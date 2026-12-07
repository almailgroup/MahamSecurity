package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.AccountPasswordRepository
import solutions.maham.core.repository.DefaultAccountPasswordRepository
import solutions.maham.core.repository.DefaultEmployeeRepository
import solutions.maham.core.repository.EmployeeRepository

/** What the employee and employee type screens draw from. */
@Module
@InstallIn(SingletonComponent::class)
object EmployeeDataModule {

    @Provides
    @Singleton
    fun employeeRepository(client: ApiClient): EmployeeRepository = DefaultEmployeeRepository(client)

    @Provides
    @Singleton
    fun accountPasswordRepository(client: ApiClient): AccountPasswordRepository = DefaultAccountPasswordRepository(client)

    @Provides
    @Singleton
    fun employeeChanges(): EmployeeChanges = EmployeeChanges()
}
