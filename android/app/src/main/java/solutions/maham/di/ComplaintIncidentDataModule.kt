package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.core.repository.DefaultComplaintRepository
import solutions.maham.core.repository.DefaultIncidentReportRepository
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.core.session.SessionEndListener

/** What the complaint and incident report screens draw from: their requests and the rows the lists hand on. */
@Module
@InstallIn(SingletonComponent::class)
object ComplaintIncidentDataModule {

    @Provides
    @Singleton
    fun complaintRepository(client: ApiClient): ComplaintRepository = DefaultComplaintRepository(client)

    @Provides
    @Singleton
    fun incidentReportRepository(client: ApiClient): IncidentReportRepository = DefaultIncidentReportRepository(client)

    @Provides
    @Singleton
    fun complaintRecords(): ComplaintRecords = ComplaintRecords()

    @Provides
    @Singleton
    fun incidentReportRecords(): IncidentReportRecords = IncidentReportRecords()

    // The rows belong to one company and must not show up for the next user on the same phone.
    @Provides
    @IntoSet
    fun complaintRecordsEndWithTheSession(records: ComplaintRecords): SessionEndListener = records

    @Provides
    @IntoSet
    fun incidentReportRecordsEndWithTheSession(records: IncidentReportRecords): SessionEndListener = records
}
