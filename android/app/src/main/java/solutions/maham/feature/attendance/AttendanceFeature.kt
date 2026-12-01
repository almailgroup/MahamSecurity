package solutions.maham.feature.attendance

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceScanRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * Check-in and check-out of a guard and a site supervisor. Home opens [AttendanceScanRoute];
 * the whole flow (checks, question, QR scan, selfie, sending) is that one screen, and it
 * closes itself when the flow is over. Home then reloads the attendance it shows.
 */
class AttendanceFeature @Inject constructor(private val cameras: AttendanceCameras) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { hiltViewModel() }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable () -> AttendanceFlowViewModel) {
        app.signedInScreens {
            screen<AttendanceScanRoute> { route ->
                AttendanceFlowScreen(
                    viewModel = viewModel(),
                    cameras = cameras,
                    checkOutHint = route.checkOut,
                    onClose = { navigator.back() },
                )
            }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AttendanceModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AttendanceFeature): AppFeature
}
