package solutions.maham.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.attendance.PunchNextStep
import solutions.maham.core.attendance.PunchRules
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.dashboard.PendingWork
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.home.AvailabilityOverview
import solutions.maham.core.home.AvailabilityState
import solutions.maham.core.home.HomeDashboard
import solutions.maham.core.home.matchIn
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.SosAlert
import solutions.maham.core.network.ApiException
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.notification.SelfieReminders
import solutions.maham.core.paging.Pager
import solutions.maham.core.realtime.ActiveSosAlerts
import solutions.maham.core.realtime.RealtimeSession
import solutions.maham.core.realtime.UnreadNotifications
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageAction
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.EditProfileRoute
import solutions.maham.navigation.SelfieVerificationRoute

/**
 * The home screen of every account type.
 *
 * A company, a company role and a site supervisor get the dashboard: counts, shortcuts and,
 * where allowed, who is available. A guard and a site supervisor get their attendance and
 * today's schedule. Everything is loaded again whenever the screen comes back to the front
 * ([refresh]) and when the user pulls down ([pullToRefresh]).
 *
 * The attendance card's button checks what stops a punch before the scanner opens
 * ([onAttendanceAction]); what stops it is said in the card with its next step ([PunchGate]).
 * Those who check in also see an unread selfie reminder of today, read from the first page of
 * notifications, as a card with a button that opens it. A dashboard also lists what waits for
 * the account ("Pending") and today's attendance figures ("Today"), from the summary that the
 * badges of the profile menu are drawn from.
 */
