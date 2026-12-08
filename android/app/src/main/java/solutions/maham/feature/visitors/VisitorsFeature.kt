package solutions.maham.feature.visitors

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.attendance.AttendanceCameras
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.NavResultEffect
import solutions.maham.navigation.VisitorLogRoute

/** `visitor-log/visitor-detail`: one visitor with the pass, the documents and the scans. */
@Serializable
data class VisitorDetailsRoute(val visitorId: String)

/**
 * `visitor-log/visitor-entry`: the guard's form.
 *
 * @property siteId for a new visitor, the site of the guard's running schedule.
 * @property visitorId the visitor being changed; null to add one.
 * @property checkOutNow the visitor is being checked out, but the server needs its civil ID or
 *   passport completed first: the form opens with the check-out set to now and says what is missing.
 */
@Serializable
data class VisitorFormRoute(val siteId: String? = null, val visitorId: String? = null, val checkOutNow: Boolean = false)

/** `visitor-log/visitor-qr-scan`: the guard scans a visitor's pass and says where. */
@Serializable
data object VisitorScanRoute

/** The result the form hands back to the screen it was opened from when it saved. */
internal const val VISITOR_SAVED = "solutions.maham.visitors.saved"

/** Reads the number plate in a vehicle photo on the phone; null when it finds none. */
fun interface PlateTextReader {
    suspend fun read(path: String): String?
}

/**
 * The visitor log: a guard's visitors with the entry form and the pass scanner, and the log of
 * the company, its roles and a site supervisor. The menus and the home buttons open it through
 * [VisitorLogRoute].
 */
class VisitorsFeature @Inject constructor(
    private val messenger: AppMessenger,
    private val cameras: AttendanceCameras,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltVisitorViewModels)

    internal fun register(app: FeatureRegistry, viewModels: VisitorViewModels) {
        app.signedInScreens {
            screen<VisitorLogRoute> { route ->
                VisitorListScreen(
                    viewModel = viewModels.list(route),
                    links = VisitorListLinks(
                        onOpenDetails = { navigator.open(VisitorDetailsRoute(it)) },
                        onOpenForm = { siteId, visitorId, checkOutNow ->
                            navigator.open(VisitorFormRoute(siteId = siteId, visitorId = visitorId, checkOutNow = checkOutNow))
                        },
                        onOpenScanner = { navigator.open(VisitorScanRoute) },
                    ),
                    onBack = { navigator.back() },
                )
            }
            screen<VisitorDetailsRoute> { route ->
                // A visitor changed from here goes back to the log, which loads again.
                NavResultEffect<Boolean>(VISITOR_SAVED) { saved -> if (saved) navigator.back() }
                VisitorDetailsScreen(
                    viewModel = viewModels.details(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onEdit = { visitorId, checkOutNow -> navigator.open(VisitorFormRoute(visitorId = visitorId, checkOutNow = checkOutNow)) },
                )
            }
            screen<VisitorFormRoute> { route ->
                VisitorFormScreen(
                    viewModel = viewModels.form(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.backWithResult(VISITOR_SAVED, true) },
                )
            }
            screen<VisitorScanRoute> {
                VisitorScanScreen(
                    viewModel = viewModels.scan(),
                    cameras = cameras,
                    onBack = { navigator.back() },
                    onScanned = { navigator.replace(VisitorDetailsRoute(it)) },
                )
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface VisitorViewModels {
    @Composable fun list(route: VisitorLogRoute): VisitorListViewModel

    @Composable fun details(route: VisitorDetailsRoute): VisitorDetailsViewModel

    @Composable fun form(route: VisitorFormRoute): VisitorFormViewModel

    @Composable fun scan(): VisitorScanViewModel
}

private object HiltVisitorViewModels : VisitorViewModels {
    @Composable
    override fun list(route: VisitorLogRoute): VisitorListViewModel =
        hiltViewModel<VisitorListViewModel, VisitorListViewModel.Factory> { it.create(route) }

    @Composable
    override fun details(route: VisitorDetailsRoute): VisitorDetailsViewModel =
        hiltViewModel<VisitorDetailsViewModel, VisitorDetailsViewModel.Factory> { it.create(route.visitorId) }

    @Composable
    override fun form(route: VisitorFormRoute): VisitorFormViewModel =
        hiltViewModel<VisitorFormViewModel, VisitorFormViewModel.Factory> { it.create(route) }

    @Composable override fun scan(): VisitorScanViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class VisitorsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: VisitorsFeature): AppFeature
}
