package solutions.maham.feature.payroll

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.payroll.MonthlySalaryRules
import solutions.maham.core.payroll.PayrollBankValue
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Monthly Salary Summary": each person's salary of the month and its parts. */
@Composable
internal fun MonthlySalarySummaryScreen(viewModel: MonthlySalarySummaryViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberPayrollFormats(state.zone)
    MahamScreen(title = stringResource(R.string.monthly_salary_summary), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = area,
            key = { summary -> summary.id ?: summary.hashCode() },
            contentPadding = PaddingValues(Spacing.normal),
            itemSpacing = Spacing.normal,
            header = if (state.canCalculate) {
                {
                    item(key = "calculate") {
                        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                            Column(
                                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                                verticalArrangement = Arrangement.spacedBy(Spacing.small),
                            ) {
                                PrimaryButton(
                                    text = stringResource(R.string.process_payroll),
                                    onClick = viewModel::calculate,
                                    modifier = Modifier.fillMaxWidth(),
                                    loading = state.isCalculating,
                                    leadingIcon = painterResource(R.drawable.ic_pay),
                                )
                                val processed = formats.instant(state.lastProcessed, "MMMM d, y, h:mm a")
                                Text(
                                    text = "${stringResource(R.string.last_processed)}: $processed",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                    }
                }
            } else {
                null
            },
            empty = { EmptyState(title = stringResource(R.string.no_monthly_salary_summary_found), icon = painterResource(R.drawable.ic_document)) },
        ) { summary ->
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                MonthlySalaryCard(
                    summary = summary,
                    imageUrl = viewModel.imageUrl(summary.person?.profileImage),
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
        }
    }
}

@Composable
private fun MonthlySalaryCard(summary: MonthlyPayrollSummary, imageUrl: String?, modifier: Modifier = Modifier) {
    val salary = summary.salary
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            SummaryHeader(summary, imageUrl)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SummarySection(stringResource(R.string.bank_details)) {
                SummaryLine(stringResource(R.string.account, bankText(MonthlySalaryRules.accountNumber(summary))))
                SummaryLine(stringResource(R.string.account_name, bankText(MonthlySalaryRules.accountHolder(summary))))
                SummaryLine(stringResource(R.string.bank_account_name, bankText(MonthlySalaryRules.bankName(summary))))
                SummaryLine(stringResource(R.string.swift, bankText(MonthlySalaryRules.swiftCode(summary))))
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SummarySection(stringResource(R.string.department)) {
                SummaryLine(summary.person?.details?.guardType?.title.orDash())
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SummarySection(stringResource(R.string.salary_summary)) {
                SummaryLine(stringResource(R.string.basic_wage_data, kwdRounded(MonthlySalaryRules.wageTotal(summary))))
                SummaryLine(stringResource(R.string.per_day, kwdRounded(salary?.perDayWage)))
                SummaryLine(stringResource(R.string.present_day_wage, kwdRounded(salary?.presentDaysWage)))
                SummaryLine(stringResource(R.string.present_days, (summary.attendance?.totalPresentDays ?: 0).toString()))
                SummaryLine(stringResource(R.string.bonus_data, kwdRounded(summary.bonus)))
                SummaryLine(stringResource(R.string.leave_deductions, kwdRounded(salary?.leaveDeductions)))
                SummaryLine(stringResource(R.string.absent_deductions, kwdRounded(salary?.absentDeductions)))
                SummaryLine(stringResource(R.string.penalty_deductions, kwdRounded(salary?.penaltyDeductions)))
            }
            Text(
                text = stringResource(R.string.net_salary_data, kwdRounded(salary?.netSalary)),
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.primary,
            )
        }
    }
}

@Composable
private fun SummaryHeader(summary: MonthlyPayrollSummary, imageUrl: String?) {
    val person = summary.person
    val name = person?.name?.trim().orEmpty()
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Avatar(name = name, imageUrl = imageUrl)
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(name.ifEmpty { "-" }, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold))
            person?.details?.guardNumber?.takeIf { it.isNotBlank() }?.let {
                Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            StatusChip(
                label = stringResource(if (summary.isReleased) R.string.paid_label else R.string.pending),
                tone = if (summary.isReleased) StatusTone.SUCCESS else StatusTone.DANGER,
            )
            person?.email?.takeIf { it.isNotBlank() }?.let {
                Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            person?.mobile?.takeIf { it.isNotBlank() }?.let {
                Text(it.leftToRight(), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun SummarySection(title: String, content: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(
            text = title,
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
        )
        content()
    }
}

@Composable
private fun SummaryLine(text: String) {
    Text(text, style = MaterialTheme.typography.bodyMedium)
}

/** "Not available" for an empty detail, "-" when the person has no bank record. */
@Composable
private fun bankText(value: PayrollBankValue): String = when (value) {
    is PayrollBankValue.Value -> value.text
    PayrollBankValue.Empty -> stringResource(R.string.not_available)
    PayrollBankValue.Missing -> "-"
}
