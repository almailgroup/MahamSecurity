package solutions.maham.feature.attendance.records

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Spacing

@get:StringRes
internal val AttendanceStatusFilter.labelRes: Int
    get() = when (this) {
        AttendanceStatusFilter.ALL -> R.string.all
        AttendanceStatusFilter.ON_TIME -> R.string.on_time_guards
        AttendanceStatusFilter.LATE -> R.string.late_checkins
        AttendanceStatusFilter.ABSENT -> R.string.attendance_approval_absent
        AttendanceStatusFilter.LEAVE -> R.string.leave
    }

// The sheet shows one of these at a time: the form, or the list one of its fields picks from.
private enum class FilterPage { FORM, SITES, EMPLOYEES, STATUSES }

private enum class DateField { FROM, TO }

/**
 * The filter of the employees' attendance: site, employee, status and a range of days. Nothing
 * changes in the list before "Apply".
 */
@Composable
internal fun AttendanceFilterSheetView(
    sheet: AttendanceFilterSheet,
    formats: AttendanceFormats,
    actions: AttendanceFilterActions,
) {
    var page by rememberSaveable { mutableStateOf(FilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<DateField?>(null) }

    MahamBottomSheet(onDismiss = actions.onDismiss, scrollsContent = false) {
        when (page) {
            FilterPage.FORM -> FilterForm(
                sheet = sheet,
                formats = formats,
                actions = actions,
                onPick = { page = it },
                onPickDate = { pickingDate = it },
            )
            FilterPage.SITES -> OptionPage(
                title = stringResource(R.string.select_site),
                options = sheet.sites,
                label = { it.label },
                isSelected = { it.id == sheet.draft.site?.id },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = { site ->
                    actions.onChooseSite(site)
                    page = FilterPage.FORM
                },
                onBack = { page = FilterPage.FORM },
            )
            FilterPage.EMPLOYEES -> OptionPage(
                title = stringResource(R.string.select_employee),
                options = sheet.employees,
                label = { it.label },
                isSelected = { it.id == sheet.draft.employee?.id },
                emptyText = stringResource(R.string.no_employee_available),
                searchable = true,
                onPick = { employee ->
                    actions.onChooseEmployee(employee)
                    page = FilterPage.FORM
                },
                onBack = { page = FilterPage.FORM },
            )
            FilterPage.STATUSES -> {
                val labels = AttendanceStatusFilter.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.attendance_filter_status),
                    options = AttendanceStatusFilter.entries,
                    label = { labels.getValue(it) },
                    isSelected = { it == sheet.draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = { status ->
                        actions.onChooseStatus(status)
                        page = FilterPage.FORM
                    },
                    onBack = { page = FilterPage.FORM },
                )
            }
        }
    }

    when (pickingDate) {
        DateField.FROM -> DayPickerDialog(
            selected = sheet.draft.fromDate,
            earliest = sheet.earliestDay,
            latest = sheet.latestFromDay,
            onPick = { day ->
                actions.onChooseFromDate(day)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        DateField.TO -> DayPickerDialog(
            selected = sheet.draft.toDate,
            earliest = sheet.earliestToDay,
            latest = sheet.today,
            onPick = { day ->
                actions.onChooseToDate(day)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        null -> Unit
    }
}

@Composable
private fun FilterForm(
    sheet: AttendanceFilterSheet,
    formats: AttendanceFormats,
    actions: AttendanceFilterActions,
    onPick: (FilterPage) -> Unit,
    onPickDate: (DateField) -> Unit,
) {
    val draft = sheet.draft
    Column(
        modifier = Modifier
            .verticalScroll(rememberScrollState())
            .padding(horizontal = Spacing.normal),
        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Column {
            Text(
                text = stringResource(R.string.filter),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleLarge,
            )
            Text(
                text = "${stringResource(R.string.attendance)} ${stringResource(R.string.filter)}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        if (sheet.showsSite) {
            PickerField(
                label = stringResource(R.string.select_site),
                value = draft.site?.label,
                onClick = { onPick(FilterPage.SITES) },
                onClear = { actions.onChooseSite(null) },
            )
        }
        PickerField(
            label = stringResource(R.string.select_employee),
            value = draft.employee?.label,
            onClick = { onPick(FilterPage.EMPLOYEES) },
            onClear = { actions.onChooseEmployee(null) },
        )
        PickerField(
            label = stringResource(R.string.attendance_filter_status),
            value = stringResource(draft.status.labelRes),
            onClick = { onPick(FilterPage.STATUSES) },
            onClear = null,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            PickerField(
                label = stringResource(R.string.from_date),
                value = draft.fromDate?.let(formats::filterDay),
                onClick = { onPickDate(DateField.FROM) },
                onClear = { actions.onChooseFromDate(null) },
                modifier = Modifier.weight(1f),
                iconRes = R.drawable.ic_calendar,
            )
            PickerField(
                label = stringResource(R.string.to_date),
                value = draft.toDate?.let(formats::filterDay),
                onClick = { onPickDate(DateField.TO) },
                onClear = { actions.onChooseToDate(null) },
                modifier = Modifier.weight(1f),
                iconRes = R.drawable.ic_calendar,
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            if (sheet.canClear) {
                SecondaryButton(
                    text = stringResource(R.string.clear_filters),
                    onClick = actions.onClear,
                    modifier = Modifier.weight(1f),
                )
            }
            PrimaryButton(text = stringResource(R.string.apply), onClick = actions.onApply, modifier = Modifier.weight(1f))
        }
    }
}
