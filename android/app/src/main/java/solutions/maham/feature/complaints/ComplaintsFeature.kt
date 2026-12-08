package solutions.maham.feature.complaints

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
import solutions.maham.navigation.ComplaintDetailsRoute
import solutions.maham.navigation.ComplaintListRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * `.../complaint/add-complaint`: a new complaint, or with [complaintId] the change of one the
 * lists and details keep in the complaint records.
 */
@Serializable
data class ComplaintFormRoute(val complaintId: String? = null)

/** `.../complaint/update-complaint`: the reply to a complaint the records keep. */
@Serializable
data class ComplaintReplyRoute(val complaintId: String)

/**
 * The approve dialog of the Flutter app (`showApproveComplaintDialog`), as a screen.
 *
 * @property reassign assign the complaint again instead of approving it.
 */
@Serializable
data class ComplaintAssignRoute(val complaintId: String, val reassign: Boolean)

/**
 * Complaints for every account type: a guard's own list; the menus of the company, its roles
 * and a site supervisor with their lists; the details with the history; the writer's form; the
 * reply; and the company's approval or assignment. The profile menu, the notifications and a
 * site's screen lead here through the routes of `navigation/FeatureRoutes.kt`.
 */
class ComplaintsFeature @Inject constructor(
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltComplaintViewModels)

    internal fun register(app: FeatureRegistry, viewModels: ComplaintViewModels) {
        app.signedInScreens {
            screen<ComplaintRoute> { route -> ComplaintHome(route, viewModels, navigator) }
            screen<ComplaintListRoute> { route ->
                ComplaintList(
                    ComplaintListArgs(route.complainType, route.creatorUserType, route.listScope, pending = route.pending),
                    viewModels,
                    navigator,
                )
            }
            screen<ComplaintDetailsRoute> { route ->
                ComplaintDetailsScreen(
                    viewModel = viewModels.details(route.complaintId),
                    messenger = messenger,
                    links = ComplaintDetailsLinks(
                        onOpenForm = { navigator.open(ComplaintFormRoute(it)) },
                        onOpenReply = { navigator.open(ComplaintReplyRoute(it)) },
                        onOpenAssign = { id, reassign -> navigator.open(ComplaintAssignRoute(id, reassign)) },
                    ),
                    onBack = { navigator.back() },
                )
            }
            screen<ComplaintFormRoute> { route ->
                ComplaintFormScreen(
                    viewModel = viewModels.form(route.complaintId),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
            screen<ComplaintReplyRoute> { route ->
                ComplaintReplyScreen(
                    viewModel = viewModels.reply(route.complaintId),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onDone = { navigator.back() },
                )
            }
            screen<ComplaintAssignRoute> { route ->
                ComplaintAssignScreen(
                    viewModel = viewModels.assign(route),
                    onBack = { navigator.back() },
                    onDone = { navigator.back() },
                )
            }
        }
    }

    /**
     * The complaint screen of the signed-in account: a guard's own list; the menu of the lists
     * for the company, its roles and a site supervisor; a site's Site Management complaints when
     * opened from a site's screen.
     */
    @Composable
    private fun ComplaintHome(route: ComplaintRoute, viewModels: ComplaintViewModels, navigator: AppNavigator) {
        val session by sessionManager.state.collectAsStateWithLifecycle()
        // Nobody signed in: the session has just ended and the shell is about to close.
        val accountType = session.user?.accountType ?: return
        val companySide = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE
        when {
            companySide && !route.siteId.isNullOrEmpty() -> ComplaintList(ComplaintListArgs(siteId = route.siteId), viewModels, navigator)
            companySide || accountType == AccountType.SITE_SUPERVISOR -> ComplaintMenuScreen(
                viewModel = viewModels.menu(),
                onOpenList = { args ->
                    navigator.open(ComplaintListRoute(args.complainType ?: 0, args.creatorUserType, args.listScope, pending = args.pending))
                },
                onBack = { navigator.back() },
            )
            else -> ComplaintList(ComplaintListArgs(), viewModels, navigator)
        }
    }

    @Composable
    private fun ComplaintList(args: ComplaintListArgs, viewModels: ComplaintViewModels, navigator: AppNavigator) {
        ComplaintListScreen(
            viewModel = viewModels.list(args),
            messenger = messenger,
            links = ComplaintListLinks(
                onOpenDetails = { navigator.open(ComplaintDetailsRoute(it)) },
                onOpenForm = { navigator.open(ComplaintFormRoute(it)) },
                onOpenReply = { navigator.open(ComplaintReplyRoute(it)) },
                onOpenAssign = { id, reassign -> navigator.open(ComplaintAssignRoute(id, reassign)) },
            ),
            onBack = { navigator.back() },
        )
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface ComplaintViewModels {
    @Composable fun menu(): ComplaintMenuViewModel

    @Composable fun list(args: ComplaintListArgs): ComplaintListViewModel

    @Composable fun details(complaintId: String): ComplaintDetailsViewModel

    @Composable fun form(complaintId: String?): ComplaintFormViewModel

    @Composable fun reply(complaintId: String): ComplaintReplyViewModel

    @Composable fun assign(route: ComplaintAssignRoute): ComplaintAssignViewModel
}

private object HiltComplaintViewModels : ComplaintViewModels {
    @Composable override fun menu(): ComplaintMenuViewModel = hiltViewModel()

    @Composable
    override fun list(args: ComplaintListArgs): ComplaintListViewModel =
        hiltViewModel<ComplaintListViewModel, ComplaintListViewModel.Factory> { it.create(args) }

    @Composable
    override fun details(complaintId: String): ComplaintDetailsViewModel =
        hiltViewModel<ComplaintDetailsViewModel, ComplaintDetailsViewModel.Factory> { it.create(complaintId) }

    @Composable
    override fun form(complaintId: String?): ComplaintFormViewModel =
        hiltViewModel<ComplaintFormViewModel, ComplaintFormViewModel.Factory> { it.create(complaintId) }

    @Composable
    override fun reply(complaintId: String): ComplaintReplyViewModel =
        hiltViewModel<ComplaintReplyViewModel, ComplaintReplyViewModel.Factory> { it.create(complaintId) }

    @Composable
    override fun assign(route: ComplaintAssignRoute): ComplaintAssignViewModel =
        hiltViewModel<ComplaintAssignViewModel, ComplaintAssignViewModel.Factory> { it.create(route.complaintId, route.reassign) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ComplaintsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: ComplaintsFeature): AppFeature
}
