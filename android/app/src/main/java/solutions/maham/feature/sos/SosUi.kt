package solutions.maham.feature.sos

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.text.labelRes
import solutions.maham.designsystem.theme.Spacing

/** "(Site Supervisor / Patrol)": the account type of [person] and, for an employee, their type. */
@Composable
internal fun personRole(person: PersonSummary?): String? {
    val type = AccountType.entries.firstOrNull { it != AccountType.UNKNOWN && it.value == person?.userType } ?: return null
    val label = type.labelRes?.let { stringResource(it) } ?: return null
    val guardType = person?.guardTypeTitle?.trim()?.ifEmpty { null }
    return if (guardType == null) "($label)" else "($label / $guardType)"
}

/** The name of [person], or "Someone". */
@Composable
internal fun personName(person: PersonSummary?): String =
    person?.name?.trim()?.ifEmpty { null }?.replaceFirstChar { it.titlecase(Locale.getDefault()) } ?: stringResource(R.string.someone)

/** Where an alert was sent from: its address, else its coordinates. */
internal fun SosHistoryEntry.placeText(): String? {
    address?.fullAddress?.trim()?.ifEmpty { null }?.let { return it }
    val latitude = latitude ?: return null
    val longitude = longitude ?: return null
    return String.format(Locale.ROOT, "%.5f, %.5f", latitude, longitude)
}

/** The day and time of an alert or a reply on the company's clock: `Dec 02, 2026 • 09:30 PM`. */
internal fun Instant.alertDateTime(zone: java.time.ZoneId, locale: Locale): String =
    at(zone).format(DateTimeFormatter.ofPattern("MMM dd, yyyy • hh:mm a", locale))

/** A line with a small icon in front, such as the place or the time of an alert. */
@Composable
internal fun IconLine(iconRes: Int, text: String, modifier: Modifier = Modifier, style: TextStyle = MaterialTheme.typography.bodySmall) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.Top) {
        Icon(
            painter = painterResource(iconRes),
            contentDescription = null,
            modifier = Modifier.size(16.dp),
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(text = text, style = style, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** A text cut after [lines] lines with "read more", and "read less" once opened. */
@Composable
internal fun ExpandableText(text: String, lines: Int, style: TextStyle, modifier: Modifier = Modifier, fontWeight: FontWeight? = null) {
    var expanded by rememberSaveable(text) { mutableStateOf(false) }
    var overflows by rememberSaveable(text) { mutableStateOf(false) }
    Column(modifier = modifier) {
        Text(
            text = text,
            style = style,
            fontWeight = fontWeight,
            maxLines = if (expanded) Int.MAX_VALUE else lines,
            overflow = TextOverflow.Ellipsis,
            onTextLayout = { layout -> if (!expanded) overflows = layout.hasVisualOverflow },
        )
        if (overflows || expanded) {
            MahamTextButton(
                text = stringResource(if (expanded) R.string.read_less else R.string.read_more).trim(),
                onClick = { expanded = !expanded },
            )
        }
    }
}
