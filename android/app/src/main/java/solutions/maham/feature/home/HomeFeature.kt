package solutions.maham.feature.home

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.core.navigation.MainDestination
import solutions.maham.feature.notifications.NotificationsRoute
import solutions.maham.feature.profile.ProfileRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceScanRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * The Home tab of every account type: the dashboard of a company, a company role and a site
 * supervisor, and the attendance and schedule of a guard and a site supervisor.
 *
 * Its cards and buttons lead to the routes of `navigation/FeatureRoutes.kt`; each one works
 * the moment its feature registers the screen.
 */
class HomeFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { hiltViewModel() }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable () -> HomeViewModel) {
        app.tab(MainDestination.HOME) { navigator ->
            HomeScreen(
                viewModel = viewModel(),
                onOpenProfile = { navigator.open(ProfileRoute) },
                onOpenNotifications = { navigator.open(NotificationsRoute) },
                onOpen = { route -> navigator.open(route) },
                onOpenTasks = { navigator.selectTab(MainDestination.TASKS) },
                // The attendance card only shows where the user stands. The flow behind its
                // button is the attendance feature's (feature/attendance); when that screen
                // closes, Home comes back to the front and reloads the attendance.
                onCheckInOrOut = { checkOut -> navigator.open(AttendanceScanRoute(checkOut = checkOut)) },
            )
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class HomeModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: HomeFeature): AppFeature
}
