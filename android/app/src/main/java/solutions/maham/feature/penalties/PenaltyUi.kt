package solutions.maham.feature.penalties

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.Penalty
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.penalty.formatPenaltyAmount
import solutions.maham.core.penalty.penaltyStatus
import solutions.maham.core.penalty.showsCompanyAmount
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.DecisionButtons
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

/**
 * How the penalty screens write days and times, in the app's language: the created moments on
 * the company's clock, and the day of a penalty on the phone's, as the Flutter list does.
 */
class PenaltyFormats(private val zone: ZoneId, locale: Locale) {
    private val dayPattern = DateTimeFormatter.ofPattern("dd MMM yyyy", locale)
    private val timePattern = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)

    fun day(instant: Instant?): String = instant?.at(zone)?.format(dayPattern) ?: "—"

    fun penaltyDay(instant: Instant?): String = instant?.at(ZoneId.systemDefault())?.format(dayPattern) ?: "—"

    fun day(date: java.time.LocalDate): String = date.format(dayPattern)

    fun time(instant: Instant?): String = instant?.at(zone)?.format(timePattern) ?: "—"
}

@Composable
internal fun rememberPenaltyFormats(zone: ZoneId): PenaltyFormats {
    val locale = currentLocale
    return remember(zone, locale) { PenaltyFormats(zone, locale) }
}

/** The word of a penalty's state; a state the app does not know reads as pending, as in Flutter. */
@Composable
internal fun PenaltyStatus?.label(): String = stringResource(
    when (this) {
        PenaltyStatus.APPROVED -> R.string.penalty_status_approved
        PenaltyStatus.REJECTED -> R.string.penalty_status_rejected
        PenaltyStatus.REVOKED -> R.string.penalty_status_revoked
        PenaltyStatus.PENDING, null -> R.string.penalty_status_pending
    },
)

/** Approved is green, rejected red, pending and revoked amber, as the Flutter badges are. */
internal val PenaltyStatus?.tone: StatusTone
    get() = when (this) {
        PenaltyStatus.APPROVED -> StatusTone.SUCCESS
        PenaltyStatus.REJECTED -> StatusTone.DANGER
        PenaltyStatus.REVOKED, PenaltyStatus.PENDING, null -> StatusTone.PENDING
    }

@Composable
internal fun PenaltyStatusChip(penalty: Penalty) {
    val status = penalty.penaltyStatus
    StatusChip(label = status.label(), tone = status.tone)
}

/** The option of a penalty in the app's language; null when it names none. */
internal fun Penalty.optionTitle(language: String): String? =
    penaltyOption?.displayName(language)?.trim()?.takeIf { it.isNotEmpty() && it != "—" }

/**
 * One penalty of the list: the person, the site and the state, who raised it, the option, the
 * amounts, the day and when it was created, and the decisions the viewer may take.
 */
@Composable
internal fun PenaltyCard(
    penalty: Penalty,
    formats: PenaltyFormats,
    imageUrl: String?,
    canDecide: Boolean,
    canRevoke: Boolean,
    onOpen: (() -> Unit)?,
    onApprove: () -> Unit,
    onReject: () -> Unit,
    onRevoke: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val language = currentLocale.language
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    val name = penalty.personName ?: "—"
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.Top) {
                Avatar(name = null, imageUrl = imageUrl)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(name, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(penalty.siteDisplayName ?: "—", style = MaterialTheme.typography.bodySmall, color = muted)
                }
                PenaltyStatusChip(penalty)
            }
            Text(stringResource(R.string.created_by, penalty.creatorName ?: "—"), style = MaterialTheme.typography.bodySmall, color = muted)
            penalty.optionTitle(language)?.let { title ->
                Text("${stringResource(R.string.penalty_option)}: $title", style = MaterialTheme.typography.bodySmall, color = muted)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                AmountTile(stringResource(R.string.penalty_amount_label), formatPenaltyAmount(penalty.penaltyAmount), Modifier.weight(1f))
                AmountTile(
                    label = stringResource(R.string.penalty_company_approved_amount),
                    value = if (penalty.showsCompanyAmount) formatPenaltyAmount(penalty.companyPenaltyAmount) else "—",
                    modifier = Modifier.weight(1f),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Text(
                    text = "${stringResource(R.string.date)}: ${formats.penaltyDay(penalty.date)}",
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.labelSmall,
                    color = muted,
                )
                Text(
                    text = "${stringResource(R.string.created_at)}: ${formats.day(penalty.createdAt)}",
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.labelSmall,
                    color = muted,
                    textAlign = TextAlign.End,
                )
            }
            if (canDecide || canRevoke) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                if (canDecide) {
                    StackedButtons(modifier = Modifier.fillMaxWidth()) { DecisionButtons(onApprove = onApprove, onReject = onReject) }
                } else {
                    FlowButtons {
                        MahamTextButton(text = stringResource(R.string.revoke).uppercase(currentLocale), onClick = onRevoke, destructive = true)
                    }
                }
            }
        }
    }
}

@Composable
private fun AmountTile(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .background(MaterialTheme.colorScheme.surfaceContainerHigh, MaterialTheme.shapes.small)
            .padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
    }
}
