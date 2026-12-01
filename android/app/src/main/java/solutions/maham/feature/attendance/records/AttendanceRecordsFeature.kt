package solutions.maham.feature.attendance.records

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
import solutions.maham.core.model.AccountType
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.AttendanceApprovalDecisionRoute
import solutions.maham.navigation.AttendanceDayRoute
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.AttendanceRecordDeleteRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ManualAttendanceRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MyAttendanceRoute

/**
 * The attendance records behind the profile menu and Home's attendance card: a guard's and a
 * site supervisor's own attendance with the screen of one day, and the attendance of the
 * employees and site supervisors for a company, a company role and a site supervisor, with
 * the screen of one of their days.
 *
 * From the day's screen the ways into manual entries and approvals lead to routes of
 * `navigation/FeatureRoutes.kt` that later stages register; until then the navigator shows
 * the shared "not available" screen for them.
 */
class AttendanceRecordsFeature @Inject constructor(
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAttendanceRecordsViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AttendanceRecordsViewModels) {
        app.signedInScreens {
            screen<AttendanceRoute> { route -> Attendance(route, ownOnly = false, viewModels, navigator) }
            // "My attendance" of a site supervisor, who also has the employees' list.
            screen<MyAttendanceRoute> { Attendance(AttendanceRoute(), ownOnly = true, viewModels, navigator) }
            // The user's own day, which Home's attendance card opens.
            screen<AttendanceInfoRoute> { route ->
                OwnAttendanceDayScreen(
                    viewModel = viewModels.ownDay(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onOpenHistory = { navigator.open(MyAttendanceRoute) },
                )
            }
            screen<AttendanceDayRoute> { route ->
                AttendanceDayScreen(
                    viewModel = viewModels.day(route),
                    messenger = messenger,
                    links = AttendanceDayLinks(
                        onAddManualEntry = {
                            navigator.open(ManualAttendanceRoute(route.attendanceId, editsRecords = false))
                        },
                        onEditRecords = {
                            navigator.open(ManualAttendanceRoute(route.attendanceId, editsRecords = true))
                        },
                        onDeleteRecord = { recordId ->
                            navigator.open(AttendanceRecordDeleteRoute(route.attendanceId, recordId))
                        },
                        // The requests of this person that still wait for an answer.
                        onReviewManualRequests = { name ->
                            navigator.open(ManualEntryRoute(initialSearch = name, status = PENDING_MANUAL_ENTRIES))
                        },
                        onAnswerApproval = { requestId, approve ->
                            navigator.open(AttendanceApprovalDecisionRoute(requestId, approve))
                        },
                    ),
                    onBack = { navigator.back() },
                )
            }
        }
    }

    /**
     * The attendance screen of the signed-in account: a guard sees the own attendance, a
     * company and a company role the employees', and a site supervisor either one.
     */
    @Composable
    private fun Attendance(
        route: AttendanceRoute,
        ownOnly: Boolean,
        viewModels: AttendanceRecordsViewModels,
        navigator: AppNavigator,
    ) {
        val session by sessionManager.state.collectAsStateWithLifecycle()
        // Nobody signed in: the session has just ended and the shell is about to close.
        val accountType = session.user?.accountType ?: return
        val showsOwn = accountType == AccountType.GUARD || (accountType == AccountType.SITE_SUPERVISOR && ownOnly)
        if (showsOwn) {
            OwnAttendanceScreen(viewModel = viewModels.own(), messenger = messenger, onBack = { navigator.back() })
        } else {
            EmployeeAttendanceScreen(
                viewModel = viewModels.employees(route),
                messenger = messenger,
                onBack = { navigator.back() },
                onOpenDay = { attendanceId -> navigator.open(AttendanceDayRoute(attendanceId)) },
            )
        }
    }

    private companion object {
        const val PENDING_MANUAL_ENTRIES = 1
    }
}

/**
 * Where the screens get their ViewModels: from Hilt in the app, built by hand where the
 * screens are tested on the JVM without Hilt.
 */
internal interface AttendanceRecordsViewModels {
    @Composable fun own(): OwnAttendanceViewModel

    @Composable fun ownDay(route: AttendanceInfoRoute): OwnAttendanceDayViewModel

    @Composable fun employees(route: AttendanceRoute): EmployeeAttendanceViewModel

    @Composable fun day(route: AttendanceDayRoute): AttendanceDayViewModel
}

private object HiltAttendanceRecordsViewModels : AttendanceRecordsViewModels {
    @Composable override fun own(): OwnAttendanceViewModel = hiltViewModel()

    @Composable
    override fun ownDay(route: AttendanceInfoRoute): OwnAttendanceDayViewModel =
        hiltViewModel<OwnAttendanceDayViewModel, OwnAttendanceDayViewModel.Factory> { it.create(route) }

    @Composable
    override fun employees(route: AttendanceRoute): EmployeeAttendanceViewModel =
        hiltViewModel<EmployeeAttendanceViewModel, EmployeeAttendanceViewModel.Factory> { it.create(route) }

    @Composable
    override fun day(route: AttendanceDayRoute): AttendanceDayViewModel =
        hiltViewModel<AttendanceDayViewModel, AttendanceDayViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AttendanceRecordsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AttendanceRecordsFeature): AppFeature
}
