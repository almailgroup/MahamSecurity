package solutions.maham.feature.incidents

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
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.IncidentReportDetailsRoute
import solutions.maham.navigation.IncidentReportsRoute

/**
 * The report form of the Flutter app (`showIncidentReportFormDialog`), as a screen: a new
 * report without [reportId], else the change of one the list keeps in the report records.
 */
@Serializable
data class IncidentReportFormRoute(val reportId: String? = null)

/** The answer dialog of the Flutter app (`showCompanyIncidentResponseDialog`), as a screen. */
@Serializable
data class IncidentResponseRoute(val reportId: String)

/** The assign dialog of the Flutter app (`showAssignIncidentReportDialog`), as a screen. */
@Serializable
data class IncidentAssignRoute(val reportId: String)

/** The history dialog of the Flutter app (`showIncidentAssignmentHistoryDialog`), as a screen. */
@Serializable
data class IncidentAssignmentHistoryRoute(val reportId: String)

/**
 * Incident reports for every account type: the list with its tabs, the details, the writer's
 * form, the answer of the company side and of the site side, and the company's assignment
 * with its history. The profile menu, the guard's home and the notifications lead here through
 * the routes of `navigation/FeatureRoutes.kt`.
 */
class IncidentReportsFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltIncidentViewModels)

    internal fun register(app: FeatureRegistry, viewModels: IncidentViewModels) {
        app.signedInScreens {
            screen<IncidentReportsRoute> { route ->
                IncidentReportListScreen(
                    viewModel = viewModels.list(route),
                    links = IncidentReportListLinks(
                        onOpenDetails = { navigator.open(IncidentReportDetailsRoute(it)) },
                        onOpenForm = { navigator.open(IncidentReportFormRoute(it)) },
                        onOpenResponse = { navigator.open(IncidentResponseRoute(it)) },
                        onOpenAssign = { navigator.open(IncidentAssignRoute(it)) },
                        onOpenHistory = { navigator.open(IncidentAssignmentHistoryRoute(it)) },
                    ),
                    onBack = { navigator.back() },
                )
            }
            screen<IncidentReportDetailsRoute> { route ->
                IncidentReportDetailsScreen(viewModel = viewModels.details(route.reportId), messenger = messenger, onBack = { navigator.back() })
            }
            screen<IncidentReportFormRoute> { route ->
                IncidentReportFormScreen(
                    viewModel = viewModels.form(route.reportId),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
            screen<IncidentResponseRoute> { route ->
                IncidentResponseScreen(
                    viewModel = viewModels.response(route.reportId),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onDone = { navigator.back() },
                )
            }
            screen<IncidentAssignRoute> { route ->
                IncidentAssignScreen(viewModel = viewModels.assign(route.reportId), onBack = { navigator.back() }, onDone = { navigator.back() })
            }
            screen<IncidentAssignmentHistoryRoute> { route ->
                IncidentAssignmentHistoryScreen(viewModel = viewModels.history(route.reportId), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface IncidentViewModels {
    @Composable fun list(route: IncidentReportsRoute): IncidentReportListViewModel

    @Composable fun details(reportId: String): IncidentReportDetailsViewModel

    @Composable fun form(reportId: String?): IncidentReportFormViewModel

    @Composable fun response(reportId: String): IncidentResponseViewModel

    @Composable fun assign(reportId: String): IncidentAssignViewModel

    @Composable fun history(reportId: String): IncidentAssignmentHistoryViewModel
}

private object HiltIncidentViewModels : IncidentViewModels {
    @Composable
    override fun list(route: IncidentReportsRoute): IncidentReportListViewModel =
        hiltViewModel<IncidentReportListViewModel, IncidentReportListViewModel.Factory> { it.create(route) }

    @Composable
    override fun details(reportId: String): IncidentReportDetailsViewModel =
        hiltViewModel<IncidentReportDetailsViewModel, IncidentReportDetailsViewModel.Factory> { it.create(reportId) }

    @Composable
    override fun form(reportId: String?): IncidentReportFormViewModel =
        hiltViewModel<IncidentReportFormViewModel, IncidentReportFormViewModel.Factory> { it.create(reportId) }

    @Composable
    override fun response(reportId: String): IncidentResponseViewModel =
        hiltViewModel<IncidentResponseViewModel, IncidentResponseViewModel.Factory> { it.create(reportId) }

    @Composable
    override fun assign(reportId: String): IncidentAssignViewModel =
        hiltViewModel<IncidentAssignViewModel, IncidentAssignViewModel.Factory> { it.create(reportId) }

    @Composable
    override fun history(reportId: String): IncidentAssignmentHistoryViewModel =
        hiltViewModel<IncidentAssignmentHistoryViewModel, IncidentAssignmentHistoryViewModel.Factory> { it.create(reportId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class IncidentReportsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: IncidentReportsFeature): AppFeature
}
