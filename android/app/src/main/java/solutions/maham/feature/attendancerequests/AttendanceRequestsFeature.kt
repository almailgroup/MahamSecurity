package solutions.maham.feature.attendancerequests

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
import solutions.maham.navigation.AttendanceApprovalDecisionRoute
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ManualAttendanceRoute
import solutions.maham.navigation.ManualEntryRoute

/** `attendance-approval/details`: one late check-in or early check-out request. */
@Serializable
data class AttendanceApprovalDetailsRoute(val approvalRequestId: String)

/** `manual-entry/details`: one manual entry request. */
@Serializable
data class ManualEntryDetailsRoute(val requestId: String)

/**
 * Attendance approvals and manual entries: the lists with their answers, withdrawals and
 * revokes, the screen of one request, the answer to a request opened from a day of attendance,
 * and the form that adds a visit to a past day or changes one. The profile menu, the
 * notifications and the attendance day lead here through the routes of
 * `navigation/FeatureRoutes.kt`.
 */
class AttendanceRequestsFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAttendanceRequestViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AttendanceRequestViewModels) {
        app.signedInScreens {
            screen<AttendanceApprovalRoute> { route ->
                AttendanceApprovalsScreen(
                    viewModel = viewModels.approvals(route),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(AttendanceApprovalDetailsRoute(it)) },
                )
            }
            screen<AttendanceApprovalDetailsRoute> { route ->
                AttendanceApprovalDetailsScreen(viewModel = viewModels.approvalDetails(route.approvalRequestId), onBack = { navigator.back() })
            }
            screen<AttendanceApprovalDecisionRoute> { route ->
                AttendanceApprovalDecisionScreen(
                    viewModel = viewModels.approvalDecision(route.approvalRequestId, route.approve),
                    onBack = { navigator.back() },
                )
            }
            screen<ManualEntryRoute> { route ->
                ManualEntriesScreen(
                    viewModel = viewModels.manualEntries(route),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(ManualEntryDetailsRoute(it)) },
                )
            }
            screen<ManualEntryDetailsRoute> { route ->
                ManualEntryDetailsScreen(viewModel = viewModels.manualEntryDetails(route.requestId), onBack = { navigator.back() })
            }
            screen<ManualAttendanceRoute> { route ->
                ManualAttendanceScreen(viewModel = viewModels.manualAttendance(route), messenger = messenger, onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface AttendanceRequestViewModels {
    @Composable fun approvals(route: AttendanceApprovalRoute): AttendanceApprovalsViewModel

    @Composable fun approvalDetails(requestId: String): AttendanceApprovalDetailsViewModel

    @Composable fun approvalDecision(requestId: String, approves: Boolean): AttendanceApprovalDecisionViewModel

    @Composable fun manualEntries(route: ManualEntryRoute): ManualEntriesViewModel

    @Composable fun manualEntryDetails(requestId: String): ManualEntryDetailsViewModel

    @Composable fun manualAttendance(route: ManualAttendanceRoute): ManualAttendanceViewModel
}

private object HiltAttendanceRequestViewModels : AttendanceRequestViewModels {
    @Composable
    override fun approvals(route: AttendanceApprovalRoute): AttendanceApprovalsViewModel =
        hiltViewModel<AttendanceApprovalsViewModel, AttendanceApprovalsViewModel.Factory> { it.create(route) }

    @Composable
    override fun approvalDetails(requestId: String): AttendanceApprovalDetailsViewModel =
        hiltViewModel<AttendanceApprovalDetailsViewModel, AttendanceApprovalDetailsViewModel.Factory> { it.create(requestId) }

    @Composable
    override fun approvalDecision(requestId: String, approves: Boolean): AttendanceApprovalDecisionViewModel =
        hiltViewModel<AttendanceApprovalDecisionViewModel, AttendanceApprovalDecisionViewModel.Factory> { it.create(requestId, approves) }

    @Composable
    override fun manualEntries(route: ManualEntryRoute): ManualEntriesViewModel =
        hiltViewModel<ManualEntriesViewModel, ManualEntriesViewModel.Factory> { it.create(route) }

    @Composable
    override fun manualEntryDetails(requestId: String): ManualEntryDetailsViewModel =
        hiltViewModel<ManualEntryDetailsViewModel, ManualEntryDetailsViewModel.Factory> { it.create(requestId) }

    @Composable
    override fun manualAttendance(route: ManualAttendanceRoute): ManualAttendanceViewModel =
        hiltViewModel<ManualAttendanceViewModel, ManualAttendanceViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AttendanceRequestsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AttendanceRequestsFeature): AppFeature
}
