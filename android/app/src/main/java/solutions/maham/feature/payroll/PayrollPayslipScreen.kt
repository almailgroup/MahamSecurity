package solutions.maham.feature.payroll

import androidx.compose.foundation.background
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
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.core.payroll.PayrollPayslipNotice
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.component.TopBarBusy
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Pay Slip" of one person: the month and year pickers, then the payslip or why there is none. */
@Composable
internal fun PayrollPayslipScreen(viewModel: PayrollPayslipViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberPayrollFormats(state.zone)
    MahamScreen(
        title = stringResource(R.string.pay_slip),
        onBack = onBack,
        actions = {
            when {
                state.isDownloading -> TopBarBusy()
                state.canDownload -> TopBarAction(
                    icon = painterResource(R.drawable.ic_download),
                    label = stringResource(R.string.download),
                    onClick = viewModel::download,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        when (val phase = state.phase) {
            PayrollPayslipPhase.Loading -> LoadingState(modifier = area)
            is PayrollPayslipPhase.Failed -> ErrorState(error = phase.error, modifier = area, onRetry = viewModel::retry)
            PayrollPayslipPhase.Loaded -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.normal),
                ) {
                    if (state.showsPickers) {
                        PickerField(
                            label = stringResource(R.string.select_month),
                            value = monthTitle(state.month.monthValue),
                            onClick = { viewModel.openPicker(PayrollPayslipPicker.MONTH) },
                            onClear = null,
                        )
                        PickerField(
                            label = stringResource(R.string.select_year),
                            value = state.month.year.toString(),
                            onClick = { viewModel.openPicker(PayrollPayslipPicker.YEAR) },
                            onClear = null,
                        )
                    }
                    val summary = state.summary
                    when {
                        state.isLoadingMonth -> Box(modifier = Modifier.fillMaxWidth().heightIn(min = 160.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                        state.notice != null -> PayslipNotice(state.notice!!, state, formats)
                        summary != null -> PayslipSheet(summary, state.month.monthValue, state.month.year, formats)
                    }
                }
            }
        }
    }
    val monthLabels = monthLabels()
    when (state.picker) {
        PayrollPayslipPicker.MONTH -> OptionSheet(
            title = stringResource(R.string.select_month),
            options = state.months,
            label = { month -> monthLabels[month - 1] },
            isSelected = { it == state.month.monthValue },
            onPick = viewModel::selectMonth,
            onDismiss = viewModel::dismissPicker,
        )
        PayrollPayslipPicker.YEAR -> OptionSheet(
            title = stringResource(R.string.select_year),
            options = state.years,
            label = Int::toString,
            isSelected = { it == state.month.year },
            onPick = viewModel::selectYear,
            onDismiss = viewModel::dismissPicker,
        )
        null -> Unit
    }
}

/** The twelve month names, for labels read outside of composition. */
@Composable
private fun monthLabels(): List<String> = (1..12).map { monthTitle(it) }

@Composable
private fun PayslipNotice(notice: PayrollPayslipNotice, state: PayrollPayslipUiState, formats: PayrollFormats) {
    val joinText = formats.day(state.joinDay, "MMM dd, yyyy")
    val (title, message) = when (notice) {
        PayrollPayslipNotice.NoPayslip -> stringResource(R.string.no_pay_slip_found) to null
        is PayrollPayslipNotice.NotJoinedYet -> stringResource(R.string.no_salary_data) to if (notice.deletedDay != null) {
            stringResource(R.string.employee_joining_date_is_after_today_date_desc, formats.day(notice.deletedDay, "MMM dd, yyyy"), joinText)
        } else {
            stringResource(R.string.this_employee_has_not_joined_yet_so_no_salary_data, joinText)
        }
        PayrollPayslipNotice.JoinedRecently ->
            stringResource(R.string.salary_slip_not_found) to stringResource(R.string.this_employee_joined_recently_so_no_salary_data_is_available)
        is PayrollPayslipNotice.LeftEarly -> stringResource(R.string.no_pay_slip_found) to stringResource(
            R.string.the_employee_was_deleted_after_completing_just_stated_data_deleted_day_of_month_of,
            notice.deletedDayOfMonth.toString(),
            notice.days.toString(),
        )
        PayrollPayslipNotice.NotReleased ->
            stringResource(R.string.no_pay_slip_found) to stringResource(R.string.payslip_will_be_available_once_the_salary_is_released)
    }
    if (notice is PayrollPayslipNotice.NotJoinedYet) {
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                PayrollPersonHeader(name = state.profile?.name?.trim().orEmpty(), email = state.profile?.email, imageUrl = null)
                Text(
                    text = stringResource(R.string.employee_joining_date) + formats.day(notice.joinDay, "dd MMM, yyyy"),
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
        }
    }
    EmptyState(title = title, message = message, icon = painterResource(R.drawable.ic_pay))
}

/** A released month's payslip, laid out as the Flutter `ReleaseSalaryContain`. */
@Composable
private fun PayslipSheet(summary: MonthlyPayrollSummary, month: Int, year: Int, formats: PayrollFormats) {
    val bank = summary.wages?.bank
    val days = summary.attendance
    val salary = summary.salary
    val wages = summary.wages
    val person = summary.person
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                text = "${stringResource(R.string.payslip)} ${monthTitle(month)} $year",
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
            Text(summary.company?.name.orEmpty(), style = MaterialTheme.typography.titleSmall)
            SheetDivider()
            Line(R.string.emp_number, person?.details?.guardNumber.orEmpty())
            Line(R.string.date_joined, formats.instant(person?.details?.joinDate, "yyyy-MM-dd"))
            Line(R.string.job_title, person?.details?.guardType?.title.orEmpty())
            Line(R.string.email, person?.email.orEmpty())
            Line(R.string.mobile, person?.mobile.orEmpty().leftToRight())
            Line(R.string.account_holder, bank?.accountHolderName.orEmpty())
            Line(R.string.bank_name, bank?.bankName.orEmpty())
            Line(R.string.bank_swift_code, bank?.swiftCode.orEmpty())
            Line(R.string.account_no, bank?.accountNumber.orEmpty())
            SheetDivider()
            Line(R.string.total_working_days, days?.totalWorkingDays?.toString().orEmpty())
            Line(R.string.holidays, days?.totalHolidays?.toString().orEmpty())
            Line(R.string.total_present_days, days?.totalPresentDays?.toString().orEmpty())
            Line(R.string.loss_of_pay_days, days?.leaves?.unpaid?.toString().orEmpty())
            SheetDivider()
            Text(stringResource(R.string.earnings), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
            Line(R.string.basic_wage, kwd(PayrollAmountText.decimal(wages?.basicWage)))
            Line(R.string.gross_wage, kwd(PayrollAmountText.decimal(wages?.grossWage)))
            Line(R.string.net_wage, kwd(PayrollAmountText.decimal(wages?.netWage)))
            Line(R.string.presentdays_wage, kwd(PayrollAmountText.decimal(salary?.presentDaysWage)))
            Line(R.string.overtime_amount, kwd(PayrollAmountText.decimal(salary?.overtimeAmount)))
            Line(R.string.bonus, kwd(PayrollAmountText.decimal(summary.bonus)))
            summary.bonusNote?.trim()?.takeIf { it.isNotEmpty() }?.let { Line(R.string.bonus_note, it) }
            Line(R.string.penalty_deduction, kwd(PayrollAmountText.decimal(salary?.penaltyDeductions)))
            Line(R.string.unpaid_leave_cut, kwd(PayrollAmountText.decimal(salary?.unpaidLeaveCut)))
            SheetDivider()
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceContainerHighest, MaterialTheme.shapes.small)
                    .padding(horizontal = Spacing.normal, vertical = Spacing.small)
                    .semantics(mergeDescendants = true) {},
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.payable_salary), modifier = Modifier.weight(1f), style = style)
                Text(kwd(PayrollAmountText.decimal(salary?.netSalary)), style = style, color = MaterialTheme.colorScheme.primary)
            }
        }
    }
}

@Composable
private fun SheetDivider() {
    HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable
private fun Line(title: Int, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xSmall).semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        Text(
            stringResource(title),
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            value,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
            textAlign = TextAlign.End,
        )
    }
}
