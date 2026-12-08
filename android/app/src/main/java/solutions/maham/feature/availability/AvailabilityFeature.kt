package solutions.maham.feature.availability

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EmployeeAvailabilityRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * "Employee Availability", from the profile menu and from Home's availability overview, which
 * opens it on the employees or the site supervisors.
 */
class AvailabilityFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAvailabilityViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AvailabilityViewModels) {
        app.signedInScreens {
            screen<EmployeeAvailabilityRoute> { route ->
                AvailabilityScreen(viewModel = viewModels.availability(route.siteSupervisors), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screen gets its ViewModel: Hilt in the app, built by hand in JVM tests. */
internal interface AvailabilityViewModels {
    @Composable fun availability(siteSupervisors: Boolean): AvailabilityViewModel
}

private object HiltAvailabilityViewModels : AvailabilityViewModels {
    @Composable
    override fun availability(siteSupervisors: Boolean): AvailabilityViewModel =
        hiltViewModel<AvailabilityViewModel, AvailabilityViewModel.Factory> { it.create(siteSupervisors) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AvailabilityModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AvailabilityFeature): AppFeature
}
