package solutions.maham.feature.attendance.records

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.designsystem.component.BackButton
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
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

/** The share of the window a pick list fills, so the sheet keeps its height while the list is searched. */
private const val LIST_HEIGHT_FRACTION = 0.55f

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

/**
 * A field that is filled by picking: its label, the picked value, and a way to take the value
 * out again.
 *
 * @param onClear null for a field that always has a value.
 */
@Composable
private fun PickerField(
    label: String,
    value: String?,
    onClick: () -> Unit,
    onClear: (() -> Unit)?,
    modifier: Modifier = Modifier,
    iconRes: Int = R.drawable.ic_arrow_down,
) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.small)
            .border(BorderStroke(1.dp, colors.outline), MaterialTheme.shapes.small)
            .clickable(role = Role.DropdownList, onClick = onClick)
            .heightIn(min = 56.dp)
            .padding(start = Spacing.medium, end = Spacing.xSmall),
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f).padding(vertical = Spacing.small).semantics(mergeDescendants = true) {}) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
            if (value != null) {
                Text(
                    text = value,
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (value != null && onClear != null) {
            IconButton(onClick = onClear) {
                Icon(
                    painter = painterResource(R.drawable.ic_close_circle),
                    contentDescription = "${stringResource(R.string.clear)}: $label",
                    tint = colors.onSurfaceVariant,
                )
            }
        } else {
            Icon(
                painter = painterResource(iconRes),
                contentDescription = null,
                modifier = Modifier.padding(end = Spacing.small).size(20.dp),
                tint = colors.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun <T> OptionPage(
    title: String,
    options: List<T>,
    label: (T) -> String,
    isSelected: (T) -> Boolean,
    emptyText: String,
    searchable: Boolean,
    onPick: (T) -> Unit,
    onBack: () -> Unit,
) {
    val search = rememberTextFieldState()
    val matches by remember(options) {
        derivedStateOf {
            val wanted = search.text.toString().trim().lowercase(Locale.ROOT)
            if (wanted.isEmpty()) options else options.filter { label(it).lowercase(Locale.ROOT).contains(wanted) }
        }
    }
    val listHeight = with(LocalDensity.current) {
        (LocalWindowInfo.current.containerSize.height * LIST_HEIGHT_FRACTION).toDp()
    }

    Row(verticalAlignment = Alignment.CenterVertically) {
        BackButton(onClick = onBack)
        Text(
            text = title,
            modifier = Modifier.weight(1f).semantics { heading() },
            style = MaterialTheme.typography.titleLarge,
        )
    }
    if (searchable) {
        MahamTextField(
            state = search,
            label = stringResource(R.string.search),
            modifier = Modifier.padding(horizontal = Spacing.normal),
            leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        )
    }
    Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
        if (matches.isEmpty()) {
            EmptyState(title = emptyText, icon = painterResource(R.drawable.ic_search))
        } else {
            LazyColumn(modifier = Modifier.selectableGroup()) {
                items(matches) { option ->
                    ChoiceRow(label = label(option), selected = isSelected(option), onClick = { onPick(option) })
                }
            }
        }
    }
}

/**
 * A calendar that offers the days from [earliest] to [latest].
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DayPickerDialog(
    selected: LocalDate?,
    earliest: LocalDate,
    latest: LocalDate,
    onPick: (LocalDate) -> Unit,
    onDismiss: () -> Unit,
) {
    // The picker counts days as midnights in UTC, whatever the zone of the phone.
    val state = rememberDatePickerState(
        initialSelectedDateMillis = (selected ?: latest).toPickerMillis(),
        yearRange = earliest.year..latest.year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long): Boolean {
                val day = utcTimeMillis.toPickerDay()
                return !day.isBefore(earliest) && !day.isAfter(latest)
            }

            override fun isSelectableYear(year: Int): Boolean = year in earliest.year..latest.year
        },
    )
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            MahamTextButton(
                text = stringResource(R.string.ok),
                onClick = { state.selectedDateMillis?.let { onPick(it.toPickerDay()) } },
                enabled = state.selectedDateMillis != null,
            )
        },
        dismissButton = { MahamTextButton(text = stringResource(R.string.cancel), onClick = onDismiss) },
    ) {
        DatePicker(state = state, showModeToggle = false)
    }
}

private fun LocalDate.toPickerMillis(): Long = atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()

private fun Long.toPickerDay(): LocalDate = Instant.ofEpochMilli(this).atZone(ZoneOffset.UTC).toLocalDate()

