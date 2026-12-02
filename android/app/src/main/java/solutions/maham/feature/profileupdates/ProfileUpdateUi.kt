package solutions.maham.feature.profileupdates

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.profile.Gender
import solutions.maham.core.time.toJavaInstant
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

@get:StringRes
internal val ProfileUpdateStatus.labelRes: Int
    get() = when (this) {
        ProfileUpdateStatus.PENDING -> R.string.pending
        ProfileUpdateStatus.APPROVED -> R.string.attendance_approval_approved
        ProfileUpdateStatus.REJECTED -> R.string.rejected
        ProfileUpdateStatus.ESCALATED -> R.string.escalated
    }

internal val ProfileUpdateStatus.tone: StatusTone
    get() = when (this) {
        ProfileUpdateStatus.PENDING -> StatusTone.PENDING
        ProfileUpdateStatus.APPROVED -> StatusTone.SUCCESS
        ProfileUpdateStatus.REJECTED -> StatusTone.DANGER
        ProfileUpdateStatus.ESCALATED -> StatusTone.INFO
    }

/** A step with its name; a step without a value reads as pending, as in the Flutter screens. */
@Composable
internal fun StepStatus(@StringRes labelRes: Int, status: ProfileUpdateStatus?, modifier: Modifier = Modifier) {
    val shown = status ?: ProfileUpdateStatus.PENDING
    Row(
        modifier = modifier.semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("${stringResource(labelRes)}:", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        StatusChip(label = stringResource(shown.labelRes), tone = shown.tone)
    }
}

/** The name of a requested field, from the app's translations. */
@Composable
internal fun fieldLabel(key: String): String = when (key) {
    "name" -> stringResource(R.string.full_name)
    "email" -> stringResource(R.string.email_address)
    "mobile" -> stringResource(R.string.phone_number)
    "profileImage" -> stringResource(R.string.profile_update_field_profile_image)
    "gender" -> stringResource(R.string.gender)
    "dateOfBirth" -> stringResource(R.string.date_of_birth)
    "height" -> stringResource(R.string.height)
    "weight" -> stringResource(R.string.weight)
    "nationality" -> stringResource(R.string.nationality_label)
    "civilId" -> stringResource(R.string.civil_id)
    "civilIdExpiryDate" -> stringResource(R.string.civil_id_expiry_date_label)
    "passportNumber" -> stringResource(R.string.passport_number)
    "passportExpiryDate" -> stringResource(R.string.passport_expiry_date)
    "drivingLicence" -> stringResource(R.string.driving_licence_number)
    "drivingLicenceExpiryDate" -> stringResource(R.string.driving_licence_expiry_date)
    "presentAddress" -> stringResource(R.string.present_address_label)
    "permanentAddress" -> stringResource(R.string.permanent_address)
    "qualification" -> stringResource(R.string.qualification)
    "experience" -> stringResource(R.string.experience)
    // A field the server may add later reads as its name split into words.
    else -> key.replace(Regex("([A-Z])"), " $1").trim().replaceFirstChar { it.uppercase() }
}

/**
 * A requested or current value as text: a gender in the app's language, a stored date as its
 * day (`01 Jan 2000`), anything else as the server wrote it; `—` when there is none.
 */
@Composable
internal fun fieldValue(key: String, value: String?): String {
    val text = value?.trim().orEmpty()
    if (text.isEmpty()) return "—"
    if (key == "gender") {
        return when (Gender.of(text)) {
            Gender.MALE -> stringResource(R.string.male)
            Gender.FEMALE -> stringResource(R.string.female)
            Gender.OTHER -> stringResource(R.string.other)
            null -> text
        }
    }
    if ('T' in text) {
        val instant = try {
            Instant.parse(text)
        } catch (_: IllegalArgumentException) {
            null
        }
        // The server writes a day as its UTC midnight.
        if (instant != null) {
            return instant.toJavaInstant().atZone(ZoneOffset.UTC).toLocalDate().format(DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale))
        }
    }
    return text
}
