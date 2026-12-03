package solutions.maham.feature.chat

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * The chat (`/home/chat`): one-to-one and group conversations over the socket. The profile menu,
 * the guard's Home shortcut and the chat notifications lead here; a push opens its conversation.
 */
class ChatFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltChatViewModels)

    internal fun register(app: FeatureRegistry, viewModels: ChatViewModels) {
        app.signedInScreens {
            screen<ChatRoute> { route ->
                ChatScreen(
                    viewModel = viewModels.chat(route),
                    messenger = messenger,
                    onClose = { navigator.back() },
                )
            }
        }
    }
}

/** Where the screen gets its ViewModel: Hilt in the app, built by hand in JVM tests. */
internal interface ChatViewModels {
    @Composable fun chat(route: ChatRoute): ChatViewModel
}

private object HiltChatViewModels : ChatViewModels {
    @Composable
    override fun chat(route: ChatRoute): ChatViewModel =
        hiltViewModel<ChatViewModel, ChatViewModel.Factory> { it.create(route.commonId, route.senderId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ChatModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: ChatFeature): AppFeature
}
