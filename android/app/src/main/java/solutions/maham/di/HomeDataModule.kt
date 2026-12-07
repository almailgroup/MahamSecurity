package solutions.maham.di

import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.BuildConfig
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.home.AvailabilityOverview
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.PlaceFinder
import solutions.maham.core.location.PlaceNamer
import solutions.maham.core.network.ApiClient
import solutions.maham.core.realtime.ActiveSosAlerts
import solutions.maham.core.realtime.RealtimeSession
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.realtime.UnreadNotifications
import solutions.maham.core.repository.DefaultHomeRepository
import solutions.maham.core.repository.DefaultNotificationRepository
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.TokenStore
import solutions.maham.core.time.TimeSource
import solutions.maham.data.socket.SocketIoClient
import solutions.maham.platform.FusedDeviceLocator

/** What the home screen and the notification list draw from: their requests, the socket, the location. */
@Module
@InstallIn(SingletonComponent::class)
object HomeDataModule {

    @Provides
    @Singleton
    fun homeRepository(client: ApiClient): HomeRepository = DefaultHomeRepository(client)

    @Provides
    @Singleton
    fun notificationRepository(client: ApiClient): NotificationRepository = DefaultNotificationRepository(client)

    @Provides
    fun timeSource(): TimeSource = TimeSource.SYSTEM

    @Provides
    @Singleton
    fun socketClient(tokenStore: TokenStore): SocketClient =
        SocketIoClient(url = BuildConfig.SOCKET_URL, accessToken = { tokenStore.read()?.accessToken })

    @Provides
    @Singleton
    fun unreadNotifications(): UnreadNotifications = UnreadNotifications()

    @Provides
    @Singleton
    fun activeSosAlerts(socket: SocketClient, time: TimeSource): ActiveSosAlerts = ActiveSosAlerts(socket, time::now)

    @Provides
    @Singleton
    fun availabilityOverview(home: HomeRepository): AvailabilityOverview = AvailabilityOverview(home)

    @Provides
    @Singleton
    fun realtimeSession(
        socket: SocketClient,
        sessionManager: SessionManager,
        pendingCounts: PendingCounts,
        unread: UnreadNotifications,
        sosAlerts: ActiveSosAlerts,
    ): RealtimeSession = RealtimeSession(socket, sessionManager, pendingCounts, unread, sosAlerts)

    // What these hold belongs to one user and must not show up for the next one on the same phone.

    @Provides
    @IntoSet
    fun unreadEndsWithTheSession(unread: UnreadNotifications): SessionEndListener = unread

    @Provides
    @IntoSet
    fun sosAlertsEndWithTheSession(alerts: ActiveSosAlerts): SessionEndListener = alerts

    @Provides
    @IntoSet
    fun availabilityEndsWithTheSession(overview: AvailabilityOverview): SessionEndListener = overview
}

@Module
@InstallIn(SingletonComponent::class)
abstract class LocationModule {

    @Binds
    abstract fun deviceLocator(locator: FusedDeviceLocator): DeviceLocator

    @Binds
    abstract fun placeNamer(locator: FusedDeviceLocator): PlaceNamer

    @Binds
    abstract fun placeFinder(locator: FusedDeviceLocator): PlaceFinder
}
