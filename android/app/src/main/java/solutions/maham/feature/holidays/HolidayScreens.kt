package solutions.maham.feature.holidays

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.holiday.HolidayRules
import solutions.maham.core.model.Holiday
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.requiredLabel

/** "Holiday List". */
@Composable
internal fun HolidayListScreen(viewModel: HolidayListViewModel, onBack: () -> Unit, onOpenForm: (List<String>) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is HolidayListEvent.OpenForm -> openForm(event.takenDays)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.holiday_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canChange) AddButtonBar(text = stringResource(R.string.add_holiday), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        val locale = currentLocale
        val formats = remember(locale) { HolidayFormats(locale) }
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = area,
            key = { holiday -> holiday.id ?: holiday.hashCode() },
            contentPadding = PaddingValues(Spacing.normal),
            itemSpacing = Spacing.normal,
            empty = {
                EmptyState(
                    title = stringResource(R.string.no_holiday_list_found),
                    icon = painterResource(R.drawable.ic_calendar),
                )
            },
        ) { holiday ->
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                HolidayCard(
                    holiday = holiday,
                    day = holiday.date?.dayAt(state.zone),
                    formats = formats,
                    canDelete = state.canChange && holiday.id != null,
                    busy = state.busyHolidayId == holiday.id,
                    onDelete = { viewModel.askDelete(holiday) },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
        }
    }
    state.question?.let {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmDelete,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = state.busyHolidayId != null,
        )
    }
}

/**
 * How a holiday's day is written: the month and weekday in the app's language, the numbers in
 * Western digits as the Flutter card shows them.
 */
internal class HolidayFormats(locale: Locale) {
    private val month = DateTimeFormatter.ofPattern("MMM", locale)
    private val weekday = DateTimeFormatter.ofPattern("EEEE", locale)

    fun month(day: LocalDate): String = day.format(month)

    fun weekday(day: LocalDate): String = day.format(weekday)
}

/** One holiday: a calendar leaf with the month and day, the title, the date and the weekday. */
@Composable
private fun HolidayCard(
    holiday: Holiday,
    day: LocalDate?,
    formats: HolidayFormats,
    canDelete: Boolean,
    busy: Boolean,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                if (day != null) CalendarLeaf(month = formats.month(day), dayOfMonth = day.dayOfMonth.toString())
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(holiday.title?.trim().orEmpty().ifEmpty { "-" }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    if (day != null) {
                        IconLine(text = day.toString())
                        IconLine(text = formats.weekday(day))
                    }
                }
            }
            // Delete stands apart in the error colour; it asks first.
            if (canDelete) {
                SecondaryButton(
                    text = stringResource(R.string.delete),
                    onClick = onDelete,
                    enabled = !busy,
                    loading = busy,
                    destructive = true,
                    leadingIcon = painterResource(R.drawable.ic_delete),
                    modifier = Modifier.fillMaxWidth(),
                    size = ButtonSize.COMPACT,
                )
            }
        }
    }
}

/** The month on a coloured band with the day of the month under it, as on a desk calendar. */
@Composable
private fun CalendarLeaf(month: String, dayOfMonth: String) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .widthIn(min = 64.dp)
            .border(1.dp, colors.primary, MaterialTheme.shapes.small)
            .clearAndSetSemantics {},
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Surface(modifier = Modifier.fillMaxWidth(), color = colors.primary, contentColor = colors.onPrimary, shape = MaterialTheme.shapes.small) {
            Text(
                text = month,
                modifier = Modifier.padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
                style = MaterialTheme.typography.bodyLarge,
                textAlign = TextAlign.Center,
            )
        }
        Text(
            text = dayOfMonth,
            modifier = Modifier.padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

@Composable
private fun IconLine(text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
        Icon(painterResource(R.drawable.ic_calendar), contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
        Text(text, style = MaterialTheme.typography.bodyLarge)
    }
}

/** Letters, their marks and plain spaces, at most fifty characters. */
private object HolidayTitleCharacters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val wanted = HolidayRules.titleCharacters(typed)
        if (wanted != typed) replace(0, length, wanted)
    }
}

/** "Add Holiday". */
@Composable
internal fun HolidayFormScreen(viewModel: HolidayFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                HolidayFormEvent.Saved -> saved()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.add_holiday),
        onBack = onBack,
        bottomBar = {
            if (state.canUse) {
                FormSubmitBar(
                    text = stringResource(R.string.continue_label),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                PickerField(
                    label = requiredLabel(stringResource(R.string.date)),
                    value = state.day?.toString(),
                    onClick = viewModel::openDayPicker,
                    onClear = null,
                    iconRes = R.drawable.ic_calendar,
                    error = when {
                        state.isDayTaken -> stringResource(R.string.holiday_day_taken)
                        state.dayMissing -> stringResource(R.string.please_select_date)
                        else -> null
                    },
                )
                MahamTextField(
                    state = viewModel.title,
                    label = requiredLabel(stringResource(R.string.holiday_title)),
                    placeholder = stringResource(R.string.please_add_title),
                    error = state.titleError?.message(HolidayRules.TITLE),
                    maxLength = HolidayRules.TITLE_LIMIT,
                    inputTransformation = HolidayTitleCharacters,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                )
            }
        }
    }
    if (state.isPickingDay) {
        DayPickerDialog(
            selected = state.day,
            earliest = state.firstDay,
            latest = maxOf(state.firstDay, state.lastDay),
            initial = state.firstDay,
            onPick = viewModel::chooseDay,
            onDismiss = viewModel::dismissDayPicker,
        )
    }
}
