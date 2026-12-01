package solutions.maham.feature.notifications

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry

/**
 * The notification list. Open it with [NotificationsRoute].
 *
 * Where a notification leads is decided in `NotificationDestination.of` (core) and named as a
 * route in `NotificationRoutes.kt`. A destination works the moment the feature that owns its
 * screen registers the route.
 */
class NotificationsFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { hiltViewModel() }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable () -> NotificationsViewModel) {
        app.signedInScreens {
            screen<NotificationsRoute> {
                NotificationsScreen(
                    viewModel = viewModel(),
                    onBack = { navigator.back() },
                    onOpen = { route -> navigator.open(route) },
                )
            }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class NotificationsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: NotificationsFeature): AppFeature

    @Binds
    @IntoSet
    abstract fun tapFeature(feature: NotificationTapFeature): AppFeature
}
