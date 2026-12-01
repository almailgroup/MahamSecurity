package solutions.maham.feature.profile

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.core.navigation.MainDestination
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry

/**
 * The profile menu: the way into every module of the account, and the place to sign out and
 * to ask for the account to be deleted. Open it with [ProfileRoute].
 *
 * The lines of the menu lead to the routes of `navigation/FeatureRoutes.kt`; a module appears
 * in the menu the moment its feature registers the screen of its route.
 */
class ProfileFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { hiltViewModel() }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable () -> ProfileViewModel) {
        app.signedInScreens {
            screen<ProfileRoute> {
                ProfileScreen(
                    viewModel = viewModel(),
                    onBack = { navigator.back() },
                    onOpenDashboard = { navigator.selectTab(MainDestination.HOME) },
                    onOpen = { route -> navigator.open(route) },
                )
            }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ProfileModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: ProfileFeature): AppFeature
}
