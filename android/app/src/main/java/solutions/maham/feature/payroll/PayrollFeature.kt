package solutions.maham.feature.payroll

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.CompanyPayrollRoute
import solutions.maham.navigation.EmployeePayrollHistoryRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * "Payroll" of the company's profile menu: the wage and bank settings per person, the wage
 * history, a person's payslips, and the month dashboard with the release of the month's
 * salaries and the lists reviewed before it.
 */
class PayrollFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltPayrollViewModels)

    internal fun register(app: FeatureRegistry, viewModels: PayrollViewModels) {
        app.signedInScreens {
            screen<CompanyPayrollRoute> {
                PayrollListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenHistory = { navigator.open(EmployeePayrollHistoryRoute(it)) },
                    onEdit = { settingId, workforce -> navigator.open(PayrollSettingFormRoute(settingId, workforce.userType)) },
                    onOpenPayslips = { personId, workforce -> navigator.open(PayrollPayslipRoute(personId, workforce.userType)) },
                    onManagePayslips = { navigator.open(ManagePayslipsRoute(it.userType)) },
                )
            }
            screen<PayrollSettingFormRoute> { route ->
                PayrollSettingFormScreen(viewModel = viewModels.settingForm(route), onBack = { navigator.back() })
            }
            screen<EmployeePayrollHistoryRoute> { route ->
                PayrollHistoryScreen(viewModel = viewModels.history(route.employeeId), onBack = { navigator.back() })
            }
            screen<PayrollPayslipRoute> { route ->
                PayrollPayslipScreen(viewModel = viewModels.payslip(route), onBack = { navigator.back() })
            }
            screen<ManagePayslipsRoute> { route ->
                ManagePayslipsScreen(
                    viewModel = viewModels.managePayslips(route),
                    onBack = { navigator.back() },
                    onOpen = { navigator.open(it.route()) },
                )
            }
            screen<ProcessPayrollRoute> { route ->
                ProcessPayrollScreen(viewModel = viewModels.processPayroll(route), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface PayrollViewModels {
    @Composable fun list(): PayrollListViewModel

    @Composable fun settingForm(route: PayrollSettingFormRoute): PayrollSettingFormViewModel

    @Composable fun history(personId: String): PayrollHistoryViewModel

    @Composable fun payslip(route: PayrollPayslipRoute): PayrollPayslipViewModel

    @Composable fun managePayslips(route: ManagePayslipsRoute): ManagePayslipsViewModel

    @Composable fun processPayroll(route: ProcessPayrollRoute): ProcessPayrollViewModel
}

private object HiltPayrollViewModels : PayrollViewModels {
    @Composable override fun list(): PayrollListViewModel = hiltViewModel()

    @Composable
    override fun settingForm(route: PayrollSettingFormRoute): PayrollSettingFormViewModel =
        hiltViewModel<PayrollSettingFormViewModel, PayrollSettingFormViewModel.Factory> { it.create(route) }

    @Composable
    override fun history(personId: String): PayrollHistoryViewModel =
        hiltViewModel<PayrollHistoryViewModel, PayrollHistoryViewModel.Factory> { it.create(personId) }

    @Composable
    override fun payslip(route: PayrollPayslipRoute): PayrollPayslipViewModel =
        hiltViewModel<PayrollPayslipViewModel, PayrollPayslipViewModel.Factory> { it.create(route) }

    @Composable
    override fun managePayslips(route: ManagePayslipsRoute): ManagePayslipsViewModel =
        hiltViewModel<ManagePayslipsViewModel, ManagePayslipsViewModel.Factory> { it.create(route) }

    @Composable
    override fun processPayroll(route: ProcessPayrollRoute): ProcessPayrollViewModel =
        hiltViewModel<ProcessPayrollViewModel, ProcessPayrollViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PayrollModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: PayrollFeature): AppFeature
}
