package solutions.maham.feature.sos

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.navigation.SosAlertHistoryRoute
import solutions.maham.navigation.SosRoute

/**
 * SOS: raising an alert (Home's button, the profile menu, a shake of the phone), the history of
 * alerts, and one alert with its replies. Home's active alerts and SOS notifications lead to
 * the details through the routes of `navigation/FeatureRoutes.kt`.
 */
class SosFeature @Inject constructor(
    private val alerter: SosAlerter,
    private val messenger: AppMessenger,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltSosViewModels)

    internal fun register(app: FeatureRegistry, viewModels: SosViewModels) {
        app.signedInScreens {
            screen<SosRoute> {
                SosScreen(
                    viewModel = viewModels.sos(),
                    onBack = { navigator.back() },
                    onOpenHistory = { navigator.open(SosAlertHistoryRoute) },
                )
            }
            screen<SosAlertHistoryRoute> {
                SosHistoryScreen(
                    viewModel = viewModels.history(),
                    onBack = { navigator.back() },
                    onOpenAlert = { navigator.open(SosAlertDetailsRoute(it)) },
                )
            }
            screen<SosAlertDetailsRoute> { route ->
                SosAlertDetailsScreen(viewModel = viewModels.details(route), messenger = messenger, onBack = { navigator.back() })
            }
        }
        // A shake brings the SOS screen to the front, wherever the user is.
        app.whileSignedIn { navigator ->
            LaunchedEffect(navigator) { alerter.openRequests.collect { navigator.open(SosRoute) } }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface SosViewModels {
    @Composable fun sos(): SosViewModel

    @Composable fun history(): SosHistoryViewModel

    @Composable fun details(route: SosAlertDetailsRoute): SosAlertDetailsViewModel
}

private object HiltSosViewModels : SosViewModels {
    @Composable override fun sos(): SosViewModel = hiltViewModel()

    @Composable override fun history(): SosHistoryViewModel = hiltViewModel()

    @Composable
    override fun details(route: SosAlertDetailsRoute): SosAlertDetailsViewModel =
        hiltViewModel<SosAlertDetailsViewModel, SosAlertDetailsViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SosModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: SosFeature): AppFeature
}
