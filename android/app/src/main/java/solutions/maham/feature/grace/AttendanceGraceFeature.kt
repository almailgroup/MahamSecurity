package solutions.maham.feature.grace

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceGraceSettingsRoute
import solutions.maham.navigation.FeatureRegistry

/** "Attendance Grace Settings" under Settings; the settings menu opens [AttendanceGraceSettingsRoute]. */
class AttendanceGraceFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAttendanceGraceViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AttendanceGraceViewModels) {
        app.signedInScreens {
            screen<AttendanceGraceSettingsRoute> {
                AttendanceGraceScreen(viewModel = viewModels.settings(), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screen gets its ViewModel: Hilt in the app, built by hand in JVM tests. */
internal interface AttendanceGraceViewModels {
    @Composable fun settings(): AttendanceGraceViewModel
}

private object HiltAttendanceGraceViewModels : AttendanceGraceViewModels {
    @Composable override fun settings(): AttendanceGraceViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AttendanceGraceModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AttendanceGraceFeature): AppFeature
}