@HiltViewModel
class HomeViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val home: HomeRepository,
    private val availability: AvailabilityOverview,
    private val sosAlerts: ActiveSosAlerts,
    unread: UnreadNotifications,
    private val realtime: RealtimeSession,
    private val locator: DeviceLocator,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val time: TimeSource,
    private val gate: PunchGate,
    private val notifications: NotificationRepository,
    private val pendingCounts: PendingCounts,
) : ViewModel() {

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<HomeEvent>(Channel.BUFFERED)

    val events: Flow<HomeEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<HomeUiState> = combine(
        sessionManager.state,
        local,
        availability.state,
        sosAlerts.alerts,
        unread.count,
        ::describe,
    ).stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = describe(
            sessionManager.state.value,
            local.value,
            availability.state.value,
            sosAlerts.alerts.value,
            unread.count.value,
        ),
    )

    private var silentRefresh: Job? = null
    private var locating: Job? = null
    private var askedForLocation = false

    init {
        // A role whose permissions change while the screen is open may gain a section that
        // has never been loaded, such as the availability overview.
        viewModelScope.launch {
            sessionManager.state.map(Access::of).distinctUntilChanged().drop(1).collect { refresh() }
        }
        viewModelScope.launch { gate.blocker.collect { blocker -> local.update { it.copy(blocker = blocker) } } }
        // The same counts as the badges of the profile menu, which also refreshes them.
        viewModelScope.launch { pendingCounts.summary.collect { summary -> local.update { it.copy(summary = summary) } } }
    }

    /**
     * True once per session when the app has no location permission yet: the screen then asks
     * for it, as the Flutter app does when Home opens.
     */
    fun shouldAskForLocation(): Boolean {
        if (askedForLocation || locator.hasPermission()) return false
        askedForLocation = true
        return true
    }

    fun hasLocationPermission(): Boolean = locator.hasPermission()

    /** The user has answered the location question that Home asked. */
    fun onLocationPermissionAnswered() = locate()

    /** Loads everything again without a sign of it; failures leave what is shown. */
    fun refresh() {
        if (silentRefresh?.isActive == true) return
        silentRefresh = viewModelScope.launch { load(byUser = false) }
    }

    /** The user pulled down: also fetches the profile, and says what failed. */
    fun pullToRefresh() {
        var started = false
        local.update { current ->
            started = !current.isRefreshing
            current.copy(isRefreshing = true)
        }
        if (!started) return
        viewModelScope.launch {
            try {
                load(byUser = true)
            } finally {
                local.update { it.copy(isRefreshing = false) }
            }
        }
    }

    /** "Try Again" on the failed dashboard. */
    fun retry() {
        local.update { it.copy(dashboardError = null) }
        refresh()
    }

    fun showWorkforce(workforce: Workforce) {
        viewModelScope.launch { availability.load(workforce) }
    }

    /**
     * The SOS button, pressed with the location permission in place. A site supervisor may
     * always raise an alert, a guard only while checked in; the refusal offers the check-in.
     */
    fun onSosPressed() {
        locate()
        val type = sessionManager.state.value.user?.accountType
        if (type == AccountType.SITE_SUPERVISOR || local.value.attendance?.isCheckedIn == true) {
            eventChannel.trySend(HomeEvent.OpenSos)
        } else {
            messenger.show(
                uiText(R.string.sos_alert_message),
                MessageKind.ERROR,
                MessageAction(uiText(R.string.attendance_check_in), ::onAttendanceAction),
            )
        }
    }

    /**
     * The attendance card's "Check-in" or "Check-out". Makes the checks that need no answer of
     * the server, on what Home has loaded: what stops the punch is said in the card, otherwise
     * the scanner opens. The flow makes them again on fresh answers.
     */
    fun onAttendanceAction() {
        val now = local.value
        val status = now.attendance ?: AttendanceStatus()
        val blocker = PunchRules.blockerBeforeScan(
            user = sessionManager.state.value.user,
            status = status,
            running = now.runningSchedule,
            locationOn = locator.isLocationServiceOn(),
            now = time.now(),
        )
        if (blocker != null) {
            gate.block(blocker)
        } else {
            gate.clear()
            eventChannel.trySend(HomeEvent.StartAttendance(checkOut = status.isCheckedIn))
        }
    }

    /** The button next to what stopped the punch: the profile, or the location settings. */
    fun takeNextStep(step: PunchNextStep) {
        gate.clear()
        eventChannel.trySend(
            when (step) {
                PunchNextStep.EDIT_PROFILE -> HomeEvent.Open(EditProfileRoute)
                PunchNextStep.OPEN_LOCATION_SETTINGS -> HomeEvent.OpenLocationSettings
            },
        )
    }

    /**
     * "Capture Selfie" on the reminder's card: opens the reminder as its notification does and
     * marks it read, as a tap in the notification list does. The card goes either way; a
     * reminder the server still counts as unread comes back with the next load.
     */
    fun openSelfieReminder() {
        val reminder = local.value.selfieReminder ?: return
        local.update { it.copy(selfieReminder = null) }
        val destination = NotificationDestination.of(reminder, sessionManager.state.value.user?.accountType)
        if (destination is NotificationDestination.SelfieVerification) {
            eventChannel.trySend(
                HomeEvent.Open(
                    SelfieVerificationRoute(
                        attendanceId = destination.attendanceId,
                        selfieReminderId = destination.selfieReminderId,
                        isWarning = destination.isWarning,
                    ),
                ),
            )
        }
        val id = reminder.id?.takeIf { it.isNotEmpty() } ?: return
        viewModelScope.launch { attempt { notifications.markRead(id) } }
    }

    /** The SOS button was pressed and the user then refused the location permission. */
    fun onSosLocationDenied() {
        local.update { it.copy(showsLocationDenied = true) }
    }

    fun dismissLocationDenied() {
        local.update { it.copy(showsLocationDenied = false) }
    }

    private suspend fun load(byUser: Boolean) {
        realtime.ensureConnected()
        locate()
        if (byUser) sosAlerts.requestActiveAlerts()

        val failures = coroutineScope {
            val requests = buildList<Deferred<Throwable?>> {
                if (byUser) add(async { attempt { sessionManager.refreshProfile() } })
                // Read after the profile request has been started, not after it has answered:
                // what to load follows the account as it is known now.
                val access = Access.of(sessionManager.state.value)
                val type = access.accountType
                if (HomeDashboard.hasDashboard(type) && HomeDashboard.maySeeDashboard(access)) {
                    add(async { loadDashboard() })
                    add(
                        async {
                            // Says nothing on a failure: the counts are a shortcut, the menu has them too.
                            pendingCounts.refresh()
                            null
                        },
                    )
                    if (HomeDashboard.showsAvailability(access)) {
                        add(
                            async {
                                availability.load()
                                null
                            },
                        )
                    }
                }
                if (HomeDashboard.checksIn(type)) {
                    add(async { loadRunningSchedule() })
                    add(async { loadAttendance() })
                    add(async { loadShifts() })
                    add(async { loadSelfieReminder() })
                }
            }
            requests.awaitAll().filterNotNull()
        }
        // One message for the pull, however many of its requests failed.
        if (byUser) failures.firstOrNull()?.let(messenger::showError)
    }

    private suspend fun loadDashboard(): Throwable? {
        val failure = attempt {
            val data = home.dashboard()
            local.update { it.copy(dashboard = data, dashboardError = null) }
        }
        if (failure != null) local.update { if (it.dashboard == null) it.copy(dashboardError = failure) else it }
        return failure
    }

    private suspend fun loadRunningSchedule(): Throwable? = attempt {
        val running = home.runningSchedule()
        local.update { it.copy(runningSchedule = running) }
    }

    // Yesterday is asked for too: a night shift that began then is still the open check-in.
    private suspend fun loadAttendance(): Throwable? = attempt {
        val now = time.now()
        val zone = zone()
        val today = now.dayAt(zone)
        val days = home.attendance(fromDate = today.minusDays(1).toString(), toDate = today.toString())
        local.update { it.copy(attendance = AttendanceStatus.of(days, time.now(), zone)) }
    }

    private suspend fun loadShifts(): Throwable? {
        local.update { it.copy(shiftsLoading = true, shiftsError = null) }
        val today = time.now().dayAt(zone()).toString()
        val failure = attempt {
            val shifts = home.assignedShifts(fromDate = today, toDate = today)
            local.update { it.copy(shifts = shifts) }
        }
        local.update { it.copy(shiftsLoading = false, shiftsError = failure) }
        return failure
    }

    /**
     * The first page of notifications, for the selfie reminder's card. The card is a shortcut,
     * so a failure is not said: the bell still leads to the reminder.
     */
    private suspend fun loadSelfieReminder(): Throwable? {
        val session = sessionManager.state.value
        attempt {
            val page = notifications.list(page = 1, pageSize = Pager.DEFAULT_PAGE_SIZE)
            val reminder = SelfieReminders.pending(page, session.user?.accountType, time.now(), zone())
            local.update { it.copy(selfieReminder = reminder) }
        }
        return null
    }

    /** Runs [request] and returns what went wrong, or null. */
    private suspend fun attempt(request: suspend () -> Unit): Throwable? = try {
        request()
        null
    } catch (cancellation: CancellationException) {
        throw cancellation
    } catch (failure: Exception) {
        failure
    }

    private fun locate() {
        if (locating?.isActive == true) return
        locating = viewModelScope.launch {
            val place = locator.currentPlace()
            local.update { it.copy(address = place?.address?.fullAddress.orEmpty()) }
        }
    }

    private fun zone(): ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)

    private fun describe(
        session: SessionState,
        local: Local,
        availability: AvailabilityState,
        alerts: List<SosAlert>,
        unreadFromSocket: Int?,
    ): HomeUiState {
        val user = session.user
        val access = Access.of(session)
        val type = access.accountType
        return HomeUiState(
            name = user?.name.orEmpty(),
            imageUrl = mediaUrls.url(user?.profileImage),
            address = local.address,
            // Until the socket has spoken, the number that came with the profile stands in.
            unreadCount = unreadFromSocket ?: user?.notificationCount ?: 0,
            showsSosButton = HomeDashboard.checksIn(type),
            zone = CompanyTime.zoneOf(user),
            body = body(access, user?.id, local, availability, alerts),
            isRefreshing = local.isRefreshing,
            showsLocationDenied = local.showsLocationDenied,
        )
    }

    private fun body(access: Access, userId: String?, local: Local, availability: AvailabilityState, alerts: List<SosAlert>): HomeBody {
        val type = access.accountType
        val visibleAlerts = alerts.visibleTo(type)
        val attendance = AttendanceCardUi(
            status = local.attendance ?: AttendanceStatus(),
            isKnown = local.attendance != null,
            showsAction = local.runningSchedule != null,
            blocker = local.blocker,
        )
        val reminder = local.selfieReminder
            ?.takeIf { HomeDashboard.checksIn(type) }
            ?.let { SelfieReminderUi(it, type, userId) }
        return when {
            type == AccountType.GUARD -> HomeBody.Guard(
                sosAlerts = visibleAlerts,
                selfieReminder = reminder,
                attendance = attendance,
                shortcuts = HomeDashboard.GUARD_SHORTCUTS,
                schedule = todaySchedule(local),
            )
            !HomeDashboard.hasDashboard(type) -> HomeBody.Loading
            !HomeDashboard.maySeeDashboard(access) -> HomeBody.AccessDenied
            local.dashboard == null -> local.dashboardError?.let(HomeBody::Failed) ?: HomeBody.Loading
            else -> {
                val checksIn = HomeDashboard.checksIn(type)
                HomeBody.Dashboard(
                    sosAlerts = visibleAlerts,
                    selfieReminder = reminder,
                    attendance = attendance.takeIf { checksIn },
                    schedule = if (checksIn) runningSchedule(local) else null,
                    showsCeoWarning = type == AccountType.COMPANY && local.dashboard.isCeoAssigned == false,
                    sites = local.dashboard.takeIf { HomeDashboard.showsSiteCounts(type) }?.let { data ->
                        CountCardUi(total = data.sites?.totalSites ?: 0, today = data.sites?.todaySites ?: 0)
                    },
                    employees = CountCardUi(
                        total = local.dashboard.guard?.totalGuards ?: 0,
                        today = local.dashboard.guard?.todayGuards ?: 0,
                    ),
                    shortcuts = HomeDashboard.shortcuts(access),
                    availability = availability.takeIf { HomeDashboard.showsAvailability(access) },
                    pending = PendingWork.rows(access, local.summary),
                    today = PendingWork.today(access, local.summary),
                )
            }
        }
    }

    /** The guard's card: every schedule of today. */
    private fun todaySchedule(local: Local): ScheduleCardUi {
        val shifts = local.shifts
        return when {
            shifts == null && local.shiftsLoading -> ScheduleCardUi.Loading
            shifts == null && local.shiftsError is ApiException.NoConnection -> ScheduleCardUi.Offline
            shifts.isNullOrEmpty() -> ScheduleCardUi.Empty
            else -> ScheduleCardUi.Shifts(entries = shifts.map { it.toEntry() }, detailsId = shifts.first().id)
        }
    }

    /**
     * The site supervisor's card: only the schedule that is running now, with the shift times
     * of the matching entry of today's schedules when there is one.
     */
    private fun runningSchedule(local: Local): ScheduleCardUi {
        val running = local.runningSchedule?.takeIf(RunningSchedule::isRunning)
            ?: return if (local.shiftsLoading) ScheduleCardUi.Loading else ScheduleCardUi.Empty
        val shift = running.matchIn(local.shifts.orEmpty())
        val entry = ScheduleEntryUi(
            shiftName = shift?.shift?.shiftName?.trim().orEmpty(),
            startTime = shift?.shift?.startTime.orEmpty(),
            endTime = shift?.shift?.endTime.orEmpty(),
            period = if (shift?.shift == null) SchedulePeriod(running.fromDate, running.toDate) else null,
            siteName = (shift?.site?.name ?: running.site?.name).orEmpty(),
            address = (shift?.site?.address?.fullAddress ?: running.site?.address?.fullAddress).orEmpty(),
            location = shift?.site?.location ?: running.site?.location,
        )
        return ScheduleCardUi.Shifts(entries = listOf(entry), detailsId = shift?.id)
    }

    private fun AssignedShift.toEntry() = ScheduleEntryUi(
        shiftName = shift?.shiftName?.trim().orEmpty(),
        startTime = shift?.startTime.orEmpty(),
        endTime = shift?.endTime.orEmpty(),
        siteName = site?.name.orEmpty(),
        address = site?.address?.fullAddress.orEmpty(),
        location = site?.location,
    )

    private fun List<SosAlert>.visibleTo(type: AccountType?): List<SosAlertUi> {
        val senders = HomeDashboard.sosSenderTypes(type)
        return mapNotNull { alert ->
            val senderType = AccountType.entries.firstOrNull { it != AccountType.UNKNOWN && it.value == alert.sender?.userType }
            if (senders != null && senderType !in senders) return@mapNotNull null
            SosAlertUi(
                id = alert.id ?: return@mapNotNull null,
                senderName = alert.sender?.name?.trim()?.ifEmpty { null },
                senderImageUrl = mediaUrls.url(alert.sender?.profileImage?.trim()),
                role = alert.sender?.guardTypeTitle?.trim()?.ifEmpty { null },
                senderType = senderType,
                message = alert.message?.trim()?.ifEmpty { null },
                address = alert.address?.fullAddress?.trim()?.ifEmpty { null },
                raisedAt = alert.raisedAt,
            )
        }
    }

    /** What this screen has loaded itself, and the passing flags of its own. */
    private data class Local(
        val dashboard: DashboardData? = null,
        val dashboardError: Throwable? = null,
        val runningSchedule: RunningSchedule? = null,
        val attendance: AttendanceStatus? = null,
        val shifts: List<AssignedShift>? = null,
        val shiftsLoading: Boolean = true,
        val shiftsError: Throwable? = null,
        val address: String = "",
        val isRefreshing: Boolean = false,
        val showsLocationDenied: Boolean = false,
        val blocker: PunchBlocker? = null,
        val selfieReminder: AppNotification? = null,
        val summary: DashboardSummary? = null,
    )
}
