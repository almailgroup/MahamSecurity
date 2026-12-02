package solutions.maham.feature.schedule

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.core.navigation.MainDestination
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.MyShiftListRoute
import solutions.maham.navigation.ShiftDetailsRoute

/**
 * "Shift" of a guard and a site supervisor: their own schedules, on the bottom bar tab and, with
 * a back arrow, from a "schedule created" notification; and the details of one schedule, which
 * the list and Home's schedule card open.
 */
class MyScheduleFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltMyScheduleViewModels)

    internal fun register(app: FeatureRegistry, viewModels: MyScheduleViewModels) {
        app.tab(MainDestination.SHIFT) { navigator ->
            MyScheduleScreen(
                viewModel = viewModels.list(),
                onBack = null,
                onOpenDetails = { navigator.open(ShiftDetailsRoute(it)) },
            )
        }
        app.signedInScreens {
            screen<MyShiftListRoute> {
                MyScheduleScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(ShiftDetailsRoute(it)) },
                )
            }
            screen<ShiftDetailsRoute> { route ->
                ShiftDetailsScreen(viewModel = viewModels.details(route), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface MyScheduleViewModels {
    @Composable fun list(): MyScheduleViewModel

    @Composable fun details(route: ShiftDetailsRoute): ShiftDetailsViewModel
}

private object HiltMyScheduleViewModels : MyScheduleViewModels {
    @Composable override fun list(): MyScheduleViewModel = hiltViewModel()

    @Composable
    override fun details(route: ShiftDetailsRoute): ShiftDetailsViewModel =
        hiltViewModel<ShiftDetailsViewModel, ShiftDetailsViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class MyScheduleModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: MyScheduleFeature): AppFeature
}
