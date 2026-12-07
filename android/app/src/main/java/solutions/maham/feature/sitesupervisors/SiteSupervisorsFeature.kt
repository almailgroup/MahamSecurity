package solutions.maham.feature.sitesupervisors

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.employees.EmployeePasswordRoute
import solutions.maham.feature.settings.TwoFactorSetupRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SiteSupervisorListRoute

/** `/home/profile/site-supervisor-details`: the supervisor [supervisorId]. */
@Serializable
data class SiteSupervisorDetailsRoute(val supervisorId: String)

/** `/home/profile/site-supervisor-list/add-site-supervisor`: "Add Site Supervisor", or "Edit Site Supervisor" of [supervisorId]. */
@Serializable
data class SiteSupervisorFormRoute(val supervisorId: String? = null)

/**
 * Site supervisors: the company's list, a supervisor's details and the add and edit form. The
 * profile menu and the dashboard open `SiteSupervisorListRoute`. A supervisor's new password
 * goes through the employees' password screens, which serve every account the company makes.
 */
class SiteSupervisorsFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltSiteSupervisorViewModels)

    internal fun register(app: FeatureRegistry, viewModels: SiteSupervisorViewModels) {
        app.signedInScreens {
            screen<SiteSupervisorListRoute> {
                SiteSupervisorListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(SiteSupervisorDetailsRoute(it)) },
                    onOpenForm = { navigator.open(SiteSupervisorFormRoute(it)) },
                    onOpenTwoFactorSetup = { navigator.open(TwoFactorSetupRoute) },
                    onOpenPasswordReset = { navigator.open(EmployeePasswordRoute(it.userId, it.name)) },
                )
            }
            screen<SiteSupervisorDetailsRoute> { route ->
                SiteSupervisorDetailsScreen(viewModel = viewModels.details(route), messenger = messenger, onBack = { navigator.back() })
            }
            screen<SiteSupervisorFormRoute> { route ->
                SiteSupervisorFormScreen(
                    viewModel = viewModels.form(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface SiteSupervisorViewModels {
    @Composable fun list(): SiteSupervisorListViewModel

    @Composable fun details(route: SiteSupervisorDetailsRoute): SiteSupervisorDetailsViewModel

    @Composable fun form(route: SiteSupervisorFormRoute): SiteSupervisorFormViewModel
}

private object HiltSiteSupervisorViewModels : SiteSupervisorViewModels {
    @Composable override fun list(): SiteSupervisorListViewModel = hiltViewModel()

    @Composable
    override fun details(route: SiteSupervisorDetailsRoute): SiteSupervisorDetailsViewModel =
        hiltViewModel<SiteSupervisorDetailsViewModel, SiteSupervisorDetailsViewModel.Factory> { it.create(route.supervisorId) }

    @Composable
    override fun form(route: SiteSupervisorFormRoute): SiteSupervisorFormViewModel =
        hiltViewModel<SiteSupervisorFormViewModel, SiteSupervisorFormViewModel.Factory> { it.create(route.supervisorId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SiteSupervisorsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: SiteSupervisorsFeature): AppFeature
}
