package solutions.maham.feature.holidays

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
import solutions.maham.navigation.HolidaySettingRoute

/**
 * `/home/settings/holiday-setting/add-holiday`: "Add Holiday".
 *
 * @property takenDays the days (`yyyy-MM-dd`, company calendar) the list already holds.
 */
@Serializable data class HolidayFormRoute(val takenDays: List<String> = emptyList())

/** The company's holidays under Settings; the settings menu opens [HolidaySettingRoute]. */
class HolidaysFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltHolidayViewModels)

    internal fun register(app: FeatureRegistry, viewModels: HolidayViewModels) {
        app.signedInScreens {
            screen<HolidaySettingRoute> {
                HolidayListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(HolidayFormRoute(it)) },
                )
            }
            screen<HolidayFormRoute> { route ->
                HolidayFormScreen(viewModel = viewModels.form(route), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface HolidayViewModels {
    @Composable fun list(): HolidayListViewModel

    @Composable fun form(route: HolidayFormRoute): HolidayFormViewModel
}

private object HiltHolidayViewModels : HolidayViewModels {
    @Composable override fun list(): HolidayListViewModel = hiltViewModel()

    @Composable
    override fun form(route: HolidayFormRoute): HolidayFormViewModel =
        hiltViewModel<HolidayFormViewModel, HolidayFormViewModel.Factory> { it.create(route.takenDays) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class HolidaysModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: HolidaysFeature): AppFeature
}
