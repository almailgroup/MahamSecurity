package solutions.maham.feature.support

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
import solutions.maham.core.support.SupportListArgs
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SupportTicketConversationRoute
import solutions.maham.navigation.SupportTicketListRoute
import solutions.maham.navigation.SupportTicketsRoute

/** `.../ticket-list/create-ticket`: a new ticket. */
@Serializable
data object SupportTicketFormRoute

/** The approve dialog of the Flutter list (`showApproveTicketDialog`), as a screen. */
@Serializable
data class SupportTicketAssignRoute(val ticketId: String)

/**
 * Contact support for every account type: a guard's own tickets; the menus of the company, its
 * roles and a site supervisor with their lists; a new ticket; a ticket's conversation; and the
 * company's approval or assignment. The settings menu and the notifications lead here through
 * the routes of `navigation/FeatureRoutes.kt`.
 */
class SupportFeature @Inject constructor(
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltSupportViewModels)

    internal fun register(app: FeatureRegistry, viewModels: SupportViewModels) {
        app.signedInScreens {
            screen<SupportTicketsRoute> { SupportHome(viewModels, navigator) }
            screen<SupportTicketListRoute> { route ->
                SupportList(SupportListArgs(route.userType, route.listScope, route.adminTickets, route.pending), viewModels, navigator)
            }
            screen<SupportTicketFormRoute> {
                SupportTicketFormScreen(
                    viewModel = viewModels.form(),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
            screen<SupportTicketConversationRoute> { route ->
                SupportConversationScreen(viewModel = viewModels.conversation(route), messenger = messenger, onBack = { navigator.back() })
            }
            screen<SupportTicketAssignRoute> { route ->
                SupportTicketAssignScreen(viewModel = viewModels.assign(route.ticketId), onBack = { navigator.back() }, onDone = { navigator.back() })
            }
        }
    }

    /** The support screen of the signed-in account: the menu of lists, or a guard's own list. */
    @Composable
    private fun SupportHome(viewModels: SupportViewModels, navigator: AppNavigator) {
        val session by sessionManager.state.collectAsStateWithLifecycle()
        // Nobody signed in: the session has just ended and the shell is about to close.
        val accountType = session.user?.accountType ?: return
        when (accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.SITE_SUPERVISOR -> SupportMenuScreen(
                viewModel = viewModels.menu(),
                onOpenList = { args ->
                    navigator.open(SupportTicketListRoute(args.filterUserType, args.listScope, args.adminTickets, args.pending))
                },
                onBack = { navigator.back() },
            )
            else -> SupportList(SupportListArgs(), viewModels, navigator)
        }
    }

    @Composable
    private fun SupportList(args: SupportListArgs, viewModels: SupportViewModels, navigator: AppNavigator) {
        SupportTicketListScreen(
            viewModel = viewModels.list(args),
            links = SupportListLinks(
                onOpenForm = { navigator.open(SupportTicketFormRoute) },
                onOpenConversation = { ticket, canSend, canClose ->
                    navigator.open(
                        SupportTicketConversationRoute(
                            ticketId = ticket.ticketId,
                            subject = ticket.subject,
                            status = ticket.status,
                            userType = ticket.userType,
                            canSend = canSend,
                            canClose = canClose,
                        ),
                    )
                },
                onOpenAssign = { navigator.open(SupportTicketAssignRoute(it)) },
            ),
            onBack = { navigator.back() },
        )
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface SupportViewModels {
    @Composable fun menu(): SupportMenuViewModel

    @Composable fun list(args: SupportListArgs): SupportTicketListViewModel

    @Composable fun form(): SupportTicketFormViewModel

    @Composable fun conversation(route: SupportTicketConversationRoute): SupportConversationViewModel

    @Composable fun assign(ticketId: String): SupportTicketAssignViewModel
}

private object HiltSupportViewModels : SupportViewModels {
    @Composable override fun menu(): SupportMenuViewModel = hiltViewModel()

    @Composable
    override fun list(args: SupportListArgs): SupportTicketListViewModel =
        hiltViewModel<SupportTicketListViewModel, SupportTicketListViewModel.Factory> { it.create(args) }

    @Composable override fun form(): SupportTicketFormViewModel = hiltViewModel()

    @Composable
    override fun conversation(route: SupportTicketConversationRoute): SupportConversationViewModel =
        hiltViewModel<SupportConversationViewModel, SupportConversationViewModel.Factory> { it.create(route) }

    @Composable
    override fun assign(ticketId: String): SupportTicketAssignViewModel =
        hiltViewModel<SupportTicketAssignViewModel, SupportTicketAssignViewModel.Factory> { it.create(ticketId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SupportModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: SupportFeature): AppFeature
}
