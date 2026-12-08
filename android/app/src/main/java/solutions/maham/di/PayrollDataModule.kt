package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.network.ApiClient
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.repository.DefaultPayrollRepository
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.SessionEndListener

/** What the company's payroll screens draw from: their requests and the records a list hands on. */
@Module
@InstallIn(SingletonComponent::class)
object PayrollDataModule {

    @Provides
    @Singleton
    fun payrollRepository(client: ApiClient): PayrollRepository = DefaultPayrollRepository(client)

    @Provides
    @Singleton
    fun payrollRecords(): PayrollRecords = PayrollRecords()

    // The records belong to one company and must not show up for the next user on the same phone.
    @Provides
    @IntoSet
    fun payrollRecordsEndWithTheSession(records: PayrollRecords): SessionEndListener = records
}
