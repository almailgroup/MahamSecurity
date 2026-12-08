package solutions.maham.feature.attendance.records

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openMapAt

/** The attendance of the employees and site supervisors. */
@Composable
fun EmployeeAttendanceScreen(
    viewModel: EmployeeAttendanceViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onOpenDay: (attendanceId: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is EmployeeAttendanceEvent.OpenDay -> onOpenDay(event.attendanceId)
            }
        }
    }

    EmployeeAttendanceContent(
        state = state,
        mediaUrl = viewModel::mediaUrl,
        onBack = onBack,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        onSelectWorkforce = viewModel::selectWorkforce,
        onOpenDay = viewModel::open,
        onExport = viewModel::export,
        onOpenMap = { latitude, longitude ->
            if (!context.openMapAt(latitude, longitude)) messenger.show(uiText(R.string.attendance_map_unavailable))
        },
        filterActions = AttendanceFilterActions(
            onOpen = viewModel::openFilter,
            onDismiss = viewModel::dismissFilter,
            onChooseSite = viewModel::chooseSite,
            onChooseEmployee = viewModel::chooseEmployee,
            onChooseStatus = viewModel::chooseStatus,
            onChooseFromDate = viewModel::chooseFromDate,
            onChooseToDate = viewModel::chooseToDate,
            onApply = viewModel::applyFilter,
            onClear = viewModel::clearFilter,
        ),
    )
}

/** What the filter button and its sheet can do. */
internal class AttendanceFilterActions(
    val onOpen: () -> Unit = {},
    val onDismiss: () -> Unit = {},
    val onChooseSite: (SiteOption?) -> Unit = {},
    val onChooseEmployee: (EmployeeOption?) -> Unit = {},
    val onChooseStatus: (AttendanceStatusFilter) -> Unit = {},
    val onChooseFromDate: (LocalDate?) -> Unit = {},
    val onChooseToDate: (LocalDate?) -> Unit = {},
    val onApply: () -> Unit = {},
    val onClear: () -> Unit = {},
)

// What a card of the list has opened: the places of the day, or its selfie reminders.
private enum class CardView { PLACES, REMINDERS }

@Composable
internal fun EmployeeAttendanceContent(
    state: EmployeeAttendanceUiState,
    mediaUrl: (String?) -> String?,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    onSelectWorkforce: (AttendanceWorkforce) -> Unit,
    onOpenDay: (DailyAttendance) -> Unit,
    onExport: (ExportFormat) -> Unit,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
    filterActions: AttendanceFilterActions,
    modifier: Modifier = Modifier,
) {
    val formats = rememberAttendanceFormats(state.zone)
    var shownDayId by rememberSaveable { mutableStateOf<String?>(null) }
    var shownView by rememberSaveable { mutableStateOf(CardView.PLACES) }
    val title = if (state.employeesOnly) {
        "${stringResource(R.string.employee)} ${stringResource(R.string.attendance)}"
    } else {
        stringResource(R.string.attendance)
    }

    MahamScreen(
        title = title,
        modifier = modifier,
        onBack = onBack,
        actions = {
            if (state.canView) {
                ExportMenuButton(isExporting = state.isExporting, onExport = onExport)
                FilterButton(isApplied = state.isFilterApplied, onClick = filterActions.onOpen)
            }
        },
    ) { padding ->
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            if (state.showsWorkforceTabs) {
                WorkforceSwitch(selected = state.workforce, onSelect = onSelectWorkforce)
            }
            state.appliedStatus?.let { status ->
                AppliedFilterBar(
                    label = stringResource(status.labelRes),
                    onClear = filterActions.onClear,
                    modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                )
            }
            PaginatedList(
                list = state.list,
                onRefresh = onRefresh,
                onLoadMore = onLoadMore,
                onRetry = onRetry,
                modifier = Modifier.fillMaxSize(),
                key = { day -> day.id ?: day.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = filterActions.onClear.takeIf { state.isFilterApplied },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_attendance_list_found),
                        icon = painterResource(R.drawable.ic_calendar),
                    )
                },
            ) { day ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    AttendanceDayCard(
                        day = day,
                        formats = formats,
                        imageUrl = mediaUrl(day.guard?.profileImage),
                        isDetail = false,
                        onShowPlaces = {
                            shownDayId = day.id
                            shownView = CardView.PLACES
                        },
                        onShowReminders = {
                            shownDayId = day.id
                            shownView = CardView.REMINDERS
                        },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                        onClick = { onOpenDay(day) },
                    )
                }
            }
        }
    }

    state.filterSheet?.let { sheet -> AttendanceFilterSheetView(sheet = sheet, formats = formats, actions = filterActions) }

    val shownDay = state.list.items.firstOrNull { it.id != null && it.id == shownDayId } ?: return
    when (shownView) {
        CardView.PLACES -> PunchPlacesSheet(
            personName = shownDay.guard?.name,
            day = shownDay,
            formats = formats,
            onOpenMap = onOpenMap,
            onDismiss = { shownDayId = null },
        )
        CardView.REMINDERS -> SelfieRemindersSheet(
            reminders = shownDay.selfieReminders,
            formats = formats,
            mediaUrl = mediaUrl,
            onDismiss = { shownDayId = null },
        )
    }
}

@Composable
private fun WorkforceSwitch(selected: AttendanceWorkforce, onSelect: (AttendanceWorkforce) -> Unit) {
    SegmentedChoice(
        options = AttendanceWorkforce.entries,
        selected = selected,
        label = { workforce ->
            stringResource(if (workforce == AttendanceWorkforce.EMPLOYEES) R.string.employees else R.string.site_supervisors)
        },
        onSelect = onSelect,
        modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
    )
}
