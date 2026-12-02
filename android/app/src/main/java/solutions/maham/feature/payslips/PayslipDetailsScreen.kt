package solutions.maham.feature.payslips

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.Payslip
import solutions.maham.core.payroll.PayslipPeriods
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** The payslip of one month, with the download of its PDF in the top bar. */
@Composable
fun PayslipDetailsScreen(viewModel: PayslipDetailsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    PayslipDetailsContent(state = state, onBack = onBack, onRetry = viewModel::retry, onDownload = viewModel::download)
}

@Composable
internal fun PayslipDetailsContent(
    state: PayslipDetailsUiState,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onDownload: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(
        title = stringResource(R.string.payslip),
        modifier = modifier,
        onBack = onBack,
        actions = { if (state.canDownload) DownloadButton(isDownloading = state.isDownloading, onClick = onDownload) },
    ) { padding ->
        val inner = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when (val content = state.content) {
            PayslipContent.Loading -> LoadingState(modifier = inner)
            is PayslipContent.Failed -> ErrorState(error = content.error, modifier = inner, onRetry = onRetry)
            PayslipContent.Empty -> EmptyState(
                title = stringResource(R.string.no_payslips_data),
                message = stringResource(R.string.the_payslip_for_this_month_is_not_available),
                modifier = inner,
                icon = painterResource(R.drawable.ic_pay),
            )
            is PayslipContent.Loaded -> Box(
                modifier = inner.verticalScroll(rememberScrollState()).padding(Spacing.normal),
                contentAlignment = Alignment.TopCenter,
            ) {
                Payslip(
                    payslip = content.payslip,
                    month = content.payslip.month ?: state.month,
                    year = content.payslip.year ?: state.year,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
        }
    }
}

@Composable
private fun DownloadButton(isDownloading: Boolean, onClick: () -> Unit) {
    if (isDownloading) {
        val downloading = stringResource(R.string.loading)
        Box(
            modifier = Modifier.size(Sizes.touchTarget).semantics { contentDescription = downloading },
            contentAlignment = Alignment.Center,
        ) {
            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
        }
    } else {
        IconButton(onClick = onClick) {
            Icon(painterResource(R.drawable.ic_download), contentDescription = stringResource(R.string.download))
        }
    }
}

@Composable
private fun Payslip(payslip: Payslip, month: Int, year: Int, modifier: Modifier = Modifier) {
    val bank = payslip.bankDetails
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.large)) {
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = "${stringResource(R.string.payslip)} ${stringResource(monthName(month))} $year",
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
            SectionDivider()
            Field(stringResource(R.string.email), payslip.assignee?.email.orPlaceholder())
            Gap()
            FieldPair(
                stringResource(R.string.bank_name) to bank?.bankName.orPlaceholder(),
                stringResource(R.string.bank_swift_code) to bank?.swiftCode.orPlaceholder(),
            )
            Gap()
            Field(stringResource(R.string.account_no), bank?.accountNumber.orPlaceholder())
            SectionTitle(stringResource(R.string.salary_details))
            FieldPair(
                stringResource(R.string.actual_payable_days) to payslip.actualPayableDays.toString(),
                stringResource(R.string.holidays) to (payslip.totalHolidays ?: 0).toString(),
            )
            Gap()
            FieldPair(
                stringResource(R.string.total_working_days) to (payslip.totalWorkingDays ?: 0).toString(),
                stringResource(R.string.loss_of_pay_days) to payslip.lossOfPayDays.toString(),
            )
            SectionTitle(stringResource(R.string.earnings))
            Amount(stringResource(R.string.basic_wage), payslip.basicWage)
            Amount(stringResource(R.string.gross_wage), payslip.grossWage)
            Amount(stringResource(R.string.net_wage), payslip.netWage)
            Amount(stringResource(R.string.presentdays_wage), payslip.presentDaysWage)
            Amount(stringResource(R.string.overtime_amount), payslip.overtimeAmount)
            Amount(stringResource(R.string.bonus), payslip.bonus)
            payslip.bonusNote?.trim()?.takeIf { it.isNotEmpty() }?.let { note -> EarningRow(stringResource(R.string.bonus_note), note) }
            Amount(stringResource(R.string.penalty_deduction), payslip.penaltyDeductions)
            Amount(stringResource(R.string.leave_deduction), payslip.leaveDeductions)
            SectionDivider()
            PayableSalary(payslip.finalSalary)
        }
        CurrencyNote()
    }
}

@Composable
private fun SectionDivider() {
    HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.medium), color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable
private fun Gap() {
    Spacer(Modifier.size(Spacing.medium))
}

@Composable
private fun ColumnScope.SectionTitle(title: String) {
    SectionDivider()
    Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
    HorizontalDivider(modifier = Modifier.padding(top = Spacing.small, bottom = Spacing.medium), color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable
private fun Field(title: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(title, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold))
    }
}

@Composable
private fun FieldPair(first: Pair<String, String>, second: Pair<String, String>) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.normal)) {
        Field(first.first, first.second, Modifier.weight(1f))
        Field(second.first, second.second, Modifier.weight(1f))
    }
}

@Composable
private fun Amount(title: String, amount: Double?) {
    EarningRow(title, "${stringResource(R.string.usd)} ${PayslipPeriods.amount(amount)}")
}

@Composable
private fun EarningRow(title: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xSmall).semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        Text(title, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), textAlign = TextAlign.End)
    }
}

@Composable
private fun PayableSalary(amount: Double?) {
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
        Text(
            text = "${stringResource(R.string.usd)} ${PayslipPeriods.amount(amount)}",
            style = style,
            color = MaterialTheme.colorScheme.primary,
            textAlign = TextAlign.End,
        )
    }
}

/** "*Note: All amounts displayed in this payslip are in KWD". */
@Composable
private fun CurrencyNote() {
    val note = stringResource(R.string.note)
    val sentence = stringResource(R.string.all_amounts_displayed_in_this_payslip_are_in)
    val currency = stringResource(R.string.usd)
    Text(
        text = buildAnnotatedString {
            withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append("*$note: ") }
            append("$sentence ")
            withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(currency) }
        },
        style = MaterialTheme.typography.bodyMedium,
    )
}

private fun String?.orPlaceholder(): String = this?.trim()?.takeIf { it.isNotEmpty() } ?: "—"
