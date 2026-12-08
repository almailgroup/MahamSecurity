package solutions.maham.feature.leavepolicies

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Leave Policy" under Settings for an employee: their policy and each leave type in sentences. */
@Composable
internal fun MyLeavePolicyScreen(viewModel: MyLeavePolicyViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(title = stringResource(R.string.leave_policy), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val summary = state.summary
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.loadError != null -> ErrorState(error = state.loadError ?: return@MahamScreen, modifier = area, onRetry = viewModel::load)
            !state.isLoaded -> LoadingState(modifier = area)
            summary == null -> RefreshBox(isRefreshing = state.isLoading, onRefresh = viewModel::load, modifier = area) {
                Column(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                    EmptyState(
                        title = stringResource(R.string.no_leave_policy_found),
                        message = stringResource(R.string.no_leave_policy_assigned),
                        icon = painterResource(R.drawable.ic_leave),
                    )
                }
            }
            else -> RefreshBox(isRefreshing = state.isLoading, onRefresh = viewModel::load, modifier = area) {
                PolicySummary(summary)
            }
        }
    }
}

@Composable
private fun PolicySummary(summary: MyLeavePolicySummary) {
    val dayFormat = DateTimeFormatter.ofPattern("d MMM yyyy", currentLocale)
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(Spacing.normal),
        verticalArrangement = Arrangement.spacedBy(Spacing.normal),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        item(key = "policy") {
            Column(modifier = Modifier.fillMaxWidth().widthIn(max = Sizes.contentMaxWidth), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Sentence(stringResource(R.string.leave_policy_intro))
                Sentence(stringResource(R.string.leave_policy_effective_sentence, summary.policyName, summary.effectiveDay?.format(dayFormat) ?: "—"))
                Sentence(stringResource(R.string.leave_policy_year_type_sentence, summary.yearType?.let { stringResource(it.title) } ?: "—"))
            }
        }
        itemsIndexed(summary.types) { _, type ->
            MahamCard(modifier = Modifier.fillMaxWidth().widthIn(max = Sizes.contentMaxWidth)) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(type.title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    Sentence(
                        stringResource(
                            if (type.isPaid) R.string.leave_type_paid_allocation_sentence else R.string.leave_type_unpaid_allocation_sentence,
                            type.name,
                            type.code,
                            type.allocated,
                        ),
                    )
                    Sentence(stringResource(R.string.leave_type_balance_sentence, type.taken, type.remaining))
                    Callout(
                        if (type.carryForwardDays > 0) {
                            stringResource(R.string.leave_type_carry_forward_sentence, type.carryForwardDays.toString())
                        } else {
                            stringResource(R.string.leave_type_no_carry_forward_sentence)
                        },
                    )
                    Callout(
                        if (type.eligibleAfterDays > 0) {
                            stringResource(R.string.leave_type_eligible_after_sentence, type.eligibleAfterDays.toString())
                        } else {
                            stringResource(R.string.leave_type_eligible_immediately_sentence)
                        },
                    )
                    Callout(
                        stringResource(if (type.documentRequired) R.string.leave_type_document_required_sentence else R.string.leave_type_document_not_required_sentence),
                    )
                    Callout(
                        stringResource(
                            if (type.noticeRequired) R.string.leave_type_advance_notice_required_sentence else R.string.leave_type_advance_notice_not_required_sentence,
                        ),
                    )
                    type.noticeRules.forEach { rule ->
                        Callout(
                            stringResource(
                                R.string.leave_type_notice_rule_sentence,
                                LeavePolicyRules.number(rule.leaveDays),
                                LeavePolicyRules.number(rule.applyBeforeDays.toDouble()),
                            ),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun Sentence(text: String) {
    Text(text, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
}

@Composable
private fun Callout(text: String) {
    Text(text, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
}
