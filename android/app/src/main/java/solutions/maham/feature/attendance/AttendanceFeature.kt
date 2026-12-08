package solutions.maham.feature.attendance

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.navigation.MainDestination
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceScanRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SelfieVerificationRoute

/**
 * Check-in and check-out of a guard and a site supervisor, and the selfie a notification asks
 * for during the shift.
 *
 * Home opens [AttendanceScanRoute]; the whole flow (checks, QR scan, selfie, sending) is that one
 * screen, and it closes itself when the flow is over. Home then reloads the attendance it shows,
 * and what stopped the flow, if anything, is said on Home's attendance card. A "Check-in" button
 * elsewhere, such as on the message that SOS needs a check-in, brings Home to the front and
 * starts the check-in there. A selfie reminder, its warning and an attendance alert open
 * [SelfieVerificationRoute], from the notification list or a tap in the system tray; it goes
 * back when the selfie or the reason has been sent.
 */
class AttendanceFeature @Inject constructor(
    private val cameras: AttendanceCameras,
    private val gate: PunchGate,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAttendanceViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AttendanceViewModels) {
        app.signedInScreens {
            screen<AttendanceScanRoute> { route ->
                AttendanceFlowScreen(
                    viewModel = viewModels.flow(),
                    cameras = cameras,
                    checkOutHint = route.checkOut,
                    onClose = { navigator.back() },
                )
            }
            screen<SelfieVerificationRoute> { route ->
                SelfieVerificationScreen(
                    viewModel = viewModels.selfieVerification(route),
                    cameras = cameras,
                    onClose = { navigator.back() },
                )
            }
        }
        app.whileSignedIn { navigator ->
            LaunchedEffect(navigator) {
                gate.checkInRequests.collect {
                    navigator.selectTab(MainDestination.HOME)
                    navigator.open(AttendanceScanRoute(checkOut = false))
                }
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface AttendanceViewModels {
    @Composable fun flow(): AttendanceFlowViewModel

    @Composable fun selfieVerification(route: SelfieVerificationRoute): SelfieVerificationViewModel
}

private object HiltAttendanceViewModels : AttendanceViewModels {
    @Composable override fun flow(): AttendanceFlowViewModel = hiltViewModel()

    @Composable
    override fun selfieVerification(route: SelfieVerificationRoute): SelfieVerificationViewModel =
        hiltViewModel<SelfieVerificationViewModel, SelfieVerificationViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AttendanceModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AttendanceFeature): AppFeature
}
