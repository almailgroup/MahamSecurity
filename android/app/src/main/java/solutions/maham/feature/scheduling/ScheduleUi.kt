package solutions.maham.feature.scheduling

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.PeriodChangeError
import solutions.maham.core.scheduling.ScheduleChoice
import solutions.maham.core.scheduling.ScheduleRules
import solutions.maham.core.scheduling.ScheduleStatusFilter
import solutions.maham.core.shifting.ShiftHoursText
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.theme.Spacing

/** The share of the window a checklist fills, so the sheet keeps its height while it is searched. */
private const val CHECKLIST_HEIGHT_FRACTION = 0.5f

/** How the schedule screens write a day: `dd-MM-yyyy`, as the Flutter date fields do. */
internal class ScheduleFormats(locale: Locale) {
    private val day = DateTimeFormatter.ofPattern("dd-MM-yyyy", locale)

    fun day(date: LocalDate): String = date.format(day)
}

/** The words of an assignee type, in the singular of the form and in the plural of the tabs. */
@get:StringRes
internal val Workforce.singularRes: Int
    get() = when (this) {
        Workforce.EMPLOYEES -> R.string.employee
        Workforce.SITE_SUPERVISORS -> R.string.site_supervisor
    }

@get:StringRes
internal val Workforce.pluralRes: Int
    get() = when (this) {
        Workforce.EMPLOYEES -> R.string.employees
        Workforce.SITE_SUPERVISORS -> R.string.site_supervisors
    }

/** "Select Employee" or "Select Site Supervisor". */
@get:StringRes
internal val Workforce.selectRes: Int
    get() = when (this) {
        Workforce.EMPLOYEES -> R.string.select_employee
        Workforce.SITE_SUPERVISORS -> R.string.select_site_supervisor
    }

/** The empty text of a picker of people of this kind. */
@get:StringRes
internal val Workforce.noneRes: Int
    get() = when (this) {
        Workforce.EMPLOYEES -> R.string.no_employee_available
        Workforce.SITE_SUPERVISORS -> R.string.no_site_supervisor_list_found
    }

@get:StringRes
internal val ScheduleStatusFilter.labelRes: Int
    get() = when (this) {
        ScheduleStatusFilter.ALL -> R.string.all
        ScheduleStatusFilter.ACTIVE -> R.string.active
        ScheduleStatusFilter.CANCELLED -> R.string.cancelled
    }

/** The Flutter sheet's words for each refusal of "Change Period". */
@get:StringRes
internal val PeriodChangeError.messageRes: Int
    get() = when (this) {
        PeriodChangeError.SELECT_SITE -> R.string.please_select_site
        PeriodChangeError.SELECT_EMPLOYEE -> R.string.select_employee
        PeriodChangeError.SELECT_SITE_SUPERVISOR -> R.string.please_select_site_supervisor
        PeriodChangeError.FROM_DATE_REQUIRED -> R.string.from_date_required
        PeriodChangeError.PAST_PERIOD -> R.string.cannot_change_past_period
        PeriodChangeError.OUTSIDE_SCHEDULE -> R.string.period_must_be_within_schedule
        PeriodChangeError.TO_DATE_REQUIRED -> R.string.to_date_required
        PeriodChangeError.FROM_AFTER_TO -> R.string.from_date_must_be_before_to_date
        PeriodChangeError.SELECT_SHIFT -> R.string.select_shift
        PeriodChangeError.SELECT_SHIFT_NAME -> R.string.select_shift_name
        PeriodChangeError.SELECT_START_TIME -> R.string.select_start_time
        PeriodChangeError.SELECT_END_TIME -> R.string.select_end_time
        PeriodChangeError.SAME_TIMES -> R.string.from_and_to_time_cannot_be_the_same
        PeriodChangeError.SELECT_SCHEDULE -> R.string.select_schedule
        PeriodChangeError.PAST_TIME -> R.string.cannot_change_to_past_time
    }

/**
 * The shifts of a picker with their hours, `Morning (08:00 AM - 04:00 PM)`; two that read the
 * same get ` (1)`, ` (2)`, as in the Flutter sheet.
 */
internal fun uniqueShiftLabels(shifts: List<ScheduleShiftOption>, locale: Locale): List<Pair<ScheduleShiftOption, String>> {
    val labels = ScheduleRules.uniqueLabels(shifts.map { ScheduleChoice(it.id, ShiftHoursText.label(it.name, it.startTime, it.endTime, locale)) })
    return shifts.zip(labels) { shift, choice -> shift to choice.label }
}

/** A small heading inside a card or a form. */
@Composable
internal fun SectionHeading(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        modifier = modifier.semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

/**
 * A sheet of rows to tick, any number of them, searched by their words. Each tick is kept at
 * once; "OK" closes the sheet.
 */
@Composable
internal fun <T> ChecklistSheet(
    title: String,
    options: List<T>,
    label: (T) -> String,
    key: (T) -> String,
    isChecked: (T) -> Boolean,
    emptyText: String,
    onToggle: (T) -> Unit,
    onDismiss: () -> Unit,
) {
    val search = rememberTextFieldState()
    val matches by remember(options) {
        derivedStateOf {
            val wanted = search.text.toString().trim().lowercase(Locale.ROOT)
            if (wanted.isEmpty()) options else options.filter { label(it).lowercase(Locale.ROOT).contains(wanted) }
        }
    }
    val listHeight = with(LocalDensity.current) { (LocalWindowInfo.current.containerSize.height * CHECKLIST_HEIGHT_FRACTION).toDp() }
    MahamBottomSheet(onDismiss = onDismiss, title = title, scrollsContent = false) {
        MahamTextField(
            state = search,
            label = stringResource(R.string.search),
            modifier = Modifier.padding(horizontal = Spacing.normal),
            leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        )
        Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
            if (matches.isEmpty()) {
                EmptyState(title = emptyText, icon = painterResource(R.drawable.ic_search))
            } else {
                LazyColumn {
                    items(matches, key = key) { option ->
                        CheckboxRow(label = label(option), checked = isChecked(option), onCheckedChange = { onToggle(option) })
                    }
                }
            }
        }
        Row(modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal), verticalAlignment = Alignment.CenterVertically) {
            PrimaryButton(
                text = stringResource(R.string.ok),
                onClick = onDismiss,
                modifier = Modifier.weight(1f).padding(top = Spacing.small),
                leadingIcon = painterResource(R.drawable.ic_tick),
            )
        }
    }
}

/** A phone number keeps its left-to-right order inside right-to-left text, where "+965 5555" would read "5555 965+". */
internal fun String.leftToRight(): String = "\u2066$this\u2069"
