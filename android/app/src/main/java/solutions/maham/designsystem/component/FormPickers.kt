package solutions.maham.designsystem.component

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DateRangePicker
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TimePicker
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberDateRangePickerState
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneOffset
import java.util.Locale
import solutions.maham.R
import solutions.maham.designsystem.message.MessageLayer
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** The share of the window a pick list fills, so the sheet keeps its height while the list is searched. */
private const val LIST_HEIGHT_FRACTION = 0.55f

/**
 * A field that is filled by picking: its label, the picked value, and a way to take the value
 * out again. Like a text field it is at least [Sizes.touchTarget] tall, and the whole field
 * opens the picker.
 *
 * @param onClear null for a field that always has a value.
 * @param error shown under the field in the error colour.
 * @param placeholder shown in place of an empty [value], such as what must be done first.
 * @param isOnlyOption [value] is the only option there is and was chosen by itself: the field
 *   reads as plain text and opens nothing, because a list of one is two taps for no choice.
 */
@Composable
fun PickerField(
    label: String,
    value: String?,
    onClick: () -> Unit,
    onClear: (() -> Unit)?,
    modifier: Modifier = Modifier,
    @DrawableRes iconRes: Int = R.drawable.ic_arrow_down,
    error: String? = null,
    placeholder: String? = null,
    isOnlyOption: Boolean = false,
) {
    val colors = MaterialTheme.colorScheme
    if (isOnlyOption && value != null) {
        FixedField(label = label, value = value, modifier = modifier, error = error)
        return
    }
    val outline = if (error != null) colors.error else colors.outline
    Column(modifier = modifier.then(errorAnchor(error != null))) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MaterialTheme.shapes.small)
                .border(BorderStroke(1.dp, outline), MaterialTheme.shapes.small)
                .clickable(role = Role.DropdownList, onClick = onClick)
                .heightIn(min = Sizes.touchTarget)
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
                } else if (placeholder != null) {
                    Text(text = placeholder, style = MaterialTheme.typography.bodyLarge, color = colors.onSurfaceVariant)
                }
            }
            if (value != null && onClear != null) {
                MahamIconButton(
                    icon = painterResource(R.drawable.ic_close_circle),
                    contentDescription = "${stringResource(R.string.clear)}: $label",
                    onClick = onClear,
                    tint = colors.onSurfaceVariant,
                )
            } else {
                Icon(
                    painter = painterResource(iconRes),
                    contentDescription = null,
                    modifier = Modifier.padding(end = Spacing.small).size(IconSizes.rowTrailing),
                    tint = colors.onSurfaceVariant,
                )
            }
        }
        if (error != null) {
            Text(
                text = error,
                modifier = Modifier.padding(start = Spacing.normal, top = Spacing.xSmall),
                style = MaterialTheme.typography.bodySmall,
                color = colors.error,
            )
        }
    }
}

/**
 * The only option of a [PickerField]: the field's shape with its label over the value, in full
 * colour, without the arrow, and opening nothing.
 */
@Composable
private fun FixedField(label: String, value: String, modifier: Modifier, error: String?) {
    val colors = MaterialTheme.colorScheme
    Column(modifier = modifier.then(errorAnchor(error != null))) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .border(BorderStroke(1.dp, if (error != null) colors.error else colors.outline), MaterialTheme.shapes.small)
                .heightIn(min = Sizes.touchTarget)
                .padding(horizontal = Spacing.medium, vertical = Spacing.small)
                .semantics(mergeDescendants = true) {},
            verticalArrangement = Arrangement.Center,
        ) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
            Text(text = value, style = MaterialTheme.typography.bodyLarge, color = colors.onSurface)
        }
        if (error != null) {
            Text(
                text = error,
                modifier = Modifier.padding(start = Spacing.normal, top = Spacing.xSmall),
                style = MaterialTheme.typography.bodySmall,
                color = colors.error,
            )
        }
    }
}

/**
 * The page of a sheet that lists the options of a [PickerField], with a back arrow to the form
 * and, when [searchable], a search field. Call it inside a [MahamBottomSheet] that does not
 * scroll its content; it adds its parts to the sheet's column.
 *
 * @param serverSearch the search field of a list the ViewModel searches on the server, such as
 *   with [onSearchSettled]; the page then shows [options] as they come instead of filtering them
 *   itself. Null for a list filtered here.
 * @param searching the server is being asked: a spinner takes the list's place and the search
 *   field stays, so the keyboard does not close.
 */
