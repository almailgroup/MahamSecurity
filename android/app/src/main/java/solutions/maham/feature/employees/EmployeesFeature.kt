package solutions.maham.feature.employees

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
import solutions.maham.feature.settings.TwoFactorSetupRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AssignPeerVerificationRoute
import solutions.maham.navigation.EmployeeDetailsRoute
import solutions.maham.navigation.EmployeeListRoute
import solutions.maham.navigation.EmployeePayrollHistoryRoute
import solutions.maham.navigation.EmployeeTypeListRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SiteEmployeeListRoute

/**
 * `/home/profile/guard-list/guard-entry`: "Add Employee", or "Edit Employee" of [employeeId].
 */
@Serializable
data class EmployeeFormRoute(val employeeId: String? = null)

/**
 * `/home/profile/guard-list/change-password`: a new password for the employee [userId], after
 * the company proved who they are with two-factor.
 */
@Serializable
data class EmployeePasswordRoute(val userId: String, val name: String = "")

/**
 * Employees: the list of the company and of one site, the details with the leave balances, the
 * add and edit form with the change of leave policy, the new password, and the company's
 * employee types. The profile menu and the dashboard open `EmployeeListRoute` and
 * `EmployeeTypeListRoute`, a push notification `EmployeeDetailsRoute`. The payroll history
 * belongs to the payroll screens and shows "not available yet" until they exist.
 */
class EmployeesFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltEmployeeViewModels)

    internal fun register(app: FeatureRegistry, viewModels: EmployeeViewModels) {
        app.signedInScreens {
            screen<EmployeeListRoute> {
                EmployeeListScreen(
                    viewModel = viewModels.list(siteId = null, siteName = null),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(EmployeeDetailsRoute(it)) },
                    onOpenForm = { navigator.open(EmployeeFormRoute(it)) },
                    onOpenPeerVerification = { id, name -> navigator.open(AssignPeerVerificationRoute(guardId = id, guardName = name)) },
                    onOpenTwoFactorSetup = { navigator.open(TwoFactorSetupRoute) },
                    onOpenPasswordReset = { navigator.open(EmployeePasswordRoute(it.userId, it.name)) },
                )
            }
            screen<SiteEmployeeListRoute> { route ->
                EmployeeListScreen(
                    viewModel = viewModels.list(siteId = route.siteId, siteName = route.siteName),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(EmployeeDetailsRoute(it)) },
                    onOpenForm = { navigator.open(EmployeeFormRoute(it)) },
                    onOpenPeerVerification = { id, name -> navigator.open(AssignPeerVerificationRoute(guardId = id, guardName = name)) },
                    onOpenTwoFactorSetup = { navigator.open(TwoFactorSetupRoute) },
                    onOpenPasswordReset = { navigator.open(EmployeePasswordRoute(it.userId, it.name)) },
                )
            }
            screen<EmployeeDetailsRoute> { route ->
                EmployeeDetailsScreen(
                    viewModel = viewModels.details(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onOpenPayrollHistory = { navigator.open(EmployeePayrollHistoryRoute(route.employeeId)) },
                )
            }
            screen<EmployeeFormRoute> { route ->
                EmployeeFormScreen(viewModel = viewModels.form(route), messenger = messenger, onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<EmployeePasswordRoute> { route ->
                EmployeePasswordScreen(viewModel = viewModels.password(route), onBack = { navigator.back() }, onDone = { navigator.back() })
            }
            screen<EmployeeTypeListRoute> {
                EmployeeTypesScreen(viewModel = viewModels.types(), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface EmployeeViewModels {
    @Composable fun list(siteId: String?, siteName: String?): EmployeeListViewModel

    @Composable fun details(route: EmployeeDetailsRoute): EmployeeDetailsViewModel

    @Composable fun form(route: EmployeeFormRoute): EmployeeFormViewModel

    @Composable fun password(route: EmployeePasswordRoute): EmployeePasswordViewModel

    @Composable fun types(): EmployeeTypesViewModel
}

private object HiltEmployeeViewModels : EmployeeViewModels {
    @Composable
    override fun list(siteId: String?, siteName: String?): EmployeeListViewModel =
        hiltViewModel<EmployeeListViewModel, EmployeeListViewModel.Factory> { it.create(siteId, siteName) }

    @Composable
    override fun details(route: EmployeeDetailsRoute): EmployeeDetailsViewModel =
        hiltViewModel<EmployeeDetailsViewModel, EmployeeDetailsViewModel.Factory> { it.create(route.employeeId) }

    @Composable
    override fun form(route: EmployeeFormRoute): EmployeeFormViewModel =
        hiltViewModel<EmployeeFormViewModel, EmployeeFormViewModel.Factory> { it.create(route.employeeId) }

    @Composable
    override fun password(route: EmployeePasswordRoute): EmployeePasswordViewModel =
        hiltViewModel<EmployeePasswordViewModel, EmployeePasswordViewModel.Factory> { it.create(route.userId, route.name) }

    @Composable override fun types(): EmployeeTypesViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class EmployeesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: EmployeesFeature): AppFeature
}
