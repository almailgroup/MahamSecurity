package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.DefaultTaskRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.task.TaskRecords

/** What the task screens draw from: the task requests, and the records a list hands to the screen it opens. */
@Module
@InstallIn(SingletonComponent::class)
object TaskDataModule {

    @Provides
    @Singleton
    fun taskRepository(client: ApiClient): TaskRepository = DefaultTaskRepository(client)

    @Provides
    @Singleton
    fun taskRecords(): TaskRecords = TaskRecords()

    // The records belong to one user and must not show up for the next one on the same phone.
    @Provides
    @IntoSet
    fun taskRecordsEndWithTheSession(records: TaskRecords): SessionEndListener = records
}
