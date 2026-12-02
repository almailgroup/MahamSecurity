package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.AccountDeleteRequestRepository
import solutions.maham.core.repository.BulletinRepository
import solutions.maham.core.repository.DefaultAccountDeleteRequestRepository
import solutions.maham.core.repository.DefaultBulletinRepository
import solutions.maham.core.repository.DefaultFeedbackRepository
import solutions.maham.core.repository.DefaultNoteRepository
import solutions.maham.core.repository.DefaultProfileRepository
import solutions.maham.core.repository.DefaultProfileUpdateRequestRepository
import solutions.maham.core.repository.FeedbackRepository
import solutions.maham.core.repository.NoteRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.ProfileUpdateRequestRepository

/**
 * What the profile and its neighbours draw from: the own profile and its change requests, notes,
 * news and announcements, feedback and account delete requests.
 */
@Module
@InstallIn(SingletonComponent::class)
object ProfileContentDataModule {

    @Provides
    @Singleton
    fun profileRepository(client: ApiClient): ProfileRepository = DefaultProfileRepository(client)

    @Provides
    @Singleton
    fun profileUpdateRequestRepository(client: ApiClient): ProfileUpdateRequestRepository = DefaultProfileUpdateRequestRepository(client)

    @Provides
    @Singleton
    fun accountDeleteRequestRepository(client: ApiClient): AccountDeleteRequestRepository = DefaultAccountDeleteRequestRepository(client)

    @Provides
    @Singleton
    fun noteRepository(client: ApiClient): NoteRepository = DefaultNoteRepository(client)

    @Provides
    @Singleton
    fun bulletinRepository(client: ApiClient): BulletinRepository = DefaultBulletinRepository(client)

    @Provides
    @Singleton
    fun feedbackRepository(client: ApiClient): FeedbackRepository = DefaultFeedbackRepository(client)
}
