package solutions.maham.di

import dagger.Lazy
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.push.IncomingPush
import solutions.maham.core.push.NotificationTaps
import solutions.maham.core.push.PushTokenRegistration
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.session.DeviceIdentity
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.TokenStore
import solutions.maham.core.storage.PreferenceStore
import solutions.maham.core.support.SupportTicketUpdates

/** Push notifications: what arrives while the app is open, taps, and the device's token. */
@Module
@InstallIn(SingletonComponent::class)
object PushModule {

    @Provides
    @Singleton
    fun incomingPush(sessionManager: SessionManager, pendingCounts: PendingCounts, supportTickets: SupportTicketUpdates): IncomingPush =
        IncomingPush(sessionManager, pendingCounts, supportTickets)

    // Lazy, because the session manager is built with the listeners below, this one included.
    @Provides
    @Singleton
    fun notificationTaps(sessionManager: Lazy<SessionManager>, notifications: NotificationRepository): NotificationTaps =
        NotificationTaps({ sessionManager.get().state.value }, notifications)

    @Provides
    @IntoSet
    fun tapsEndWithTheSession(taps: NotificationTaps): SessionEndListener = taps

    @Provides
    @Singleton
    fun pushTokenRegistration(
        sessionManager: SessionManager,
        tokenStore: TokenStore,
        device: DeviceIdentity,
        notifications: NotificationRepository,
        preferences: PreferenceStore,
        socket: SocketClient,
    ): PushTokenRegistration =
        PushTokenRegistration(sessionManager, tokenStore, device, notifications, preferences, socket.connections)
}
