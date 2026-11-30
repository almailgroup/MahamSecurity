package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.BuildConfig
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiConfig
import solutions.maham.core.network.LanguageProvider
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.TokenStore

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

    @Provides
    @Singleton
    fun apiConfig(): ApiConfig = ApiConfig(
        baseUrl = BuildConfig.API_BASE_URL,
        encryptionKey = BuildConfig.API_ENCRYPTION_KEY,
        encryptionIv = BuildConfig.API_ENCRYPTION_IV,
        decryptionKey = BuildConfig.API_DECRYPTION_KEY,
        decryptionIv = BuildConfig.API_DECRYPTION_IV,
    )

    @Provides
    @Singleton
    fun sessionEvents(): SessionEvents = SessionEvents()

    @Provides
    @Singleton
    fun apiClient(
        config: ApiConfig,
        tokenStore: TokenStore,
        sessionEvents: SessionEvents,
        languageProvider: LanguageProvider,
    ): ApiClient = ApiClient(config, tokenStore, sessionEvents, languageProvider)
}
