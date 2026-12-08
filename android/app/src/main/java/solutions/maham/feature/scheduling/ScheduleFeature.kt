package solutions.maham.feature.scheduling

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import solutions.maham.core.network.ApiJson
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.SiteScheduleListRoute

/**
 * `/home/profile/schedule-list/assign-guard`: "Add Schedule", or "Edit Schedule" of the schedule
 * in [scheduleJson], as the list read it. The server has no request for one schedule, so the
 * form starts from what the list showed.
 */
@Serializable
data class ScheduleFormRoute(val scheduleJson: String? = null)

/**
 * "Change Period" over a list of [siteSupervisors] or employees, at [siteId] when the list is
 * one site's; or locked to the schedule in [scheduleJson].
 */
@Serializable
data class PeriodChangeRoute(
    val siteSupervisors: Boolean = false,
    val siteId: String? = null,
    val siteName: String? = null,
    val scheduleJson: String? = null,
)

/**
 * Scheduling ("assign guard"): the schedule list from the profile menu, Home, a notification
 * and a site's details (fixed to that site), the form that adds and changes a schedule, and
 * "Change Period".
 */
class ScheduleFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltScheduleViewModels)

    internal fun register(app: FeatureRegistry, viewModels: ScheduleViewModels) {
        app.signedInScreens {
            screen<ScheduleListRoute> {
                ScheduleList(viewModels.list(siteId = null, siteName = null), navigator)
            }
            screen<SiteScheduleListRoute> { route ->
                ScheduleList(viewModels.list(siteId = route.siteId, siteName = route.siteName), navigator)
            }
            screen<ScheduleFormRoute> { route ->
                ScheduleFormScreen(
                    viewModel = viewModels.form(route.scheduleJson?.let(::decodeSchedule)),
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
            screen<PeriodChangeRoute> { route ->
                val start = PeriodChangeStart(
                    workforce = if (route.siteSupervisors) Workforce.SITE_SUPERVISORS else Workforce.EMPLOYEES,
                    siteId = route.siteId,
                    siteName = route.siteName,
                    schedule = route.scheduleJson?.let(::decodeSchedule),
                )
                PeriodChangeScreen(
                    viewModel = viewModels.periodChange(start),
                    onBack = { navigator.back() },
                    onDone = { navigator.back() },
                )
            }
        }
    }
}

@Composable
private fun ScheduleList(viewModel: ScheduleListViewModel, navigator: AppNavigator) {
    ScheduleListScreen(
        viewModel = viewModel,
        onBack = { navigator.back() },
        onOpenForm = { navigator.open(ScheduleFormRoute(it?.let(::encodeSchedule))) },
        onOpenPeriodChange = { event ->
            navigator.open(
                PeriodChangeRoute(
                    siteSupervisors = event.workforce == Workforce.SITE_SUPERVISORS,
                    siteId = event.siteId,
                    siteName = event.siteName,
                    scheduleJson = event.schedule?.let(::encodeSchedule),
                ),
            )
        },
    )
}

internal fun encodeSchedule(schedule: CompanySchedule): String = ApiJson.encodeToString(CompanySchedule.serializer(), schedule)

internal fun decodeSchedule(json: String): CompanySchedule? = try {
    ApiJson.decodeFromString(CompanySchedule.serializer(), json)
} catch (_: SerializationException) {
    null
} catch (_: IllegalArgumentException) {
    null
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface ScheduleViewModels {
    @Composable fun list(siteId: String?, siteName: String?): ScheduleListViewModel

    @Composable fun form(edited: CompanySchedule?): ScheduleFormViewModel

    @Composable fun periodChange(start: PeriodChangeStart): PeriodChangeViewModel
}

private object HiltScheduleViewModels : ScheduleViewModels {
    @Composable
    override fun list(siteId: String?, siteName: String?): ScheduleListViewModel =
        hiltViewModel<ScheduleListViewModel, ScheduleListViewModel.Factory> { it.create(siteId, siteName) }

    @Composable
    override fun form(edited: CompanySchedule?): ScheduleFormViewModel =
        hiltViewModel<ScheduleFormViewModel, ScheduleFormViewModel.Factory> { it.create(edited) }

    @Composable
    override fun periodChange(start: PeriodChangeStart): PeriodChangeViewModel =
        hiltViewModel<PeriodChangeViewModel, PeriodChangeViewModel.Factory> { it.create(start) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ScheduleModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: ScheduleFeature): AppFeature
}
