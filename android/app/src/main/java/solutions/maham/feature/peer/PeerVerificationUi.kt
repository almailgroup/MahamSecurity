package solutions.maham.feature.peer

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.peer.PeerFailureReason
import solutions.maham.core.peer.PeerVerificationStatus
import solutions.maham.core.peer.reason
import solutions.maham.core.peer.state
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

/** A day and time of a check on the company's clock, `02 Dec 2026, 21:30`, or a dash. */
@Composable
internal fun Instant?.peerDateTime(zone: ZoneId): String =
    this?.at(zone)?.format(DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm", currentLocale)) ?: "—"

@Composable
internal fun PeerVerificationStatus.label(): String = stringResource(
    when (this) {
        PeerVerificationStatus.PENDING -> R.string.pending
        PeerVerificationStatus.VERIFIED -> R.string.peer_verification_verified
        PeerVerificationStatus.FAILED -> R.string.peer_verification_failed
        PeerVerificationStatus.CLOSED -> R.string.closed
    },
)

internal val PeerVerificationStatus.tone: StatusTone
    get() = when (this) {
        PeerVerificationStatus.PENDING -> StatusTone.PENDING
        PeerVerificationStatus.VERIFIED -> StatusTone.SUCCESS
        PeerVerificationStatus.FAILED -> StatusTone.DANGER
        PeerVerificationStatus.CLOSED -> StatusTone.NEUTRAL
    }

@Composable
internal fun PeerFailureReason.label(): String = stringResource(
    when (this) {
        PeerFailureReason.DEADLINE -> R.string.peer_verification_reason_deadline
        PeerFailureReason.OUTSIDE_SITE -> R.string.peer_verification_reason_outside
        PeerFailureReason.CHECKED_OUT -> R.string.peer_verification_reason_checked_out
    },
)

/** The state of a check and, when it failed, why. */
@Composable
internal fun PeerStatus(row: PeerVerification, modifier: Modifier = Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        StatusChip(label = row.state.label(), tone = row.state.tone)
        row.reason?.let {
            Text(it.label(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

/**
 * One check of a list. The guard's own list shows only the employee, the site and the deadline.
 *
 * @param assigned the card of a guard's list of checks to answer.
 */
@Composable
internal fun PeerVerificationCard(row: PeerVerification, zone: ZoneId, assigned: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                Text(
                    text = row.guard?.name?.trim()?.ifEmpty { null } ?: "—",
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                if (!assigned) PeerStatus(row)
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                OptionalRow(stringResource(R.string.site_name), row.site?.name)
                if (!assigned) {
                    OptionalRow(stringResource(R.string.peer_verification_colleague), row.colleagueNames)
                    OptionalRow(stringResource(R.string.assigned_by), row.assignedBy?.name)
                }
                DetailRow(stringResource(R.string.deadline), row.deadlineAt.peerDateTime(zone))
            }
        }
    }
}

/** A line that is left out when it has no value, as the Flutter cards do. */
@Composable
internal fun OptionalRow(label: String, value: String?) {
    val text = value?.trim()?.ifEmpty { null } ?: return
    DetailRow(label, text)
}
