package solutions.maham.feature.peer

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
import solutions.maham.core.peer.PeerVerificationRights
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.AssignPeerVerificationRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.PeerVerificationsRoute

/** The details of a check of the reviewers' list. */
@Serializable
data class PeerVerificationDetailsRoute(val peerVerificationId: String)

/** A guard's answer to a check assigned to them. */
@Serializable
data class PeerVerificationCaptureRoute(val peerVerificationId: String)

/**
 * Peer verification: the reviewers' list with its details, close and "assign again"; the form
 * that starts a check; and a guard's checks to answer with a photo or a note. The profile menu,
 * the notifications and the employee list lead here through the routes of
 * `navigation/FeatureRoutes.kt`.
 */
class PeerVerificationFeature @Inject constructor(
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltPeerVerificationViewModels)

    internal fun register(app: FeatureRegistry, viewModels: PeerVerificationViewModels) {
        app.signedInScreens {
            screen<PeerVerificationsRoute> { PeerVerificationHome(viewModels, navigator) }
            screen<PeerVerificationDetailsRoute> { route ->
                PeerVerificationDetailsScreen(
                    viewModel = viewModels.details(route.peerVerificationId),
                    onBack = { navigator.back() },
                    onReassign = { navigator.open(it) },
                )
            }
            screen<AssignPeerVerificationRoute> { route ->
                AssignPeerVerificationScreen(
                    viewModel = viewModels.assign(route),
                    onBack = { navigator.back() },
                    onSaved = { reassigned ->
                        navigator.back()
                        // Assigning again closes the details of the failed check too, as in the Flutter app.
                        if (reassigned) navigator.back()
                    },
                )
            }
            screen<PeerVerificationCaptureRoute> { route ->
                PeerVerificationCaptureScreen(
                    viewModel = viewModels.capture(route.peerVerificationId),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSubmitted = { navigator.back() },
                )
            }
        }
    }

    /** A guard answers the checks assigned to them; everybody else sees the reviewers' list. */
    @Composable
    private fun PeerVerificationHome(viewModels: PeerVerificationViewModels, navigator: AppNavigator) {
        val session by sessionManager.state.collectAsStateWithLifecycle()
        // Nobody signed in: the session has just ended and the shell is about to close.
        val user = session.user ?: return
        if (PeerVerificationRights.answersChecks(user.accountType)) {
            AssignedPeerVerificationsScreen(
                viewModel = viewModels.assigned(),
                onBack = { navigator.back() },
                onOpenCapture = { navigator.open(PeerVerificationCaptureRoute(it)) },
            )
        } else {
            PeerVerificationListScreen(
                viewModel = viewModels.list(),
                onBack = { navigator.back() },
                onOpenDetails = { navigator.open(PeerVerificationDetailsRoute(it)) },
                onAssign = { navigator.open(AssignPeerVerificationRoute()) },
            )
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface PeerVerificationViewModels {
    @Composable fun list(): PeerVerificationListViewModel

    @Composable fun assigned(): AssignedPeerVerificationsViewModel

    @Composable fun details(peerVerificationId: String): PeerVerificationDetailsViewModel

    @Composable fun assign(route: AssignPeerVerificationRoute): AssignPeerVerificationViewModel

    @Composable fun capture(peerVerificationId: String): PeerVerificationCaptureViewModel
}

private object HiltPeerVerificationViewModels : PeerVerificationViewModels {
    @Composable override fun list(): PeerVerificationListViewModel = hiltViewModel()

    @Composable override fun assigned(): AssignedPeerVerificationsViewModel = hiltViewModel()

    @Composable
    override fun details(peerVerificationId: String): PeerVerificationDetailsViewModel =
        hiltViewModel<PeerVerificationDetailsViewModel, PeerVerificationDetailsViewModel.Factory> { it.create(peerVerificationId) }

    @Composable
    override fun assign(route: AssignPeerVerificationRoute): AssignPeerVerificationViewModel =
        hiltViewModel<AssignPeerVerificationViewModel, AssignPeerVerificationViewModel.Factory> { it.create(route) }

    @Composable
    override fun capture(peerVerificationId: String): PeerVerificationCaptureViewModel =
        hiltViewModel<PeerVerificationCaptureViewModel, PeerVerificationCaptureViewModel.Factory> { it.create(peerVerificationId) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PeerVerificationModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: PeerVerificationFeature): AppFeature
}
