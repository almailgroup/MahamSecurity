package solutions.maham.feature.schedule

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import solutions.maham.R
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.ScheduleInstruction
import solutions.maham.designsystem.component.DetailCard
import solutions.maham.designsystem.component.ContactLink
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** One schedule: the shift, the site, the instructions attached to it, and last the person. */
@Composable
fun ShiftDetailsScreen(viewModel: ShiftDetailsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    ShiftDetailsContent(state = state, onBack = onBack, onRetry = viewModel::retry)
}

@Composable
internal fun ShiftDetailsContent(state: ShiftDetailsUiState, onBack: () -> Unit, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    MahamScreen(title = stringResource(R.string.shift_details), modifier = modifier, onBack = onBack) { padding ->
        val inner = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when (val content = state.content) {
            ShiftDetailsContent.Loading -> LoadingState(modifier = inner)
            is ShiftDetailsContent.Failed -> ErrorState(error = content.error, modifier = inner, onRetry = onRetry)
            ShiftDetailsContent.Missing -> EmptyState(
                title = stringResource(R.string.no_shift_list_found),
                modifier = inner,
                icon = painterResource(R.drawable.ic_shift),
            )
            is ShiftDetailsContent.Loaded -> Box(
                modifier = inner.verticalScroll(rememberScrollState()).padding(Spacing.normal),
                contentAlignment = Alignment.TopCenter,
            ) {
                ScheduleDetails(content.schedule, state.zone, Modifier.widthIn(max = Sizes.contentMaxWidth))
            }
        }
    }
}

@Composable
private fun ScheduleDetails(schedule: AssignedShift, zone: ZoneId, modifier: Modifier = Modifier) {
    val locale = currentLocale
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.large)) {
        DetailCard(title = stringResource(R.string.shift_details), iconRes = R.drawable.ic_shift) {
            DetailRow(stringResource(R.string.shift), shiftTimes(schedule.shift))
            DetailRow(stringResource(R.string.shift_name), schedule.shift?.shiftName?.trim()?.capitalized(locale).orEmpty())
            DetailRow(stringResource(R.string.from_date), schedule.fromDate.scheduleDay(zone))
            DetailRow(stringResource(R.string.to_date), schedule.toDate.scheduleDay(zone))
            DetailRow(
                stringResource(R.string.address),
                schedule.site?.address?.fullAddress.orEmpty(),
                link = ContactLink.map(schedule.site?.location),
            )
        }
        DetailCard(title = stringResource(R.string.site_details), iconRes = R.drawable.ic_site) {
            DetailRow(stringResource(R.string.name), schedule.site?.name?.trim()?.capitalized(locale).orEmpty())
            DetailRow(stringResource(R.string.email), schedule.site?.email.orEmpty())
            DetailRow(
                stringResource(R.string.mobile),
                schedule.site?.mobile.orEmpty().leftToRight(),
                link = ContactLink.call(schedule.site?.mobile),
            )
        }
        if (schedule.instructions.isNotEmpty()) {
            DetailCard(title = stringResource(R.string.instruction), iconRes = R.drawable.ic_instruction) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    schedule.instructions.forEach { instruction -> InstructionItem(instruction) }
                }
            }
        }
        // The guard's own details last: the shift, the site and what to do come first.
        DetailCard(title = stringResource(R.string.employee_details), iconRes = R.drawable.ic_profile) {
            DetailRow(stringResource(R.string.name), schedule.guard?.name?.trim()?.capitalized(locale).orEmpty())
            DetailRow(stringResource(R.string.email), schedule.guard?.email.orEmpty())
            DetailRow(
                stringResource(R.string.mobile),
                schedule.guard?.mobile.orEmpty().leftToRight(),
                link = ContactLink.call(schedule.guard?.mobile),
            )
        }
    }
}

@Composable
private fun InstructionItem(instruction: ScheduleInstruction) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceContainerHighest, MaterialTheme.shapes.medium)
            .padding(Spacing.normal),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        DetailRow(stringResource(R.string.title), instruction.title.orEmpty())
        Text(
            text = stringResource(R.string.description),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        RichTextView(html = instruction.description, style = MaterialTheme.typography.bodySmall)
    }
}