@Composable
fun <T> OptionPage(
    title: String,
    options: List<T>,
    label: (T) -> String,
    isSelected: (T) -> Boolean,
    emptyText: String,
    searchable: Boolean,
    onPick: (T) -> Unit,
    onBack: () -> Unit,
    serverSearch: TextFieldState? = null,
    searching: Boolean = false,
) {
    val localSearch = rememberTextFieldState()
    val search = serverSearch ?: localSearch
    val filtersHere = serverSearch == null
    val matches by remember(options, filtersHere) {
        derivedStateOf {
            val wanted = search.text.toString().trim().lowercase(Locale.ROOT)
            if (!filtersHere || wanted.isEmpty()) options else options.filter { label(it).lowercase(Locale.ROOT).contains(wanted) }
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
    if (searchable || serverSearch != null) {
        MahamTextField(
            state = search,
            label = stringResource(R.string.search),
            modifier = Modifier.padding(horizontal = Spacing.normal),
            leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        )
    }
    Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
        if (searching) {
            CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
        } else if (matches.isEmpty()) {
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
 *
 * @param initial the day shown chosen while nothing is [selected]; [latest] when null.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DayPickerDialog(
    selected: LocalDate?,
    earliest: LocalDate,
    latest: LocalDate,
    onPick: (LocalDate) -> Unit,
    onDismiss: () -> Unit,
    initial: LocalDate? = null,
) {
    // The picker counts days as midnights in UTC, whatever the zone of the phone.
    val state = rememberDatePickerState(
        initialSelectedDateMillis = (selected ?: initial ?: latest).toPickerMillis(),
        yearRange = earliest.year..latest.year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long): Boolean {
                val day = utcTimeMillis.toPickerDay()
                return !day.isBefore(earliest) && !day.isAfter(latest)
            }

            override fun isSelectableYear(year: Int): Boolean = year in earliest.year..latest.year
        },
    )
    CalendarDialog(
        onDismiss = onDismiss,
        onConfirm = { state.selectedDateMillis?.let { onPick(it.toPickerDay()) } },
        confirmEnabled = state.selectedDateMillis != null,
    ) {
        DatePicker(state = state, showModeToggle = false)
    }
}

/**
 * A calendar for a range of days from [earliest] to [latest]. A single day is a range of one.
 *
 * @param title shown above the chosen days, such as what the range will count.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DayRangePickerDialog(
    start: LocalDate?,
    end: LocalDate?,
    earliest: LocalDate,
    latest: LocalDate,
    onPick: (start: LocalDate, end: LocalDate) -> Unit,
    onDismiss: () -> Unit,
    title: String? = null,
) {
    val state = rememberDateRangePickerState(
        initialSelectedStartDateMillis = start?.toPickerMillis(),
        initialSelectedEndDateMillis = end?.toPickerMillis(),
        yearRange = earliest.year..latest.year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long): Boolean {
                val day = utcTimeMillis.toPickerDay()
                return !day.isBefore(earliest) && !day.isAfter(latest)
            }

            override fun isSelectableYear(year: Int): Boolean = year in earliest.year..latest.year
        },
    )
    CalendarDialog(
        onDismiss = onDismiss,
        onConfirm = {
            val first = state.selectedStartDateMillis?.toPickerDay() ?: return@CalendarDialog
            onPick(first, state.selectedEndDateMillis?.toPickerDay() ?: first)
        },
        confirmEnabled = state.selectedStartDateMillis != null,
    ) {
        if (title != null) {
            DateRangePicker(
                state = state,
                modifier = Modifier.weight(1f),
                title = {
                    Text(
                        text = title,
                        modifier = Modifier.padding(start = Spacing.xLarge, end = Spacing.medium, top = Spacing.normal),
                        style = MaterialTheme.typography.labelLarge,
                    )
                },
                showModeToggle = false,
            )
        } else {
            DateRangePicker(state = state, modifier = Modifier.weight(1f), showModeToggle = false)
        }
    }
}

/**
 * A clock for a time of day, in the 12- or 24-hour style the phone is set to.
 *
 * @param initial the time shown chosen at first; now on the phone's clock when null.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ClockPickerDialog(
    initial: LocalTime?,
    onPick: (LocalTime) -> Unit,
    onDismiss: () -> Unit,
) {
    val start = initial ?: LocalTime.now()
    val state = rememberTimePickerState(
        initialHour = start.hour,
        initialMinute = start.minute,
        is24Hour = android.text.format.DateFormat.is24HourFormat(LocalContext.current),
    )
    MahamDialog(
        title = stringResource(R.string.select_time),
        onDismissRequest = onDismiss,
        buttons = {
            PrimaryButton(text = stringResource(R.string.ok), onClick = { onPick(LocalTime.of(state.hour, state.minute)) })
            SecondaryButton(text = stringResource(R.string.cancel), onClick = onDismiss)
        },
    ) {
        TimePicker(state = state, modifier = Modifier.align(Alignment.CenterHorizontally))
    }
}

/**
 * The window of a calendar: the Material calendar at its own width, and "OK" and "Cancel"
 * stacked under it at full width. The calendar gives up height first on a short screen, so
 * the buttons stay in view.
 */
@Composable
private fun CalendarDialog(
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
    confirmEnabled: Boolean,
    content: @Composable ColumnScope.() -> Unit,
) {
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        MessageLayer()
        Surface(
            modifier = Modifier.requiredWidth(CalendarWidth).heightIn(max = CalendarMaxHeight),
            shape = MaterialTheme.shapes.large,
            color = MaterialTheme.colorScheme.surfaceContainerLow,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ) {
            Column {
                Column(modifier = Modifier.weight(1f, fill = false), content = content)
                StackedButtons(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge).padding(top = 0.dp)) {
                    PrimaryButton(text = stringResource(R.string.ok), onClick = onConfirm, enabled = confirmEnabled)
                    SecondaryButton(text = stringResource(R.string.cancel), onClick = onDismiss)
                }
            }
        }
    }
}

// The width the Material calendar is drawn for, and its height with the two buttons under it.
private val CalendarWidth = 360.dp
private val CalendarMaxHeight = 700.dp

/**
 * The filter button of a list's top bar: its icon and the word "Filter" where the bar has
 * room, with a dot while a filter is applied.
 */
@Composable
fun FilterButton(isApplied: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val applied = stringResource(R.string.active)
    TopBarAction(
        icon = painterResource(R.drawable.ic_filter),
        label = stringResource(R.string.filter),
        onClick = onClick,
        // The dot alone would tell a screen reader nothing.
        modifier = modifier.semantics { if (isApplied) stateDescription = applied },
        marked = isApplied,
    )
}

private fun LocalDate.toPickerMillis(): Long = atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()

private fun Long.toPickerDay(): LocalDate = Instant.ofEpochMilli(this).atZone(ZoneOffset.UTC).toLocalDate()
