package solutions.maham.feature.payroll

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.feature.attendancerequests.AttendanceApprovalDetailsRoute
import solutions.maham.feature.attendancerequests.ManualEntryDetailsRoute
import solutions.maham.feature.penalties.PenaltyDetailsRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.CompanyPayrollRoute
import solutions.maham.navigation.EmployeePayrollHistoryRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.TaskDetailsRoute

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
            screen<MonthlySalarySummaryRoute> { route ->
                MonthlySalarySummaryScreen(viewModel = viewModels.salarySummary(route), onBack = { navigator.back() })
            }
            screen<PayrollBankDetailsRoute> { route ->
                PayrollBankDetailsScreen(viewModel = viewModels.bankDetails(route), onBack = { navigator.back() })
            }
            screen<PayrollBonusesRoute> { route ->
                PayrollBonusesScreen(viewModel = viewModels.bonuses(route), onBack = { navigator.back() })
            }
            screen<PayrollLeaveSummaryRoute> { route ->
                PayrollLeaveSummaryScreen(viewModel = viewModels.leaveSummary(route), onBack = { navigator.back() })
            }
            screen<PayrollPenaltyListRoute> { route ->
                PayrollPenaltyListScreen(
                    viewModel = viewModels.penaltyList(route),
                    onBack = { navigator.back() },
                    onOpenPenalty = { navigator.open(PenaltyDetailsRoute(it)) },
                    onOpenTask = { navigator.open(TaskDetailsRoute(it)) },
                    onOpenApproval = { navigator.open(AttendanceApprovalDetailsRoute(it)) },
                    onOpenManualEntry = { navigator.open(ManualEntryDetailsRoute(it)) },
                )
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

    @Composable fun salarySummary(route: MonthlySalarySummaryRoute): MonthlySalarySummaryViewModel

    @Composable fun bankDetails(route: PayrollBankDetailsRoute): PayrollBankDetailsViewModel

    @Composable fun bonuses(route: PayrollBonusesRoute): PayrollBonusesViewModel

    @Composable fun leaveSummary(route: PayrollLeaveSummaryRoute): PayrollLeaveSummaryViewModel

    @Composable fun penaltyList(route: PayrollPenaltyListRoute): PayrollPenaltyListViewModel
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

    @Composable
    override fun salarySummary(route: MonthlySalarySummaryRoute): MonthlySalarySummaryViewModel =
        hiltViewModel<MonthlySalarySummaryViewModel, MonthlySalarySummaryViewModel.Factory> { it.create(route) }

    @Composable
    override fun bankDetails(route: PayrollBankDetailsRoute): PayrollBankDetailsViewModel =
        hiltViewModel<PayrollBankDetailsViewModel, PayrollBankDetailsViewModel.Factory> { it.create(route) }

    @Composable
    override fun bonuses(route: PayrollBonusesRoute): PayrollBonusesViewModel =
        hiltViewModel<PayrollBonusesViewModel, PayrollBonusesViewModel.Factory> { it.create(route) }

    @Composable
    override fun leaveSummary(route: PayrollLeaveSummaryRoute): PayrollLeaveSummaryViewModel =
        hiltViewModel<PayrollLeaveSummaryViewModel, PayrollLeaveSummaryViewModel.Factory> { it.create(route) }

    @Composable
    override fun penaltyList(route: PayrollPenaltyListRoute): PayrollPenaltyListViewModel =
        hiltViewModel<PayrollPenaltyListViewModel, PayrollPenaltyListViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PayrollModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: PayrollFeature): AppFeature
}
