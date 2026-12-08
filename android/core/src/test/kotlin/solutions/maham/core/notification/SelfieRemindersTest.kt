package solutions.maham.core.notification

import java.time.ZoneId
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationType

class SelfieRemindersTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")

    // 01:30 on the 10th in Kuwait, still the 9th in UTC.
    private val now = Instant.parse("2026-03-09T22:30:00Z")

    private fun reminder(
        id: String,
        type: NotificationType = NotificationType.ATTENDANCE_ALERT,
        createdAt: Instant? = now - 10.minutes,
        isRead: Boolean? = false,
    ) = AppNotification(
        id = id,
        notificationType = type.value,
        isRead = isRead,
        createdAt = createdAt,
        attendanceId = "att-1",
        selfieReminderId = "rem-1",
    )

    private fun pending(vararg notifications: AppNotification, viewer: AccountType = AccountType.GUARD) =
        SelfieReminders.pending(notifications.toList(), viewer, now, kuwait)

    @Test
    fun `the first unread reminder of today is the one to show`() {
        val task = AppNotification(id = "task", notificationType = NotificationType.TASK_SCHEDULE.value, createdAt = now)

        assertEquals("r-1", pending(task, reminder("r-1"), reminder("r-2"))?.id)
    }

    @Test
    fun `the warning counts as a reminder`() {
        assertEquals("w-1", pending(reminder("w-1", type = NotificationType.SELFIE_REMINDER_WARNING))?.id)
    }

    @Test
    fun `a read reminder, one of yesterday on the company's clock, or one without a date is not shown`() {
        assertNull(pending(reminder("read", isRead = true)))
        assertNull("23:30 the day before in Kuwait", pending(reminder("old", createdAt = now - 2.hours)))
        assertNull(pending(reminder("undated", createdAt = null)))
    }

    @Test
    fun `a site supervisor gets the card, the company side does not`() {
        assertEquals("r-1", pending(reminder("r-1"), viewer = AccountType.SITE_SUPERVISOR)?.id)
        assertNull(pending(reminder("r-1"), viewer = AccountType.COMPANY))
        assertNull(pending(reminder("r-1"), viewer = AccountType.COMPANY_ROLE))
    }

    @Test
    fun `the reminders a supervisor reviews are not the guard's to answer`() {
        assertNull(pending(reminder("review", type = NotificationType.SELFIE_REMINDER_NEEDS_REVIEW)))
    }
}
