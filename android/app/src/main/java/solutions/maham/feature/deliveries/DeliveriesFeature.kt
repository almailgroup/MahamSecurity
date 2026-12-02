package solutions.maham.feature.deliveries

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
import solutions.maham.navigation.DeliveryDetailsRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.DeliveryTypesRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * Deliveries: the list with "Report delivery" for a guard, the details with the steps of each
 * account, and the company's delivery types. The menus, the home buttons and the delivery
 * notifications (through `NotificationRoutes`) open these routes.
 */
class DeliveriesFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltDeliveryViewModels)

    internal fun register(app: FeatureRegistry, viewModels: DeliveryViewModels) {
        app.signedInScreens {
            screen<DeliveryRoute> {
                DeliveryListScreen(
                    viewModel = viewModels.list(),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(DeliveryDetailsRoute(it)) },
                )
            }
            screen<DeliveryDetailsRoute> { route ->
                DeliveryDetailsScreen(
                    viewModel = viewModels.details(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                )
            }
            screen<DeliveryTypesRoute> {
                DeliveryTypesScreen(viewModel = viewModels.types(), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface DeliveryViewModels {
    @Composable fun list(): DeliveryListViewModel

    @Composable fun details(route: DeliveryDetailsRoute): DeliveryDetailsViewModel

    @Composable fun types(): DeliveryTypesViewModel
}

private object HiltDeliveryViewModels : DeliveryViewModels {
    @Composable override fun list(): DeliveryListViewModel = hiltViewModel()

    @Composable
    override fun details(route: DeliveryDetailsRoute): DeliveryDetailsViewModel =
        hiltViewModel<DeliveryDetailsViewModel, DeliveryDetailsViewModel.Factory> { it.create(route.deliveryId) }

    @Composable override fun types(): DeliveryTypesViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class DeliveriesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: DeliveriesFeature): AppFeature
}
