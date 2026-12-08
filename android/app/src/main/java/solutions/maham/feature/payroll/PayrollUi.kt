package solutions.maham.feature.payroll

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.core.payroll.PayrollBankField
import solutions.maham.core.payroll.PayrollInput
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.payslips.monthName

/** "Employees" or "Site Supervisors". */
@Composable
internal fun workforceTitle(workforce: TaskWorkforce): String =
    stringResource(if (workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.site_supervisors else R.string.employees)

/** "Employee" or "Site Supervisor". */
@Composable
internal fun personTitle(workforce: TaskWorkforce): String =
    stringResource(if (workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.site_supervisor else R.string.employee)

/** An amount after "KWD", as the payroll screens write it in every language. */
@Composable
internal fun kwd(amount: String): String = "${stringResource(R.string.usd)} $amount"

@Composable
internal fun kwdRounded(value: Double?): String = kwd(PayrollAmountText.rounded(value))

/** "-" stands for a value the server did not send. */
internal fun String?.orDash(): String = this?.trim()?.takeIf { it.isNotEmpty() } ?: "-"

/** The employees and site supervisors tabs, with an optional count on each. */
@Composable
internal fun WorkforceTabs(
    selected: TaskWorkforce,
    onSelect: (TaskWorkforce) -> Unit,
    modifier: Modifier = Modifier,
    count: ((TaskWorkforce) -> Int)? = null,
) {
    SegmentedChoice(
        options = TaskWorkforce.entries,
        selected = selected,
        label = { workforceTitle(it) },
        onSelect = onSelect,
        modifier = modifier,
        trailing = count?.let { counter -> { workforce -> CountBadge(count = counter(workforce)) } },
    )
}

/** A person's picture, name and email, as the payroll cards start. */
@Composable
internal fun PayrollPersonHeader(name: String, email: String?, imageUrl: String?, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = name, imageUrl = imageUrl)
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(
                text = name.ifEmpty { "-" },
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
            )
            email?.takeIf { it.isNotBlank() }?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/** Dates of the payroll screens, in the app's language with Latin digits. */
internal class PayrollFormats(private val zone: ZoneId, private val locale: Locale) {
    private val cache = HashMap<String, DateTimeFormatter>()

    private fun pattern(pattern: String) = cache.getOrPut(pattern) { DateTimeFormatter.ofPattern(pattern, locale) }

    fun instant(instant: Instant?, pattern: String): String = instant?.at(zone)?.format(pattern(pattern)).orEmpty()

    fun day(day: LocalDate?, pattern: String): String = day?.format(pattern(pattern)).orEmpty()

    fun month(month: YearMonth, pattern: String): String = month.format(pattern(pattern))
}

@Composable
internal fun rememberPayrollFormats(zone: ZoneId): PayrollFormats {
    val locale = currentLocale
    return remember(zone, locale) { PayrollFormats(zone, locale) }
}

/** The name of a month, 1 to 12, from the app's translations. */
@Composable
internal fun monthTitle(month: Int): String = stringResource(monthName(month))

/**
 * Digits with one point and two decimals, as the wage and penalty amount fields take them; a
 * comma is read as the point.
 */
internal class DecimalInput(private val maxLength: Int? = null) : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val kept = PayrollInput.decimal(typed).let { if (maxLength != null) it.take(maxLength) else it }
        if (kept != typed) replace(0, length, kept)
    }
}

/** A bonus: up to five digits and two decimals; typing that breaks the pattern is refused. */
internal object BonusInput : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString().replace(',', '.')
        if (!PayrollInput.acceptsBonus(typed)) revertAllChanges() else if (typed != asCharSequence().toString()) replace(0, length, typed)
    }
}

/** What a field of the month's bank editor keeps of what was typed. */
internal class BankFieldInput(private val field: PayrollBankField) : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val kept = field.filter(typed)
        if (kept != typed) replace(0, length, kept)
    }
}

/** A bottom sheet with one list to pick from. */
@Composable
internal fun <T> OptionSheet(
    title: String,
    options: List<T>,
    label: (T) -> String,
    isSelected: (T) -> Boolean,
    onPick: (T) -> Unit,
    onDismiss: () -> Unit,
) {
    MahamBottomSheet(onDismiss = onDismiss, scrollsContent = false) {
        OptionPage(
            title = title,
            options = options,
            label = label,
            isSelected = isSelected,
            emptyText = stringResource(R.string.no_data_found),
            searchable = false,
            onPick = onPick,
            onBack = onDismiss,
        )
    }
}

/**
 * A month of a year to pick: the year from a list, then one of the months [monthsOf] offers
 * for it, as month chips.
 */
@Composable
internal fun MonthPickerSheet(
    title: String,
    years: List<Int>,
    initial: YearMonth,
    monthsOf: (Int) -> List<Int>,
    onPick: (YearMonth) -> Unit,
    onDismiss: () -> Unit,
) {
    var year by rememberSaveable { mutableIntStateOf(initial.year) }
    var pickingYear by rememberSaveable { mutableStateOf(false) }
    MahamBottomSheet(onDismiss = onDismiss, title = title.takeUnless { pickingYear }, scrollsContent = false) {
        if (pickingYear) {
            OptionPage(
                title = stringResource(R.string.select_year),
                options = years,
                label = Int::toString,
                isSelected = { it == year },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = {
                    year = it
                    pickingYear = false
                },
                onBack = { pickingYear = false },
            )
        } else {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal).padding(bottom = Spacing.large),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                PickerField(label = stringResource(R.string.year), value = year.toString(), onClick = { pickingYear = true }, onClear = null)
                Text(stringResource(R.string.month), style = MaterialTheme.typography.titleSmall)
                ChoiceChips {
                    monthsOf(year).forEach { month ->
                        ChoiceChip(
                            label = monthTitle(month),
                            selected = year == initial.year && month == initial.monthValue,
                            onClick = { onPick(YearMonth.of(year, month)) },
                            role = Role.RadioButton,
                        )
                    }
                }
            }
        }
    }
}
