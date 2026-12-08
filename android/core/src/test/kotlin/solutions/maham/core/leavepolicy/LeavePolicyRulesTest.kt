package solutions.maham.core.leavepolicy

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LeavePolicyRulesTest {

    private val sick = CompanyLeaveType(id = "t-1", name = "Sick", code = "SL", daysPerYear = 12)
    private val unpaid = CompanyLeaveType(id = "t-2", name = "Unpaid", code = "UL", isPaid = false, isActive = false, daysPerYear = 30)

    @Test
    fun theFieldsTakeWhatTheFlutterFieldsTake_andDaysReadAsTheScreensWriteThem() {
        assertEquals("Sick leave ", LeavePolicyRules.leaveName("Sick leave 2!"))
        assertEquals("ABCDEF", LeavePolicyRules.leaveCode("AB-CD1EFG"))
        assertEquals("3", LeavePolicyRules.number(3.0))
        assertEquals("1.5", LeavePolicyRules.number(1.5))
        assertEquals("0", LeavePolicyRules.number(null))
        assertEquals("01/04/2026", LeavePolicyRules.dayText(LocalDate.of(2026, 4, 1)))
        assertEquals(LocalDate.of(2027, 3, 31), LeavePolicyRules.endDay(LocalDate.of(2026, 4, 1)))
        assertEquals(LocalDate.of(2025, 2, 28), LeavePolicyRules.endDay(LocalDate.of(2024, 2, 29)))
        assertNull(LeaveYearType.of("weekly"))
        assertEquals(LeaveYearType.ANNIVERSARY, LeaveYearType.of(" Anniversary "))
    }

    @Test
    fun theTypeFilter_searchesNameAndCode_andChecksStatusAndPay() {
        val types = listOf(sick, unpaid)

        assertEquals(types, LeaveTypeFilter().apply(types, " "))
        assertEquals(listOf(unpaid), LeaveTypeFilter().apply(types, "ul"))
        assertEquals(listOf(sick), LeaveTypeFilter(status = LeaveTypeStatusFilter.ACTIVE).apply(types, ""))
        assertEquals(listOf(unpaid), LeaveTypeFilter(pay = LeaveTypePayFilter.UNPAID).apply(types, ""))
        assertTrue(LeaveTypeFilter(pay = LeaveTypePayFilter.PAID).isApplied)
        assertFalse(LeaveTypeFilter().isApplied)
    }

    @Test
    fun theTypeForm_needsANameAndDays_andKeepsWholeRulesOnlyWhileNoticeIsRequired() {
        val empty = LeaveTypeFormValues.of(null)
        assertEquals(setOf(LeaveTypeFormError.NAME_REQUIRED, LeaveTypeFormError.DAYS_INVALID), empty.errors)
        assertEquals(listOf(NoticeRuleText()), empty.rules)
        assertNull(empty.build(null) { "new" })

        val typed = empty.copy(
            name = " Sick ",
            code = "sl",
            daysPerYear = "12",
            eligibleAfterDays = "",
            advanceNoticeRequired = true,
            rules = listOf(NoticeRuleText("3", "2"), NoticeRuleText("4", "")),
        )
        assertEquals(
            CompanyLeaveType(id = "new", name = "Sick", code = "SL", daysPerYear = 12, advanceNoticeRequired = true, noticeRules = listOf(LeaveNoticeRule(3.0, 2))),
            typed.build(null) { "new" },
        )
        assertEquals(emptyList<LeaveNoticeRule>(), typed.copy(advanceNoticeRequired = false).build(null) { "new" }?.noticeRules)

        val stored = unpaid.copy(noticeRules = listOf(LeaveNoticeRule(1.5, 1)), advanceNoticeRequired = true)
        val edit = LeaveTypeFormValues.of(stored)
        assertEquals(listOf(NoticeRuleText("1.5", "1")), edit.rules)
        val rebuilt = edit.copy(rules = listOf(NoticeRuleText("2", "1"))).build(stored) { "unused" }
        assertEquals("t-2", rebuilt?.id)
        assertEquals(false, rebuilt?.isActive)
        assertTrue(stored.hasSameDetails(stored.copy(isActive = true)))
        assertFalse(stored.hasSameDetails(rebuilt!!))
    }
}
