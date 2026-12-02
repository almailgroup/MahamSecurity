package solutions.maham.feature.deliveries

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.remember
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryAction
import solutions.maham.core.delivery.DeliveryOrigin
import solutions.maham.core.delivery.DeliveryProofError
import solutions.maham.core.delivery.DeliveryStatus
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale

/** How the delivery screens write times: on the company's clock, in the app's language. */
class DeliveryFormats(val zone: ZoneId, locale: Locale) {
    private val whenPattern = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm", locale)
    private val historyPattern = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)
    private val dayPattern = DateTimeFormatter.ofPattern("dd-MM-yyyy", locale)
    private val clockPattern = DateTimeFormatter.ofPattern("hh:mm a", locale)

    fun whenAt(instant: Instant?): String = instant?.at(zone)?.format(whenPattern).orEmpty()

    fun historyAt(instant: Instant?): String = instant?.at(zone)?.format(historyPattern).orEmpty()

    fun day(date: java.time.LocalDate): String = date.format(dayPattern)

    fun clock(time: java.time.LocalTime): String = time.format(clockPattern)
}

@Composable
internal fun rememberDeliveryFormats(zone: ZoneId): DeliveryFormats {
    val locale = currentLocale
    return remember(zone, locale) { DeliveryFormats(zone, locale) }
}

/** The app language's code, which picks the title of a delivery type. */
internal val currentLanguageCode: String
    @Composable
    @ReadOnlyComposable
    get() = AppLanguage.fromLanguageTag(currentLocale.toLanguageTag())?.code ?: AppLanguage.DEFAULT.code

@StringRes
internal fun deliveryStatusLabel(status: Int): Int = when (DeliveryStatus.of(status)) {
    DeliveryStatus.WAITING_FOR_GUARD -> R.string.delivery_status_waiting
    DeliveryStatus.EXPECTED -> R.string.delivery_status_expected
    DeliveryStatus.RECEIVED -> R.string.delivery_status_received
    DeliveryStatus.APPROVED -> R.string.delivery_status_approved
    DeliveryStatus.COMPLETED -> R.string.delivery_status_closed
    null -> R.string.delivery_title
}

/** The colours of the web's status badges: yellow, the brand, orange, indigo, green. */
internal fun deliveryStatusTone(status: Int): StatusTone = when (DeliveryStatus.of(status)) {
    DeliveryStatus.WAITING_FOR_GUARD -> StatusTone.PENDING
    DeliveryStatus.EXPECTED -> StatusTone.INFO
    DeliveryStatus.RECEIVED -> StatusTone.IN_PROGRESS
    DeliveryStatus.APPROVED -> StatusTone.INFO
    DeliveryStatus.COMPLETED -> StatusTone.SUCCESS
    null -> StatusTone.NEUTRAL
}

@StringRes
internal fun deliveryOriginLabel(origin: Int): Int =
    if (DeliveryOrigin.of(origin) == DeliveryOrigin.WALK_IN) R.string.delivery_walk_in else R.string.delivery_expected_origin

@StringRes
internal fun deliveryActionLabel(action: Int): Int = when (DeliveryAction.of(action)) {
    DeliveryAction.CREATED -> R.string.delivery_action_created
    DeliveryAction.ACCEPTED -> R.string.delivery_action_accepted
    DeliveryAction.REMINDED -> R.string.delivery_action_reminded
    DeliveryAction.RECEIVED -> R.string.delivery_action_received
    DeliveryAction.APPROVED -> R.string.delivery_action_approved
    DeliveryAction.COMPLETED -> R.string.delivery_action_closed
    DeliveryAction.ASSIGNED -> R.string.delivery_action_assigned
    null -> R.string.delivery_activity
}

/** The dot of a step of the history: green to start and end, blue on the way, orange when passed on. */
internal fun deliveryActionTone(action: Int): StatusTone = when (DeliveryAction.of(action)) {
    DeliveryAction.CREATED, DeliveryAction.COMPLETED -> StatusTone.SUCCESS
    DeliveryAction.ACCEPTED, DeliveryAction.RECEIVED, DeliveryAction.APPROVED -> StatusTone.INFO
    DeliveryAction.ASSIGNED -> StatusTone.IN_PROGRESS
    DeliveryAction.REMINDED -> StatusTone.PENDING
    null -> StatusTone.NEUTRAL
}

@StringRes
internal fun deliveryProofErrorText(error: DeliveryProofError): Int = when (error) {
    DeliveryProofError.TYPE_REQUIRED -> R.string.delivery_type_required
    DeliveryProofError.COMMENT_REQUIRED -> R.string.delivery_comment_required
    DeliveryProofError.ATTACHMENT_REQUIRED -> R.string.delivery_attachment_required
    DeliveryProofError.DATE_REQUIRED -> R.string.delivery_expected_date_required
    DeliveryProofError.TIME_REQUIRED -> R.string.delivery_expected_clock_required
    DeliveryProofError.EXPECTED_PAST -> R.string.delivery_expected_past
}
