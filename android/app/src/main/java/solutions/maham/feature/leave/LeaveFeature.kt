package solutions.maham.feature.leave

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.core.model.AccountType
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.LeaveDetailsRoute
import solutions.maham.navigation.LeaveListRoute

/** `leave/leave-balance`: the user's own balances and the history of their requests. */
@Serializable data object LeaveBalancesRoute

/**
 * `leave/apply-leave`: the apply form, or with [leaveId] the edit form of a leave the lists and
 * details keep in the leave records.
 *
 * @property workforce the `userType` a new leave on someone's behalf is for, from the list's tab.
 * @property personal a site supervisor applies for or changes their own leave.
 */
@Serializable
data class LeaveFormRoute(val leaveId: String? = null, val workforce: Int? = null, val personal: Boolean = false)

/**
 * Leave for every account type: a guard's and a site supervisor's own leave with its balances
 * and history; the company's and its roles' list of everyone's leave; a site supervisor's list
 * of the employees on their sites; the details of one leave; and the apply and edit form. The
 * profile menu, the dashboard card and leave notifications lead here through the routes of
 * `navigation/FeatureRoutes.kt`.
 */
class LeaveFeature @Inject constructor(
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltLeaveViewModels)

    internal fun register(app: FeatureRegistry, viewModels: LeaveViewModels) {
        app.signedInScreens {
            screen<LeaveListRoute> { route -> LeaveHome(route, viewModels, navigator) }
            screen<LeaveDetailsRoute> { route ->
                LeaveDetailsScreen(
                    viewModel = viewModels.details(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onEdit = { event ->
                        navigator.open(LeaveFormRoute(leaveId = event.leaveId, workforce = event.workforce.userType, personal = event.personal))
                    },
                )
            }
            screen<LeaveBalancesRoute> {
                LeaveBalancesScreen(
                    balances = viewModels.balances(),
                    history = viewModels.own(history = true),
                    onBack = { navigator.back() },
                    // A site supervisor's balances are their own; the form is then their own too.
                    onApply = {
                        val supervisor = sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR
                        navigator.open(LeaveFormRoute(personal = supervisor))
                    },
                    onOpenLeave = { navigator.open(LeaveDetailsRoute(it)) },
                )
            }
            screen<LeaveFormRoute> { route ->
                LeaveFormScreen(
                    viewModel = viewModels.form(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
        }
    }

    /**
     * The leave screen of the signed-in account: a guard's own leave; a site supervisor's
     * employees' leave and own leave on two tabs; the company's list for the company and its roles.
     */
    @Composable
    private fun LeaveHome(route: LeaveListRoute, viewModels: LeaveViewModels, navigator: AppNavigator) {
        val session by sessionManager.state.collectAsStateWithLifecycle()
        // Nobody signed in: the session has just ended and the shell is about to close.
        val accountType = session.user?.accountType ?: return
        val ownLinks = OwnLeaveLinks(
            onApply = { navigator.open(LeaveFormRoute(personal = accountType == AccountType.SITE_SUPERVISOR)) },
            onOpenBalances = { navigator.open(LeaveBalancesRoute) },
            onOpenLeave = { navigator.open(LeaveDetailsRoute(it)) },
        )
        val listLinks = LeaveListLinks(
            onOpenForm = { event -> navigator.open(LeaveFormRoute(leaveId = event.leaveId, workforce = event.workforce.userType)) },
            onOpenLeave = { navigator.open(LeaveDetailsRoute(it)) },
        )
        when (accountType) {
            AccountType.GUARD -> OwnLeaveScreen(viewModel = viewModels.own(history = false), links = ownLinks, onBack = { navigator.back() })
            AccountType.SITE_SUPERVISOR -> SupervisorLeaveScreen(
                list = viewModels.list(route),
                own = viewModels.own(history = false),
                listLinks = listLinks,
                ownLinks = ownLinks,
                onBack = { navigator.back() },
            )
            else -> CompanyLeaveScreen(viewModel = viewModels.list(route), links = listLinks, onBack = { navigator.back() })
        }
    }
}

/** What the leave lists lead to. */
internal class LeaveListLinks(
    val onOpenForm: (LeaveListEvent.OpenForm) -> Unit,
    val onOpenLeave: (leaveId: String) -> Unit,
)

/** What a person's own leave screen leads to. */
internal class OwnLeaveLinks(
    val onApply: () -> Unit,
    val onOpenBalances: () -> Unit,
    val onOpenLeave: (leaveId: String) -> Unit,
)

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface LeaveViewModels {
    @Composable fun list(route: LeaveListRoute): LeaveListViewModel

    @Composable fun own(history: Boolean): OwnLeaveViewModel

    @Composable fun balances(): LeaveBalancesViewModel

    @Composable fun details(route: LeaveDetailsRoute): LeaveDetailsViewModel

    @Composable fun form(route: LeaveFormRoute): LeaveFormViewModel
}

private object HiltLeaveViewModels : LeaveViewModels {
    @Composable
    override fun list(route: LeaveListRoute): LeaveListViewModel =
        hiltViewModel<LeaveListViewModel, LeaveListViewModel.Factory> { it.create(route) }

    @Composable
    override fun own(history: Boolean): OwnLeaveViewModel =
        hiltViewModel<OwnLeaveViewModel, OwnLeaveViewModel.Factory>(key = "own-leave-$history") { it.create(history) }

    @Composable override fun balances(): LeaveBalancesViewModel = hiltViewModel()

    @Composable
    override fun details(route: LeaveDetailsRoute): LeaveDetailsViewModel =
        hiltViewModel<LeaveDetailsViewModel, LeaveDetailsViewModel.Factory> { it.create(route) }

    @Composable
    override fun form(route: LeaveFormRoute): LeaveFormViewModel =
        hiltViewModel<LeaveFormViewModel, LeaveFormViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class LeaveModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: LeaveFeature): AppFeature
}

