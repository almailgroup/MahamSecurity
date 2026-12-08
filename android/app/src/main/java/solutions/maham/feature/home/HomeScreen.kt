package solutions.maham.feature.home

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.attendance.PunchNextStep
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.repository.Workforce
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.EmployeeAvailabilityRoute
import solutions.maham.navigation.ShiftDetailsRoute
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.navigation.SosRoute
import solutions.maham.platform.FusedDeviceLocator
import solutions.maham.platform.LocalPermissionPrompts
import solutions.maham.platform.openAppSettings
import solutions.maham.platform.openLocationSettings

/**
 * The Home tab.
 *
 * @param onOpen opens the screen of a route; one that is not built yet shows the shared
 *   "not available" screen.
 * @param onCheckInOrOut opens the check-in or check-out once the card's button has passed its
 *   checks; the argument is true for a check-out.
 */
@Composable
fun HomeScreen(
    viewModel: HomeViewModel,
    onOpenProfile: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpen: (route: Any) -> Unit,
    onCheckInOrOut: (checkOut: Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    // On opening, on coming back from a screen above or from another tab, and when the app
    // returns to the front.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.refresh() }

    val askForLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        viewModel.onLocationPermissionAnswered()
    }
    val permissionPrompts = LocalPermissionPrompts.current
    LaunchedEffect(viewModel) {
        // The notification question of the app start may still be on screen.
        permissionPrompts.awaitNoneOpen()
        if (viewModel.shouldAskForLocation()) askForLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
    }

    val askForLocationThenSos = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        if (answers.values.any { it }) viewModel.onSosPressed() else viewModel.onSosLocationDenied()
    }

    val context = LocalContext.current
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                HomeEvent.OpenSos -> onOpen(SosRoute)
                is HomeEvent.StartAttendance -> onCheckInOrOut(event.checkOut)
                is HomeEvent.Open -> onOpen(event.route)
                HomeEvent.OpenLocationSettings -> context.openLocationSettings()
            }
        }
    }

    HomeContent(
        state = state,
        onOpenProfile = onOpenProfile,
        onOpenNotifications = onOpenNotifications,
        onSos = {
            if (viewModel.hasLocationPermission()) {
                viewModel.onSosPressed()
            } else {
                askForLocationThenSos.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
            }
        },
        onRefresh = viewModel::pullToRefresh,
        onRetry = viewModel::retry,
        onOpen = onOpen,
        onAttendanceAction = viewModel::onAttendanceAction,
        onNextStep = viewModel::takeNextStep,
        onSelfieReminder = viewModel::openSelfieReminder,
        onWorkforce = viewModel::showWorkforce,
        modifier = modifier,
    )

    if (state.showsLocationDenied) {
        ConfirmationDialog(
            title = stringResource(R.string.permission_denied_modal_title),
            message = stringResource(R.string.permission_denied_description, stringResource(R.string.location)),
            confirmLabel = stringResource(R.string.open_settings),
            onConfirm = {
                viewModel.dismissLocationDenied()
                context.openAppSettings()
            },
            onDismiss = viewModel::dismissLocationDenied,
        )
    }
}

@Composable
internal fun HomeContent(
    state: HomeUiState,
    onOpenProfile: () -> Unit,
    onOpenNotifications: () -> Unit,
    onSos: () -> Unit,
    onRefresh: () -> Unit,
    onRetry: () -> Unit,
    onOpen: (route: Any) -> Unit,
    onAttendanceAction: () -> Unit,
    onNextStep: (PunchNextStep) -> Unit,
    onSelfieReminder: () -> Unit,
    onWorkforce: (Workforce) -> Unit,
    modifier: Modifier = Modifier,
) {
    Scaffold(
        modifier = modifier,
        topBar = {
            Column {
                HomeTopBar(state, onOpenProfile, onOpenNotifications)
                // Under the bar rather than in the list, so that it is there whatever the
                // dashboard shows, even while it loads or after it failed.
                if (state.showsSosButton) SosButton(onSos)
            }
        },
        containerColor = MaterialTheme.colorScheme.background,
        contentColor = MaterialTheme.colorScheme.onBackground,
    ) { padding ->
        RefreshBox(
            isRefreshing = state.isRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
        ) {
            when (val body = state.body) {
                HomeBody.Loading -> LoadingState()
                is HomeBody.Failed -> ErrorState(error = body.error, onRetry = onRetry)
                HomeBody.AccessDenied -> EmptyState(
                    title = stringResource(R.string.sorry_you_dont_have_permission_to_view_the_dashboard),
                    icon = painterResource(R.drawable.ic_info),
                )
                is HomeBody.Dashboard -> HomeSections {
                    if (body.sosAlerts.isNotEmpty()) SosAlerts(body.sosAlerts, state.zone, onAlert = { onOpen(it.route) })
                    if (body.selfieReminder != null) SelfieReminderCard(body.selfieReminder, state.zone, onCapture = onSelfieReminder)
                    if (body.attendance != null) {
                        AttendanceCard(
                            attendance = body.attendance,
                            zone = state.zone,
                            onDetails = { onOpen(AttendanceInfoRoute(attendanceId = it)) },
                            onAction = onAttendanceAction,
                            onNextStep = onNextStep,
                        )
                    }
                    // A site supervisor reads what waits right under the attendance; the company under its counts.
                    if (body.attendance != null) DashboardWork(body, onOpen)
                    if (body.schedule != null) {
                        ScheduleCard(body.schedule, state.zone, onDetails = { onOpen(ShiftDetailsRoute(it)) })
                    }
                    if (body.showsCeoWarning) CeoRoleWarning()
                    if (body.sites != null) {
                        CountCard(
                            count = body.sites,
                            title = stringResource(R.string.total_sites),
                            todayTitle = stringResource(R.string.today_sites),
                            icon = R.drawable.ic_site,
                        )
                    }
                    CountCard(
                        count = body.employees,
                        title = stringResource(R.string.total_employees).onOneLine(),
                        todayTitle = stringResource(R.string.today_employees),
                        icon = R.drawable.ic_multi_person,
                    )
                    if (body.attendance == null) DashboardWork(body, onOpen)
                    if (body.shortcuts.isNotEmpty()) {
                        ShortcutGrid(shortcuts = body.shortcuts, onShortcut = { onOpen(it.route) })
                    }
                    if (body.availability != null) {
                        AvailabilitySection(
                            state = body.availability,
                            onWorkforce = onWorkforce,
                            onViewMore = { workforce ->
                                onOpen(EmployeeAvailabilityRoute(siteSupervisors = workforce == Workforce.SITE_SUPERVISORS))
                            },
                        )
                    }
                }
                is HomeBody.Guard -> HomeSections {
                    if (body.sosAlerts.isNotEmpty()) SosAlerts(body.sosAlerts, state.zone, onAlert = { onOpen(it.route) })
                    if (body.selfieReminder != null) SelfieReminderCard(body.selfieReminder, state.zone, onCapture = onSelfieReminder)
                    AttendanceCard(
                        attendance = body.attendance,
                        zone = state.zone,
                        onDetails = { onOpen(AttendanceInfoRoute(attendanceId = it)) },
                        onAction = onAttendanceAction,
                        onNextStep = onNextStep,
                    )
                    // Today's shift right under the attendance, as on the site supervisor's Home:
                    // a guard reads it at every start of a shift.
                    ScheduleCard(body.schedule, state.zone, onDetails = { onOpen(ShiftDetailsRoute(it)) })
                    GuardShortcuts(shortcuts = body.shortcuts, onShortcut = { shortcut -> onOpen(shortcut.route) })
                }
            }
        }
    }
}

