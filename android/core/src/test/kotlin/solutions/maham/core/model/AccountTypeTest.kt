package solutions.maham.core.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AccountTypeTest {

    private fun typesWhere(predicate: (AccountType) -> Boolean): Set<Int> =
        AccountType.entries.filter(predicate).map { it.value }.toSet()

    @Test
    fun rawValues_matchTheServer() {
        assertEquals(
            mapOf(
                "ADMIN" to 1, "SUB_ADMIN" to 2, "COMPANY" to 3, "COMPANY_ROLE" to 4, "GUARD" to 5,
                "SITE_MANAGEMENT" to 6, "SITE_SUPERVISOR" to 8, "UNKNOWN" to 0,
            ),
            AccountType.entries.associate { it.name to it.value },
        )
        assertEquals(mapOf("MOBILE" to 1, "EMAIL" to 2), LoginType.entries.associate { it.name to it.value })
        assertEquals(
            mapOf("FORGOT_PASSWORD" to 1, "VERIFY_OLD_CREDENTIAL" to 2, "VERIFY_NEW_CREDENTIAL" to 3),
            OtpPurpose.entries.associate { it.name to it.value },
        )
    }

    @Test
    fun fromValue() {
        assertEquals(AccountType.GUARD, AccountType.fromValue(5))
        assertEquals(AccountType.SITE_SUPERVISOR, AccountType.fromValue(8))
        assertEquals(AccountType.UNKNOWN, AccountType.fromValue(7))
        assertEquals(AccountType.UNKNOWN, AccountType.fromValue(0))
        assertEquals(AccountType.UNKNOWN, AccountType.fromValue(null))
    }

    @Test
    fun onlyFourTypesMayUseTheMobileApp() {
        assertEquals(setOf(3, 4, 5, 8), typesWhere { it.allowsMobileAppLogin })
    }

    @Test
    fun typeSwitches_matchTheFlutterGetters() {
        assertEquals(setOf(3, 4), typesWhere { it.showsSiteFilterInLists })
        assertEquals(setOf(3, 4, 8), typesWhere { it.showsTaskAssigneeTypeFilter })
        assertEquals(setOf(3, 4, 8), typesWhere { it.showsIncidentReportTypeTabs })
        assertEquals(setOf(3, 4, 8), typesWhere { it.showsComplaintTypeTabs })
        assertEquals(setOf(0, 1, 2, 3, 4, 5, 6), typesWhere { it.showsSelfieReminderSettings })
        assertEquals(setOf(3, 4, 8), typesWhere { it.appliesLeaveOnBehalfOfEmployee })
        assertEquals(setOf(4), typesWhere { it.usesRolePermissions })
    }

    @Test
    fun permissions_bindOnlyTheCompanyRole() {
        val granted = listOf("employee_list", "policy_List")

        assertTrue(AccountType.COMPANY_ROLE.isAllowed(Permission.EMPLOYEE_LIST, granted))
        assertFalse(AccountType.COMPANY_ROLE.isAllowed(Permission.EMPLOYEE_ADD, granted))
        assertFalse(AccountType.COMPANY_ROLE.isAllowed(Permission.EMPLOYEE_LIST, emptyList()))
        for (type in listOf(AccountType.COMPANY, AccountType.GUARD, AccountType.SITE_SUPERVISOR)) {
            assertTrue(type.isAllowed(Permission.EMPLOYEE_ADD, emptyList()))
            assertTrue(type.isAllowedAny(listOf(Permission.EMPLOYEE_ADD), emptyList()))
        }

        val policyKeys = listOf(Permission.POLICY_CREATE_LIST, Permission.POLICY_LIST, Permission.POLICY_LIST_ALT)
        assertTrue(AccountType.COMPANY_ROLE.isAllowedAny(policyKeys, granted))
        assertFalse(AccountType.COMPANY_ROLE.isAllowedAny(policyKeys, listOf("employee_list")))
        assertFalse(AccountType.COMPANY_ROLE.isAllowedAny(emptyList(), granted))
        // The key is compared exactly; the two spellings are two permissions.
        assertFalse(AccountType.COMPANY_ROLE.isAllowed(Permission.POLICY_LIST, granted))
    }

    @Test
    fun permissionKeys_areCompleteAndExact() {
        assertEquals(171, Permission.entries.size)
        assertEquals(171, Permission.entries.map { it.key }.toSet().size)
        assertTrue(Permission.entries.all { it.key == it.key.trim() && it.key.isNotEmpty() })

        assertEquals("company_dashboard", Permission.entries.first().key)
        assertEquals("missed_selfie_send", Permission.entries.last().key)
        assertEquals("policy_list", Permission.POLICY_LIST.key)
        assertEquals("policy_List", Permission.POLICY_LIST_ALT.key)
        assertEquals("policy_status", Permission.POLICY_STATUS.key)
        assertEquals("status_policy", Permission.POLICY_STATUS_ALT.key)
        assertEquals("incident_report_add_edit_responce", Permission.INCIDENT_REPORT_ADD_EDIT_RESPONSE.key)
        assertEquals("account_delete_req_list", Permission.ACCOUNT_DELETE_REQUEST_LIST.key)
        assertEquals("view_request_profile_list", Permission.PROFILE_UPDATE_REQUEST_LIST.key)
        assertEquals("request_profile_status_action", Permission.PROFILE_UPDATE_REQUEST_MANAGE.key)
        assertEquals("status_news", Permission.NEWS_STATUS.key)
        assertEquals("supervisor_employee_changes_password", Permission.SUPERVISOR_EMPLOYEE_CHANGES_PASSWORD.key)
        assertEquals("company_changes_password", Permission.COMPANY_CHANGES_PASSWORD.key)

        // The keys the server seeds at start are all known to the app.
        val seeded = listOf(
            "grace_setting_view", "grace_setting_update", "site_supervisor_list", "site_supervisor_view",
            "site_supervisor_add", "site_supervisor_update", "site_supervisor_delete",
            "site_supervisor_changes_password", "peer_verification_list", "peer_verification_view",
            "peer_verification_add", "peer_verification_update", "peer_verification_close",
            "missed_selfie_list", "missed_selfie_send",
        )
        assertTrue(seeded.all { Permission.fromKey(it) != null })
    }

    @Test
    fun fromKey_isExact() {
        assertEquals(Permission.EMPLOYEE_LIST, Permission.fromKey("employee_list"))
        assertEquals(Permission.POLICY_LIST_ALT, Permission.fromKey("policy_List"))
        assertNull(Permission.fromKey("guard_list"))
        assertNull(Permission.fromKey("Employee_List"))
        assertNull(Permission.fromKey(""))
    }
}
