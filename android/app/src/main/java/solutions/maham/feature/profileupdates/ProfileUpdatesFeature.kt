package solutions.maham.feature.profileupdates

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
import solutions.maham.navigation.NavResultEffect
import solutions.maham.navigation.ProfileUpdateRequestDetailsRoute
import solutions.maham.navigation.ProfileUpdateRequestsRoute

/** The result the details hand back to the list when the request was decided. */
internal const val PROFILE_UPDATE_DECIDED = "solutions.maham.profileupdate.decided"

/**
 * Employees' profile update requests, for the company, its roles and a site supervisor: the list
 * from the profile menu, and one request from the list or from a profile update notification.
 */
class ProfileUpdatesFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltProfileUpdateViewModels)

    internal fun register(app: FeatureRegistry, viewModels: ProfileUpdateViewModels) {
        app.signedInScreens {
            screen<ProfileUpdateRequestsRoute> { route ->
                val viewModel = viewModels.list(route)
                NavResultEffect<Boolean>(PROFILE_UPDATE_DECIDED) { decided -> if (decided) viewModel.refresh() }
                ProfileUpdateRequestsScreen(
                    viewModel = viewModel,
                    onBack = { navigator.back() },
                    onOpen = { id -> navigator.open(ProfileUpdateRequestDetailsRoute(id)) },
                )
            }
            screen<ProfileUpdateRequestDetailsRoute> { route ->
                ProfileUpdateRequestDetailsScreen(
                    viewModel = viewModels.details(route.requestId),
                    onBack = { navigator.back() },
                    onDecided = {
                        // Opened from a notification there is no list to hand the result to.
                        if (!navigator.backWithResult(PROFILE_UPDATE_DECIDED, true)) navigator.back()
                    },
                )
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface ProfileUpdateViewModels {
    @Composable fun list(route: ProfileUpdateRequestsRoute): ProfileUpdateRequestsViewModel

    @Composable fun details(requestId: String): ProfileUpdateRequestDetailsViewModel
}

private object HiltProfileUpdateViewModels : ProfileUpdateViewModels {
    @Composable
    override fun list(route: ProfileUpdateRequestsRoute): ProfileUpdateRequestsViewModel =
        hiltViewModel<ProfileUpdateRequestsViewModel, ProfileUpdateRequestsViewModel.Factory> { it.create(route) }

    @Composable
    override fun details(requestId: String): ProfileUpdateRequestDetailsViewModel =
        hiltViewModel<ProfileUpdateRequestDetailsViewModel, ProfileUpdateRequestDetailsViewModel.Factory> { it.create(requestId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ProfileUpdatesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: ProfileUpdatesFeature): AppFeature
}