/** The "Pending" card and the "Today" figures of a dashboard. */
@Composable
private fun DashboardWork(body: HomeBody.Dashboard, onOpen: (route: Any) -> Unit) {
    PendingCard(rows = body.pending, onRow = { onOpen(it.kind.route) })
    if (body.today != null) TodayCard(counts = body.today, onStatus = { onOpen(it.todayRoute()) })
}

private val SosAlertUi.route: Any
    get() = SosAlertDetailsRoute(id)

/** The scrolling column of the home screen, kept to a readable width on a tablet. */
@Composable
private fun HomeSections(content: @Composable () -> Unit) {
    Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        Column(
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.large),
        ) {
            content()
        }
    }
}

/**
 * The SOS button of those who check in: a key action across the width, in the destructive red,
 * with its icon and its word. It opens the SOS screen, where the alert is sent.
 */
@Composable
private fun SosButton(onSos: () -> Unit) {
    val label = stringResource(R.string.sos)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
            .padding(horizontal = Spacing.normal)
            .padding(bottom = Spacing.small),
    ) {
        KeyActionButton(
            text = label,
            icon = painterResource(R.drawable.ic_sos),
            onClick = onSos,
            modifier = Modifier.semantics { contentDescription = label },
            destructive = true,
        )
    }
}

/**
 * The bar of the Home tab: who is signed in and where the phone is, the way into the profile
 * menu and the notifications with their unread count. The avatar and the name are one button
 * into the profile menu, so a tap on either opens it.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HomeTopBar(
    state: HomeUiState,
    onOpenProfile: () -> Unit,
    onOpenNotifications: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val profileLabel = stringResource(R.string.user_profile)
    // The bar holds two lines; at large text sizes they need more than its usual height.
    val height = maxOf(TopAppBarDefaults.TopAppBarExpandedHeight, with(LocalDensity.current) { TWO_LINES.toDp() })
    TopAppBar(
        title = {
            Row(
                modifier = Modifier
                    .padding(end = Spacing.small)
                    .heightIn(min = Sizes.touchTarget)
                    .clip(MaterialTheme.shapes.small)
                    .clickable(role = Role.Button, onClick = onOpenProfile)
                    .semantics { contentDescription = profileLabel }
                    .padding(end = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Avatar(name = null, imageUrl = state.imageUrl)
                Column(modifier = Modifier.weight(1f, fill = false)) {
                    Text(
                        text = state.name,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (state.address.isNotEmpty()) {
                        Text(
                            text = state.address,
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        },
        actions = {
            NotificationBell(unreadCount = state.unreadCount, onClick = onOpenNotifications)
        },
        expandedHeight = height,
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = colors.surface,
            titleContentColor = colors.onSurface,
            actionIconContentColor = colors.onSurface,
        ),
    )
}

private val TWO_LINES = 48.sp

/** The bell, with the unread count on it. The name and the address need the rest of the bar, so it has no word. */
@Composable
private fun NotificationBell(unreadCount: Int, onClick: () -> Unit) {
    Box(contentAlignment = Alignment.TopEnd) {
        MahamIconButton(
            icon = painterResource(R.drawable.ic_bell),
            contentDescription = stringResource(R.string.notification_screen_title),
            onClick = onClick,
        )
        CountBadge(count = unreadCount, modifier = Modifier.padding(top = Spacing.xSmall, end = Spacing.xSmall))
    }
}

/** The label of a guard's button as the screen shows it, on one line. */
@Composable
internal fun GuardShortcut.label(): String = stringResource(labelRes).onOneLine()
