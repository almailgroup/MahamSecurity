package solutions.maham.di

import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.chat.ImageShrinker
import solutions.maham.core.network.ApiClient
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.repository.DefaultSupportTicketRepository
import solutions.maham.core.repository.SupportTicketRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.platform.JpegImageShrinker

/** What the chat and the support tickets draw from: the socket hub, the requests and the shared ticket state. */
@Module
@InstallIn(SingletonComponent::class)
object ChatSupportDataModule {

    @Provides
    @Singleton
    fun chatHub(socket: SocketClient): ChatHub = ChatHub(socket)

    @Provides
    @Singleton
    fun supportTicketRepository(client: ApiClient): SupportTicketRepository = DefaultSupportTicketRepository(client)

    @Provides
    @Singleton
    fun supportTicketUpdates(): SupportTicketUpdates = SupportTicketUpdates()

    // The unread count and the tickets belong to one user and must not show up for the next one.

    @Provides
    @IntoSet
    fun chatEndsWithTheSession(hub: ChatHub): SessionEndListener = hub

    @Provides
    @IntoSet
    fun supportTicketsEndWithTheSession(updates: SupportTicketUpdates): SessionEndListener = updates
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ImageShrinkerModule {

    @Binds
    abstract fun imageShrinker(shrinker: JpegImageShrinker): ImageShrinker
}
