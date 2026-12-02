package solutions.maham.feature.visitors

import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFiles
import solutions.maham.core.time.at
import solutions.maham.core.visitor.VisitorPurpose
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

/** How the visitor screens write days and times: on the company's clock, in the app's language. */
class VisitorFormats(val zone: ZoneId, locale: Locale) {
    private val dateTimePattern = DateTimeFormatter.ofPattern("yyyy-MM-dd hh:mm a", locale)
    private val dayPattern = DateTimeFormatter.ofPattern("dd MMM yyyy", locale)
    private val timePattern = DateTimeFormatter.ofPattern("hh:mm a", locale)
    private val fieldDayPattern = DateTimeFormatter.ofPattern("yyyy-MM-dd", locale)
    private val fieldTimePattern = DateTimeFormatter.ofPattern("h:mm a", locale)
    private val filterDayPattern = DateTimeFormatter.ofPattern("dd-MM-yyyy", locale)

    fun dateTime(instant: Instant?): String = instant?.at(zone)?.format(dateTimePattern).orEmpty()

    fun scanDay(instant: Instant?): String = instant?.at(zone)?.format(dayPattern) ?: "-"

    fun scanTime(instant: Instant?): String = instant?.at(zone)?.format(timePattern) ?: "-"

    fun fieldDay(date: LocalDate): String = date.format(fieldDayPattern)

    fun fieldTime(time: LocalTime): String = time.format(fieldTimePattern)

    fun filterDay(date: LocalDate): String = date.format(filterDayPattern)
}

@Composable
internal fun rememberVisitorFormats(zone: ZoneId): VisitorFormats {
    val locale = currentLocale
    return remember(zone, locale) { VisitorFormats(zone, locale) }
}

@get:StringRes
internal val VisitorPurpose.labelRes: Int
    get() = when (this) {
        VisitorPurpose.VISITOR -> R.string.visitor_purpose_visitor
        VisitorPurpose.MEETING -> R.string.visitor_purpose_meeting
        VisitorPurpose.DELIVERY -> R.string.visitor_purpose_delivery
        VisitorPurpose.INTERVIEW -> R.string.visitor_purpose_interview
        VisitorPurpose.MAINTENANCE -> R.string.visitor_purpose_maintenance
        VisitorPurpose.OTHER -> R.string.other
    }

/** The address of a stored visitor file, which may be kept without its `document/` folder. */
internal fun MediaUrls.visitorFileUrl(path: String): String? = fileUrl(VisitorFiles.storageKey(path))

/** "CHECK-IN" while the visitor is on the premises, "CHECK-OUT" once they left. */
@Composable
internal fun VisitorStatusChip(visitor: Visitor, modifier: Modifier = Modifier) {
    val locale = currentLocale
    if (visitor.isCheckedIn) {
        StatusChip(label = stringResource(R.string.checkin).uppercase(locale), tone = StatusTone.SUCCESS, modifier = modifier)
    } else {
        StatusChip(label = stringResource(R.string.checkout).uppercase(locale), tone = StatusTone.NEUTRAL, modifier = modifier)
    }
}

/** A fact of a visitor with its icon: "Mobile: 9876…". The value wraps at large text sizes. */
@Composable
internal fun VisitorInfoLine(iconRes: Int, label: String, value: String, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.Top,
    ) {
        Icon(
            painter = painterResource(iconRes),
            contentDescription = null,
            modifier = Modifier.size(18.dp),
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = "$label:",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = value,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

/** The round icon in front of a visitor's name. */
@Composable
internal fun VisitorBadge(iconRes: Int, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier.size(40.dp).background(MaterialTheme.colorScheme.secondaryContainer, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            painter = painterResource(iconRes),
            contentDescription = null,
            modifier = Modifier.size(22.dp),
            tint = MaterialTheme.colorScheme.onSecondaryContainer,
        )
    }
}
