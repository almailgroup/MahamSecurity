package solutions.maham.feature.penalties

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.PenaltyOptionsRoute

/** The details of one penalty, which the Flutter app pushes without a path of its own. */
@Serializable
data class PenaltyDetailsRoute(val penaltyId: String)

/**
 * "Add Penalty", the Flutter add-penalty sheet.
 *
 * @property assigneeUserType 5 to start on an employee, 8 on a site supervisor: the tab the list was on.
 */
@Serializable
data class PenaltyFormRoute(val assigneeUserType: Int)

/**
 * `/home/profile/penalty-options/add`: a new option, or one of the list's to edit or to read.
 *
 * @property optionId null for a new option.
 */
@Serializable
data class PenaltyOptionFormRoute(val optionId: String? = null, val readOnly: Boolean = false)

/**
 * Penalties: the list with its tabs, decisions and export, the details, the add form, and the
 * company's penalty options. The profile menu, the dashboard card and the penalty notifications
 * (through `NotificationRoutes`) open `PenaltiesRoute`; the profile menu opens `PenaltyOptionsRoute`.
 */
class PenaltiesFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltPenaltyViewModels)

    internal fun register(app: FeatureRegistry, viewModels: PenaltyViewModels) {
        app.signedInScreens {
            screen<PenaltiesRoute> {
                PenaltiesScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(PenaltyDetailsRoute(it)) },
                    onAdd = { navigator.open(PenaltyFormRoute(it.userType)) },
                )
            }
            screen<PenaltyDetailsRoute> { route ->
                PenaltyDetailsScreen(viewModel = viewModels.details(route), messenger = messenger, onBack = { navigator.back() })
            }
            screen<PenaltyFormRoute> { route ->
                PenaltyFormScreen(
                    viewModel = viewModels.form(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
            screen<PenaltyOptionsRoute> {
                PenaltyOptionsScreen(
                    viewModel = viewModels.options(),
                    onBack = { navigator.back() },
                    onOpenForm = { optionId, readOnly -> navigator.open(PenaltyOptionFormRoute(optionId, readOnly)) },
                )
            }
            screen<PenaltyOptionFormRoute> { route ->
                PenaltyOptionFormScreen(viewModel = viewModels.optionForm(route), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface PenaltyViewModels {
    @Composable fun list(): PenaltiesViewModel

    @Composable fun details(route: PenaltyDetailsRoute): PenaltyDetailsViewModel

    @Composable fun form(route: PenaltyFormRoute): PenaltyFormViewModel

    @Composable fun options(): PenaltyOptionsViewModel

    @Composable fun optionForm(route: PenaltyOptionFormRoute): PenaltyOptionFormViewModel
}

private object HiltPenaltyViewModels : PenaltyViewModels {
    @Composable override fun list(): PenaltiesViewModel = hiltViewModel()

    @Composable
    override fun details(route: PenaltyDetailsRoute): PenaltyDetailsViewModel =
        hiltViewModel<PenaltyDetailsViewModel, PenaltyDetailsViewModel.Factory> { it.create(route.penaltyId) }

    @Composable
    override fun form(route: PenaltyFormRoute): PenaltyFormViewModel =
        hiltViewModel<PenaltyFormViewModel, PenaltyFormViewModel.Factory> {
            it.create(TaskWorkforce.of(route.assigneeUserType) ?: TaskWorkforce.EMPLOYEES)
        }

    @Composable override fun options(): PenaltyOptionsViewModel = hiltViewModel()

    @Composable
    override fun optionForm(route: PenaltyOptionFormRoute): PenaltyOptionFormViewModel =
        hiltViewModel<PenaltyOptionFormViewModel, PenaltyOptionFormViewModel.Factory> { it.create(route.optionId, route.readOnly) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PenaltiesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: PenaltiesFeature): AppFeature
}
