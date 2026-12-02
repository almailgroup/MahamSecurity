package solutions.maham.feature.payslips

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
import solutions.maham.navigation.PayslipsRoute

/**
 * `/home/profile/payslips/payroll-details`: the payslip of one month.
 *
 * @property subjectId whose payslip the PDF is downloaded for; see
 *   [solutions.maham.core.payroll.PayslipPeriods.subjectId].
 * @property month 1 to 12.
 */
@Serializable
data class PayslipDetailsRoute(val subjectId: String?, val month: Int, val year: Int)

/**
 * "Payslips" of the profile menu of a guard and a site supervisor: the months they can open,
 * and the payslip of one month with its PDF.
 */
class PayslipsFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltPayslipsViewModels)

    internal fun register(app: FeatureRegistry, viewModels: PayslipsViewModels) {
        app.signedInScreens {
            screen<PayslipsRoute> {
                PayslipsScreen(
                    viewModel = viewModels.months(),
                    onBack = { navigator.back() },
                    onOpenMonth = { subjectId, month, year -> navigator.open(PayslipDetailsRoute(subjectId, month, year)) },
                )
            }
            screen<PayslipDetailsRoute> { route ->
                PayslipDetailsScreen(viewModel = viewModels.details(route), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface PayslipsViewModels {
    @Composable fun months(): PayslipsViewModel

    @Composable fun details(route: PayslipDetailsRoute): PayslipDetailsViewModel
}

private object HiltPayslipsViewModels : PayslipsViewModels {
    @Composable override fun months(): PayslipsViewModel = hiltViewModel()

    @Composable
    override fun details(route: PayslipDetailsRoute): PayslipDetailsViewModel =
        hiltViewModel<PayslipDetailsViewModel, PayslipDetailsViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PayslipsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: PayslipsFeature): AppFeature
}
