package solutions.maham.feature.home

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.dashboard.PendingKind
import solutions.maham.core.dashboard.PendingRow
import solutions.maham.core.dashboard.TodayCount
import solutions.maham.designsystem.component.ControlLabel
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MenuDivider
import solutions.maham.designsystem.component.MenuIcon
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.attendance.records.labelRes
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.ProfileUpdateRequestsRoute
import solutions.maham.navigation.SupportTicketsRoute

/** The manual entry list's `status` for a request that waits. */
private const val MANUAL_ENTRY_PENDING = 1

/**
 * Where a row of the "Pending" card leads: the list opened on what waits. Complaints and support
 * have several lists, so their rows open the hub, whose lines with a count open on what waits.
 */
internal val PendingKind.route: Any
    get() = when (this) {
        PendingKind.ATTENDANCE_APPROVAL -> AttendanceApprovalRoute(pending = true)
        PendingKind.MANUAL_ENTRY -> ManualEntryRoute(status = MANUAL_ENTRY_PENDING)
        PendingKind.LEAVE -> LeaveListRoute(pending = true)
        PendingKind.MISSED_SELFIE_ACTIONS -> MissedSelfieActionsRoute(pending = true)
        PendingKind.COMPLAINTS -> ComplaintRoute()
        PendingKind.SUPPORT -> SupportTicketsRoute
        PendingKind.PROFILE_UPDATE_REQUESTS -> ProfileUpdateRequestsRoute(pending = true)
        PendingKind.INCIDENT_REPORTS -> IncidentReportsRoute(pending = true)
    }

/** The row's name, the menu line's name. */
@get:StringRes
internal val PendingKind.labelRes: Int
    get() = when (this) {
        PendingKind.ATTENDANCE_APPROVAL -> R.string.attendance_approval
        PendingKind.MANUAL_ENTRY -> R.string.attendance_approval_manual_entry
        PendingKind.LEAVE -> R.string.leave
        PendingKind.MISSED_SELFIE_ACTIONS -> R.string.missed_selfie_actions
        PendingKind.COMPLAINTS -> R.string.complaints
        PendingKind.SUPPORT -> R.string.support
        PendingKind.PROFILE_UPDATE_REQUESTS -> R.string.profile_update_requests
        PendingKind.INCIDENT_REPORTS -> R.string.incident_reports
    }

/** The row's icon, the menu line's icon. */
@get:DrawableRes
internal val PendingKind.iconRes: Int
    get() = when (this) {
        PendingKind.ATTENDANCE_APPROVAL, PendingKind.MANUAL_ENTRY -> R.drawable.ic_calendar
        PendingKind.LEAVE -> R.drawable.ic_leave
        PendingKind.MISSED_SELFIE_ACTIONS -> R.drawable.ic_camera
        PendingKind.COMPLAINTS -> R.drawable.ic_info
        PendingKind.SUPPORT -> R.drawable.ic_support
        PendingKind.PROFILE_UPDATE_REQUESTS -> R.drawable.ic_profile
        PendingKind.INCIDENT_REPORTS -> R.drawable.ic_note
    }

/** A figure of the "Today" card opens Employee Attendance on today and that status. */
internal fun AttendanceStatusFilter.todayRoute(): Any = AttendanceRoute(todayStatus = name)

/**
 * "Pending": one row per kind of request that waits, with its count; a row opens the list on
 * what waits. Nothing is drawn while nothing waits.
 */
@Composable
internal fun PendingCard(rows: List<PendingRow>, onRow: (PendingRow) -> Unit, modifier: Modifier = Modifier) {
    if (rows.isEmpty()) return
    MahamCard(modifier = modifier.fillMaxWidth(), contentPadding = PaddingValues(vertical = Spacing.small)) {
        SectionHeader(title = stringResource(R.string.pending))
        rows.forEach { row ->
            MenuDivider()
            ListRow(
                title = stringResource(row.kind.labelRes),
                leading = { MenuIcon(row.kind.iconRes) },
                badgeCount = row.count,
                onClick = { onRow(row) },
            )
        }
    }
}

/**
 * "Today": how many are on time, late, absent and on leave today; a figure opens Employee
 * Attendance on today and that status.
 */
@Composable
internal fun TodayCard(counts: List<TodayCount>, onStatus: (AttendanceStatusFilter) -> Unit, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Text(
            text = stringResource(R.string.today),
            modifier = Modifier.padding(bottom = Spacing.medium).semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
        )
        TileRows(items = counts, columns = shortcutColumns()) { count ->
            TodayFigure(
                count = count,
                onClick = { onStatus(count.status) },
                modifier = Modifier.weight(1f).fillMaxHeight(),
            )
        }
    }
}

@Composable
private fun TodayFigure(count: TodayCount, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        modifier = modifier.defaultMinSize(minHeight = Sizes.listRowMinHeight),
        shape = MaterialTheme.shapes.medium,
        color = colors.surfaceContainerLow,
        contentColor = colors.onSurface,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = Spacing.small, vertical = Spacing.medium).wrapContentHeight(),
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(count.count.toString(), style = MaterialTheme.typography.headlineSmall)
            ControlLabel(text = stringResource(count.status.labelRes), style = MahamTheme.controlType.compact)
        }
    }
}
