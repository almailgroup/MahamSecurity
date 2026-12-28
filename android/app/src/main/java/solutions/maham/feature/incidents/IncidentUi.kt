package solutions.maham.feature.incidents

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.incident.IncidentAction
import solutions.maham.core.incident.IncidentAssigneeLabel
import solutions.maham.core.incident.IncidentStatusKind
import solutions.maham.core.incident.IncidentStatusView
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.core.model.IncidentType
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.attachmentItems
import solutions.maham.feature.deliveries.currentLanguageCode

/** How the incident report screens write days and times: on the company's clock, in the app's language. */
class IncidentFormats(val zone: ZoneId, locale: Locale) {
    private val dateTime = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)
    private val dayPattern = DateTimeFormatter.ofPattern("dd MMM yyyy", locale)
    private val clockPattern = DateTimeFormatter.ofPattern("hh:mm a", locale)
    private val filterDayPattern = DateTimeFormatter.ofPattern("dd-MM-yyyy", locale)

    /** A moment of a report; the Flutter screens write now for a moment that is not known. */
    fun dateTime(instant: Instant?, now: Instant): String = (instant ?: now).at(zone).format(dateTime)

    fun filterDay(date: LocalDate): String = date.format(filterDayPattern)

    /** The day of the report form's Date field. */
    fun day(date: LocalDate): String = date.format(dayPattern)

    /** The time of day of the report form's Time field. */
    fun clock(time: LocalTime): String = time.format(clockPattern)
}

@Composable
internal fun rememberIncidentFormats(zone: ZoneId): IncidentFormats {
    val locale = currentLocale
    return remember(zone, locale) { IncidentFormats(zone, locale) }
}

/** A state of a report or an answer in words: the known ones translated, another as the server wrote it. */
@Composable
internal fun IncidentStatusView.label(): String = when (kind) {
    IncidentStatusKind.PENDING -> stringResource(R.string.incident_report_status_pending)
    IncidentStatusKind.UNDER_INVESTIGATION -> stringResource(R.string.incident_report_status_under_investigation)
    IncidentStatusKind.CLOSE -> stringResource(R.string.incident_report_status_close)
    IncidentStatusKind.REJECTED -> stringResource(R.string.incident_report_status_rejected)
    IncidentStatusKind.RESOLVED -> stringResource(R.string.incident_report_status_resolved)
    IncidentStatusKind.OTHER -> raw
}

/** Green once closed or resolved, the theme's blue while investigated, red when rejected, else amber. */
internal val IncidentStatusView.tone: StatusTone
    get() = when (kind) {
        IncidentStatusKind.CLOSE, IncidentStatusKind.RESOLVED -> StatusTone.SUCCESS
        IncidentStatusKind.UNDER_INVESTIGATION -> StatusTone.INFO
        IncidentStatusKind.REJECTED -> StatusTone.DANGER
        IncidentStatusKind.PENDING, IncidentStatusKind.OTHER -> StatusTone.PENDING
    }

@Composable
internal fun IncidentAction.label(): String = stringResource(
    when (this) {
        IncidentAction.PENDING -> R.string.incident_report_status_pending
        IncidentAction.UNDER_INVESTIGATION -> R.string.incident_report_status_under_investigation
        IncidentAction.CLOSE -> R.string.incident_report_status_close
    },
)

/** A state as a chip. */
@Composable
internal fun IncidentStatusChip(raw: String?, modifier: Modifier = Modifier) {
    val view = IncidentStatusView.of(raw)
    StatusChip(label = view.label(), tone = view.tone, modifier = modifier)
}

/** "Label" over a state chip, as the details show the states of both sides. */
@Composable
internal fun LabelledStatus(label: String, raw: String?) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall), modifier = Modifier.semantics(mergeDescendants = true) {}) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        IncidentStatusChip(raw)
    }
}

/** Whom a report is assigned to, in the Flutter words. */
@Composable
internal fun IncidentAssigneeLabel.text(): String = when (this) {
    is IncidentAssigneeLabel.SiteManagement -> {
        val site = stringResource(R.string.sites_management)
        if (names.isEmpty()) site else "$site - $names"
    }
    is IncidentAssigneeLabel.Named -> text
    IncidentAssigneeLabel.Nobody -> "-"
}

/** The kind of incident in the app's language; "-" when the report names none. */
@Composable
internal fun IncidentType?.label(): String {
    val type = this ?: return "-"
    if (type.title.values.isEmpty() && type.title.single.isNullOrBlank()) return "-"
    return type.title.resolve(currentLanguageCode).ifEmpty { "-" }
}

/** The name an incident type picker shows. */
@Composable
internal fun IncidentType.pickerName(): String = name(currentLanguageCode)

/** One answer of a side: its state, its words, when, and its files. */
@Composable
internal fun IncidentResponseCard(
    response: IncidentResponseEntry,
    formats: IncidentFormats,
    now: Instant,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.small,
        color = MaterialTheme.colorScheme.surfaceContainer,
    ) {
        Column(modifier = Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            LabelledStatus(stringResource(R.string.action_status), response.action)
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall), modifier = Modifier.semantics(mergeDescendants = true) {}) {
                Text(stringResource(R.string.response_label), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(response.response?.trim()?.takeIf { it.isNotEmpty() } ?: "-", style = MaterialTheme.typography.bodyMedium)
            }
            Text(formats.dateTime(response.updatedAt, now), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (response.document.isNotEmpty()) {
                Text(stringResource(R.string.attachments, response.document.size), style = MaterialTheme.typography.titleSmall)
                AttachmentTiles(items = attachmentItems(response.document, fileUrl), onOpen = onOpenFile)
            }
        }
    }
}
