package solutions.maham.di

import dagger.BindsOptionalOf
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.Multibinds
import java.util.Optional
import javax.inject.Singleton
import solutions.maham.core.navigation.MainNavigator
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.DefaultAccountRepository
import solutions.maham.core.repository.DefaultAuthRepository
import solutions.maham.core.session.DeviceIdentity
import solutions.maham.core.session.InstallationDeviceIdentity
import solutions.maham.core.session.PermissionChecker
import solutions.maham.core.session.PushTokenSource
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.session.TokenStore
import solutions.maham.core.storage.PreferenceStore

@Module
@InstallIn(SingletonComponent::class)
object SessionModule {

    @Provides
    @Singleton
    fun deviceIdentity(store: PreferenceStore, pushTokens: Optional<PushTokenSource>): DeviceIdentity =
        InstallationDeviceIdentity(store, pushTokens.orElse(null))

    @Provides
    @Singleton
    fun accountRepository(client: ApiClient): AccountRepository = DefaultAccountRepository(client)

    @Provides
    @Singleton
    fun authRepository(
        client: ApiClient,
        tokenStore: TokenStore,
        device: DeviceIdentity,
        accounts: AccountRepository,
    ): AuthRepository = DefaultAuthRepository(client, tokenStore, device, accounts)

    @Provides
    @Singleton
    fun sessionStorage(store: PreferenceStore): SessionStorage = SessionStorage(store)

    @Provides
    @Singleton
    fun sessionManager(
        auth: AuthRepository,
        accounts: AccountRepository,
        tokenStore: TokenStore,
        storage: SessionStorage,
        events: SessionEvents,
        endListeners: Set<@JvmSuppressWildcards SessionEndListener>,
    ): SessionManager = SessionManager(auth, accounts, tokenStore, storage, events, endListeners)

    @Provides
    @Singleton
    fun permissionChecker(sessionManager: SessionManager): PermissionChecker = PermissionChecker(sessionManager.state)

    @Provides
    @Singleton
    fun mainNavigator(): MainNavigator = MainNavigator()
}

/** Bindings that later features fill in. Until they do, the app runs without them. */
@Module
@InstallIn(SingletonComponent::class)
abstract class SessionExtensionsModule {

    /** Bound by the push integration; without it the app signs in without a push token. */
    @BindsOptionalOf
    abstract fun pushTokenSource(): PushTokenSource

    /** Features that hold data of the signed-in user add themselves with `@IntoSet`. */
    @Multibinds
    abstract fun sessionEndListeners(): Set<SessionEndListener>
}
