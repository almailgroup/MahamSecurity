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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import solutions.maham.core.model.PayrollHistory
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Payroll History": the person, then one card per wage revision, newest first. */
@Composable
internal fun PayrollHistoryScreen(viewModel: PayrollHistoryViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberPayrollFormats(state.zone)
    MahamScreen(title = stringResource(R.string.payroll_history), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when (val content = state.content) {
            PayrollHistoryContent.Loading -> LoadingState(modifier = area)
            is PayrollHistoryContent.Failed -> ErrorState(error = content.error, modifier = area, onRetry = viewModel::retry)
            is PayrollHistoryContent.Loaded -> RefreshBox(isRefreshing = state.isRefreshing, onRefresh = viewModel::refresh, modifier = area) {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.normal),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    item { PersonCard(content.history) }
                    item {
                        Text(
                            text = stringResource(R.string.salary_revision),
                            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().semantics { heading() },
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                        )
                    }
                    // A state view fills its area and scrolls by itself, so inside the list it
                    // needs a bounded height.
                    if (state.cards.isEmpty()) {
                        item(key = "empty") {
                            EmptyState(
                                title = stringResource(R.string.no_data_found),
                                icon = painterResource(R.drawable.ic_history),
                                modifier = Modifier.fillParentMaxHeight(EMPTY_HEIGHT_FRACTION),
                            )
                        }
                    }
                    items(state.cards, key = { it.revision.id ?: it.hashCode() }) { card ->
                        RevisionCard(card, effective = formats.instant(card.revision.effectiveDate, "MMM yyyy"))
                    }
                }
            }
        }
    }
}

@Composable
private fun PersonCard(history: PayrollHistory) {
    MahamCard(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            DetailRow(stringResource(R.string.name), history.person?.name.orDash())
            DetailRow(stringResource(R.string.email), history.person?.email.orDash())
            DetailRow(stringResource(R.string.mobile), history.person?.mobile.orDash().leftToRight())
        }
    }
}

@Composable
private fun RevisionCard(card: PayrollRevisionCard, effective: String) {
    val revision = card.revision
    MahamCard(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = effective.orDash(),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                )
                if (card.isCurrent) StatusChip(label = stringResource(R.string.current_salary), tone = StatusTone.SUCCESS)
            }
            Box(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    DetailRow(stringResource(R.string.basic_wage), PayrollAmountText.amount(revision.basicWage))
                    DetailRow(stringResource(R.string.gross_wage), PayrollAmountText.amount(revision.grossWage))
                    DetailRow(stringResource(R.string.net_wage), PayrollAmountText.amount(revision.netWage))
                }
            }
        }
    }
}

private const val EMPTY_HEIGHT_FRACTION = 0.5f
