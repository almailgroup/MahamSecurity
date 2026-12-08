package solutions.maham.core.broadcast

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class BroadcastRulesTest {

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    @Test
    fun `the form needs the add key, the list's buttons the list key too`() {
        assertTrue(role(Permission.COMPANY_SEND_NOTIFICATION_ADD).allows(BroadcastRules.NOTIFICATION_FORM))
        assertFalse(role(Permission.COMPANY_SEND_NOTIFICATION_ADD).allows(BroadcastRules.NOTIFICATION_SEND))
        assertTrue(role(Permission.COMPANY_SEND_EMAIL_ADD).allows(BroadcastRules.EMAIL_FORM))
        assertFalse(role(Permission.COMPANY_SEND_EMAIL_ADD).allows(BroadcastRules.EMAIL_SEND))
        assertTrue(role(Permission.COMPANY_SEND_EMAIL_LIST, Permission.COMPANY_SEND_EMAIL_ADD).allows(BroadcastRules.EMAIL_SEND))
        assertFalse(Access(AccountType.GUARD, emptySet()).allows(BroadcastRules.EMAIL_LIST))
    }

    @Test
    fun `targets read their server values, old site records as supervisors`() {
        assertEquals(BroadcastTarget.SITE_SUPERVISOR, BroadcastTarget.of("site"))
        assertEquals(BroadcastTarget.EMPLOYEE, BroadcastTarget.of("guard"))
        assertEquals(BroadcastTarget.SITE_MANAGEMENT, BroadcastTarget.of("site_management"))
        assertNull(BroadcastTarget.of("other"))
        assertEquals(BroadcastTarget.EMPLOYEE, SentEmail(targetType = "employee").target)
    }

    @Test
    fun `select all ticks every choice and clears them again`() {
        var pick = BroadcastPick(listOf("a", "b"), emptyList())
        pick = pick.toggle("a")
        assertFalse(pick.isAllChosen)
        pick = pick.toggleAll()
        assertTrue(pick.isAllChosen)
        assertEquals(listOf("a", "b"), pick.chosen)
        assertTrue(pick.toggleAll().chosen.isEmpty())
        assertFalse(BroadcastPick(emptyList(), emptyList()).isAllChosen)
    }

    @Test
    fun `a site or an employee shows its email first, a supervisor its name`() {
        assertEquals(BroadcastChoice("s-1", "gate@example.com"), BroadcastChoice.emailFirst(BroadcastOption("s-1", "Gate", "gate@example.com")))
        assertEquals(BroadcastChoice("s-2", "Harbour"), BroadcastChoice.emailFirst(BroadcastOption("s-2", "Harbour", "")))
        assertEquals(BroadcastChoice("sv-1", "-"), BroadcastChoice.nameOnly(BroadcastOption("sv-1", null, "x@example.com")))
        assertNull(BroadcastChoice.nameOnly(BroadcastOption(null, "Nobody")))
    }

    @Test
    fun `the email filter keeps its range forwards and becomes the list's query`() {
        val may1 = LocalDate.of(2026, 5, 1)
        val may9 = LocalDate.of(2026, 5, 9)
        var filter = SentEmailFilter().withFromDate(may9).withToDate(may1)
        assertNull(filter.fromDate)
        assertEquals(may1, filter.toDate)
        filter = filter.withFromDate(may9)
        assertNull(filter.toDate)
        assertFalse(SentEmailFilter().isApplied)

        filter = SentEmailFilter(BroadcastTarget.SITE_SUPERVISOR, may1, may9)
        assertTrue(filter.isApplied)
        assertEquals(SentEmailQuery("Drill", BroadcastTarget.SITE_SUPERVISOR, "2026-05-01", "2026-05-09"), filter.query("  Drill "))
        assertNull(SentEmailFilter().query("   ").search)
        assertEquals(listOf(null) + BroadcastRules.TARGETS, SentEmailFilter.TARGETS)
    }

    @Test
    fun `an email card shows its text without formats, on one line`() {
        val email = SentEmail(
            description = "<p><strong>Gate</strong> closes</p><ul><li>at noon</li></ul>",
            contents = mapOf("ar" to BroadcastContent(description = "<p>نص</p>")),
            attachments = listOf(SentEmailAttachment(path = " a.pdf "), SentEmailAttachment(fileName = "lost.pdf")),
        )
        assertEquals("Gate closes at noon", email.preview("en"))
        assertEquals("نص", email.preview("ar"))
        assertEquals("", SentEmail().preview("en"))
        assertEquals(listOf("a.pdf"), email.storedAttachments.map { it.storedPath })
    }

    @Test
    fun `an email takes up to six pictures and documents of thirty megabytes`() {
        val rules = BroadcastRules.EMAIL_FILE_RULES
        assertEquals(6, rules.maxCount)
        assertEquals(30, rules.maxSizeMb)
        assertTrue("webp" in rules.extensions)
        assertFalse("mp4" in rules.extensions)
    }
}
