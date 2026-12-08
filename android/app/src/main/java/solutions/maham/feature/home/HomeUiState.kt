package solutions.maham.feature.home

import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.dashboard.PendingRow
import solutions.maham.core.dashboard.TodayCount
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.home.AvailabilityState
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeShortcut
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.GeoPoint

/**
 * The home screen.
 *
 * @property name empty until the profile is known.
 * @property address where the phone is, as one line; empty when unknown or not allowed.
 * @property zone the company's clock, on which every date and time of the screen is shown.
 * @property isRefreshing the user pulled to refresh and the answers are not all in yet.
 * @property showsLocationDenied the SOS button was pressed without the location permission.
 */
data class HomeUiState(
    val name: String = "",
    val imageUrl: String? = null,
    val address: String = "",
    val unreadCount: Int = 0,
    val showsSosButton: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val body: HomeBody = HomeBody.Loading,
    val isRefreshing: Boolean = false,
    val showsLocationDenied: Boolean = false,
)

sealed interface HomeBody {

    /** The first answers are not in yet. */
    data object Loading : HomeBody

    /** The dashboard could not be loaded and there is nothing older to show. */
    data class Failed(val error: Throwable) : HomeBody

    /** A company role without the dashboard permission. */
    data object AccessDenied : HomeBody

    /**
     * The home of a company, a company role and a site supervisor.
     *
     * @property attendance, [schedule] only for a site supervisor, who checks in.
     * @property sites null for a site supervisor.
     * @property availability null when the account may not see it.
     * @property selfieReminder only for a site supervisor.
     * @property pending what waits for this account, by kind; empty while nothing waits.
     * @property today today's attendance figures; null when the account may not list attendance.
     */
    data class Dashboard(
        val sosAlerts: List<SosAlertUi> = emptyList(),
        val selfieReminder: SelfieReminderUi? = null,
        val attendance: AttendanceCardUi? = null,
        val schedule: ScheduleCardUi? = null,
        val showsCeoWarning: Boolean = false,
        val sites: CountCardUi? = null,
        val employees: CountCardUi = CountCardUi(),
        val shortcuts: List<HomeShortcut> = emptyList(),
        val availability: AvailabilityState? = null,
        val pending: List<PendingRow> = emptyList(),
        val today: List<TodayCount>? = null,
    ) : HomeBody

    /** The home of a guard. */
    data class Guard(
        val sosAlerts: List<SosAlertUi> = emptyList(),
        val selfieReminder: SelfieReminderUi? = null,
        val attendance: AttendanceCardUi = AttendanceCardUi(),
        val shortcuts: List<GuardShortcut> = emptyList(),
        val schedule: ScheduleCardUi = ScheduleCardUi.Loading,
    ) : HomeBody
}

/** @property today the ones created today. */
data class CountCardUi(val total: Int = 0, val today: Int = 0)

/**
 * @property isKnown false until the attendance has been loaded once; until then the card does
 *   not claim that the user is not checked in.
 * @property showsAction the check-in button is offered once the server has said whether a
 *   schedule is running.
 * @property blocker what stopped the last tap on the button, said under it with its next step.
 */
data class AttendanceCardUi(
    val status: AttendanceStatus = AttendanceStatus(),
    val isKnown: Boolean = false,
    val showsAction: Boolean = false,
    val blocker: PunchBlocker? = null,
)

/**
 * An unread selfie reminder of today, shown above the attendance card so that it is answered
 * from Home, also when the push was missed. It says what the notification says.
 *
 * @property viewer, [viewerId] who reads it, for the wording of the notification.
 */
data class SelfieReminderUi(
    val notification: AppNotification,
    val viewer: AccountType?,
    val viewerId: String?,
)

sealed interface ScheduleCardUi {
    data object Loading : ScheduleCardUi

    data object Empty : ScheduleCardUi

    /** Today's schedules could not be loaded for lack of a connection. */
    data object Offline : ScheduleCardUi

    /** @property detailsId the schedule the info button opens. */
    data class Shifts(val entries: List<ScheduleEntryUi>, val detailsId: String?) : ScheduleCardUi
}

/**
 * One schedule on the card.
 *
 * @property shiftName empty when the schedule has no named shift.
 * @property period shown in place of the shift times when the shift is not known: the days the
 *   running schedule covers.
 * @property location where the site is, for "View on map"; only today's schedules carry it.
 */
data class ScheduleEntryUi(
    val shiftName: String = "",
    val startTime: String = "",
    val endTime: String = "",
    val period: SchedulePeriod? = null,
    val siteName: String = "",
    val address: String = "",
    val location: GeoPoint? = null,
)

data class SchedulePeriod(val from: Instant?, val to: Instant?)

/**
 * An SOS alert on the home screen.
 *
 * @property senderName null when the server names nobody.
 * @property role the sender's employee type when it has a title, else null and [senderType] names the role.
 */
data class SosAlertUi(
    val id: String,
    val senderName: String?,
    val senderImageUrl: String?,
    val role: String?,
    val senderType: AccountType?,
    val message: String?,
    val address: String?,
    val raisedAt: Instant?,
)

/** What the screen has to do once, outside its state. */
sealed interface HomeEvent {
    data object OpenSos : HomeEvent

    /** The checks of the attendance card's button have passed: the scanner opens. */
    data class StartAttendance(val checkOut: Boolean) : HomeEvent

    /** Opens the screen of [route], such as the profile or a selfie reminder. */
    data class Open(val route: Any) : HomeEvent

    /** The phone's location settings, the next step when location is switched off. */
    data object OpenLocationSettings : HomeEvent
}
