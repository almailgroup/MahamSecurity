package solutions.maham.feature.selfie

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
import solutions.maham.navigation.MissedSelfieActionsRoute

/** `missed-selfie-actions/details`: one request as the list showed it. */
@Serializable
data class SelfieRequestDetailsRoute(val requestId: String)

/**
 * Selfie requests, the reviewer's side of selfie reminders: the list with its tabs, reviews,
 * revokes and reminders sent now, and the details of a request. The profile menu and the
 * review notifications lead here through `MissedSelfieActionsRoute`.
 */
class SelfieRequestsFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltSelfieRequestViewModels)

    internal fun register(app: FeatureRegistry, viewModels: SelfieRequestViewModels) {
        app.signedInScreens {
            screen<MissedSelfieActionsRoute> { route ->
                SelfieRequestsScreen(
                    viewModel = viewModels.list(route),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(SelfieRequestDetailsRoute(it)) },
                )
            }
            screen<SelfieRequestDetailsRoute> { route ->
                SelfieRequestDetailsScreen(viewModel = viewModels.details(route.requestId), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface SelfieRequestViewModels {
    @Composable fun list(route: MissedSelfieActionsRoute): SelfieRequestsViewModel

    @Composable fun details(requestId: String): SelfieRequestDetailsViewModel
}

private object HiltSelfieRequestViewModels : SelfieRequestViewModels {
    @Composable
    override fun list(route: MissedSelfieActionsRoute): SelfieRequestsViewModel =
        hiltViewModel<SelfieRequestsViewModel, SelfieRequestsViewModel.Factory> { it.create(route) }

    @Composable
    override fun details(requestId: String): SelfieRequestDetailsViewModel =
        hiltViewModel<SelfieRequestDetailsViewModel, SelfieRequestDetailsViewModel.Factory> { it.create(requestId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SelfieRequestsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: SelfieRequestsFeature): AppFeature
}
