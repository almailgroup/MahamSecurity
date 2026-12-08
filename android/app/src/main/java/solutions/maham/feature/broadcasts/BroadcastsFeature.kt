package solutions.maham.feature.broadcasts

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.SendEmailsRoute
import solutions.maham.navigation.SendNotificationsRoute

/** `/home/settings/send-notification/add`: sending a notification. */
@Serializable data object NotificationFormRoute

/** `/home/settings/send-email/add-send-email`: sending an email. */
@Serializable data object EmailFormRoute

/** Sending notifications and emails from Settings; the settings menu opens the two lists. */
class BroadcastsFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltBroadcastViewModels)

    internal fun register(app: FeatureRegistry, viewModels: BroadcastViewModels) {
        app.signedInScreens {
            screen<SendNotificationsRoute> {
                NotificationListScreen(
                    viewModel = viewModels.notifications(),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(NotificationFormRoute) },
                )
            }
            screen<NotificationFormRoute> {
                NotificationFormScreen(viewModel = viewModels.notificationForm(), onBack = { navigator.back() }, onSent = { navigator.back() })
            }
            screen<SendEmailsRoute> {
                EmailListScreen(viewModel = viewModels.emails(), onBack = { navigator.back() }, onOpenForm = { navigator.open(EmailFormRoute) })
            }
            screen<EmailFormRoute> {
                EmailFormScreen(viewModel = viewModels.emailForm(), messenger = messenger, onBack = { navigator.back() }, onSent = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface BroadcastViewModels {
    @Composable fun notifications(): NotificationListViewModel

    @Composable fun notificationForm(): NotificationFormViewModel

    @Composable fun emails(): EmailListViewModel

    @Composable fun emailForm(): EmailFormViewModel
}

private object HiltBroadcastViewModels : BroadcastViewModels {
    @Composable override fun notifications(): NotificationListViewModel = hiltViewModel()

    @Composable override fun notificationForm(): NotificationFormViewModel = hiltViewModel()

    @Composable override fun emails(): EmailListViewModel = hiltViewModel()

    @Composable override fun emailForm(): EmailFormViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class BroadcastsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: BroadcastsFeature): AppFeature
}
