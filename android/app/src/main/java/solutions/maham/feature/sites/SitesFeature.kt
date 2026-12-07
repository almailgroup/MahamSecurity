package solutions.maham.feature.sites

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
import solutions.maham.core.site.SiteModule
import solutions.maham.core.site.SitePlace
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.employees.EmployeePasswordRoute
import solutions.maham.feature.settings.TwoFactorSetupRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.EmployeeNotesRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.NavResultEffect
import solutions.maham.navigation.SiteEmployeeListRoute
import solutions.maham.navigation.SiteListRoute
import solutions.maham.navigation.SiteScheduleListRoute
import solutions.maham.navigation.SiteShiftingListRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.navigation.VisitorLogRoute

/** `/home/site-detail`: the site [siteId]; [siteName] titles the screen until the site is read. */
@Serializable
data class SiteDetailsRoute(val siteId: String, val siteName: String? = null)

/** `/home/profile/create-site-list/add-site`: "Add Site", or "Edit Site" of [siteId]. */
@Serializable
data class SiteFormRoute(val siteId: String? = null)

/** `location-view`: the point of a site; [place] is the point the form holds, as JSON of a [SitePlace]. */
@Serializable
data class SiteLocationPickerRoute(val place: String? = null)

/** The point the location picker hands back to the site form: a [SitePlace] as JSON. */
internal const val SITE_PLACE_CHOSEN = "solutions.maham.sites.place"

/**
 * Sites: the company's list, the details with the site's QR code and its lists, the add and
 * edit form, and the location picker. The profile menu and the dashboard open `SiteListRoute`.
 * A site's new password goes through the employees' password screens. Shifting and scheduling
 * of a site belong to a later batch and show "not available yet" until they exist.
 */
class SitesFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltSiteViewModels)

    internal fun register(app: FeatureRegistry, viewModels: SiteViewModels) {
        app.signedInScreens {
            screen<SiteListRoute> {
                SiteListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenDetails = { id, name -> navigator.open(SiteDetailsRoute(id, name)) },
                    onOpenForm = { navigator.open(SiteFormRoute(it)) },
                    onOpenTwoFactorSetup = { navigator.open(TwoFactorSetupRoute) },
                    onOpenPasswordReset = { navigator.open(EmployeePasswordRoute(it.userId, it.name)) },
                )
            }
            screen<SiteDetailsRoute> { route ->
                SiteDetailsScreen(
                    viewModel = viewModels.details(route),
                    onBack = { navigator.back() },
                    onOpenModule = { module, siteId, siteName -> navigator.open(module.route(siteId, siteName)) },
                )
            }
            screen<SiteFormRoute> { route ->
                val viewModel = viewModels.form(route)
                NavResultEffect<String>(SITE_PLACE_CHOSEN) { json -> decodePlace(json)?.let(viewModel::setPlace) }
                SiteFormScreen(
                    viewModel = viewModel,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                    onPickLocation = { place -> navigator.open(SiteLocationPickerRoute(place?.let(::encodePlace))) },
                )
            }
            screen<SiteLocationPickerRoute> { route ->
                SiteLocationPickerScreen(
                    viewModel = viewModels.locationPicker(route.place?.let(::decodePlace)),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onChosen = { place -> navigator.backWithResult(SITE_PLACE_CHOSEN, encodePlace(place)) },
                )
            }
        }
    }
}

/** The list of [this] module, opened on the site. */
internal fun SiteModule.route(siteId: String, siteName: String?): Any = when (this) {
    SiteModule.EMPLOYEES -> SiteEmployeeListRoute(siteId, siteName)
    SiteModule.SHIFTING -> SiteShiftingListRoute(siteId, siteName)
    SiteModule.SCHEDULING -> SiteScheduleListRoute(siteId, siteName)
    SiteModule.TASKS -> TaskListRoute(siteId)
    SiteModule.LEAVE -> LeaveListRoute(siteId)
    SiteModule.ATTENDANCE -> AttendanceRoute(siteId)
    SiteModule.VISITOR_LOG -> VisitorLogRoute(siteId)
    SiteModule.INCIDENT_REPORTS -> IncidentReportsRoute(siteId)
    SiteModule.NOTES -> EmployeeNotesRoute(siteId)
    SiteModule.COMPLAINTS -> ComplaintRoute(siteId)
}

internal fun encodePlace(place: SitePlace): String = ApiJson.encodeToString(SitePlace.serializer(), place)

internal fun decodePlace(json: String): SitePlace? = try {
    ApiJson.decodeFromString(SitePlace.serializer(), json)
} catch (_: SerializationException) {
    null
} catch (_: IllegalArgumentException) {
    null
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface SiteViewModels {
    @Composable fun list(): SiteListViewModel

    @Composable fun details(route: SiteDetailsRoute): SiteDetailsViewModel

    @Composable fun form(route: SiteFormRoute): SiteFormViewModel

    @Composable fun locationPicker(initial: SitePlace?): SiteLocationPickerViewModel
}

private object HiltSiteViewModels : SiteViewModels {
    @Composable override fun list(): SiteListViewModel = hiltViewModel()

    @Composable
    override fun details(route: SiteDetailsRoute): SiteDetailsViewModel =
        hiltViewModel<SiteDetailsViewModel, SiteDetailsViewModel.Factory> { it.create(route.siteId, route.siteName) }

    @Composable
    override fun form(route: SiteFormRoute): SiteFormViewModel =
        hiltViewModel<SiteFormViewModel, SiteFormViewModel.Factory> { it.create(route.siteId) }

    @Composable
    override fun locationPicker(initial: SitePlace?): SiteLocationPickerViewModel =
        hiltViewModel<SiteLocationPickerViewModel, SiteLocationPickerViewModel.Factory> { it.create(initial) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SitesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: SitesFeature): AppFeature
}
