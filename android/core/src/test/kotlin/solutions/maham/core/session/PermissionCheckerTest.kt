package solutions.maham.core.session

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.SignInIdentifier

@OptIn(ExperimentalCoroutinesApi::class)
class PermissionCheckerTest {

    private val session = MutableStateFlow<SessionState>(SessionState.Launching)
    private val checker = PermissionChecker(session)

    private val siteCard = AccessRule(
        accountTypes = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE),
        permissions = listOf(Permission.SITE_LIST),
    )
    private val addEmployeeButton = AccessRule(permissions = listOf(Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD))

    @Test
    fun `the company owner passes every key check without holding any key`() {
        session.value = signedIn(AccountType.COMPANY)

        assertTrue(Permission.entries.all(checker::isAllowed))
        assertTrue(checker.isAllowedAny(Permission.POLICY_LIST, Permission.POLICY_LIST_ALT))
        assertTrue(checker.isAllowedAll(Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD))
        assertTrue(checker.isAllowed(siteCard))
        assertTrue(checker.isAllowed(addEmployeeButton))
    }

    @Test
    fun `a site supervisor passes every key check and is held back only by account type`() {
        session.value = signedIn(AccountType.SITE_SUPERVISOR)

        assertTrue(Permission.entries.all(checker::isAllowed))
        assertTrue(checker.isAllowedAll(Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD))
        assertFalse("the Site card is for the company and its staff", checker.isAllowed(siteCard))
        assertTrue(checker.isAllowed(AccessRule(setOf(AccountType.SITE_SUPERVISOR))))
    }

    @Test
    fun `a guard passes every key check and is held back only by account type`() {
        session.value = signedIn(AccountType.GUARD)

        assertTrue(Permission.entries.all(checker::isAllowed))
        assertTrue(checker.isAllowedAny(Permission.SITE_LIST))
        assertFalse(checker.isAllowed(siteCard))
        assertTrue(checker.isAllowed(AccessRule(setOf(AccountType.GUARD, AccountType.SITE_SUPERVISOR))))
    }

    @Test
    fun `a company role is allowed exactly the keys of its role`() {
        session.value = signedIn(AccountType.COMPANY_ROLE, "company_dashboard", "employee_list", "site_list")

        assertTrue(checker.isAllowed(Permission.COMPANY_DASHBOARD))
        assertTrue(checker.isAllowed(Permission.EMPLOYEE_LIST))
        assertFalse(checker.isAllowed(Permission.EMPLOYEE_ADD))
        assertFalse(checker.isAllowed(Permission.SHIFTING_LIST))
        assertTrue(checker.isAllowed(siteCard))
    }

    @Test
    fun `a company role without keys is allowed nothing that needs a key`() {
        session.value = signedIn(AccountType.COMPANY_ROLE)

        assertTrue(Permission.entries.none(checker::isAllowed))
        assertFalse(checker.isAllowed(siteCard))
        assertTrue("a rule without keys is decided by the account type", checker.isAllowed(AccessRule(setOf(AccountType.COMPANY_ROLE))))
        assertTrue("an empty rule lets every signed-in account pass", checker.isAllowed(AccessRule()))
    }

    @Test
    fun `any and all differ for a company role`() {
        session.value = signedIn(AccountType.COMPANY_ROLE, "employee_list")

        assertTrue(checker.isAllowedAny(Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD))
        assertFalse(checker.isAllowedAll(Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD))
        assertFalse(checker.isAllowed(addEmployeeButton))
        assertTrue(checker.isAllowed(addEmployeeButton.copy(needsAll = false)))
        assertFalse(checker.isAllowedAny(Permission.SITE_LIST, Permission.SITE_ADD))
    }

    @Test
    fun `no keys asked means nothing to check, as in the Flutter guard`() {
        session.value = signedIn(AccountType.COMPANY_ROLE)

        assertTrue(checker.isAllowedAny())
        assertTrue(checker.isAllowedAll())
    }

    @Test
    fun `keys are compared by their exact spelling`() {
        session.value = signedIn(AccountType.COMPANY_ROLE, "policy_List", "incident_report_add_edit_responce")

        assertTrue(checker.isAllowed(Permission.POLICY_LIST_ALT))
        assertFalse(checker.isAllowed(Permission.POLICY_LIST))
        assertTrue(checker.isAllowed(Permission.fromKey("incident_report_add_edit_responce")!!))
    }

    @Test
    fun `a key the app does not know is carried without harm`() {
        session.value = signedIn(AccountType.COMPANY_ROLE, "guard_list", "employee_list")

        assertTrue(checker.isAllowed(Permission.EMPLOYEE_LIST))
        assertEquals(setOf("guard_list", "employee_list"), checker.current.grantedKeys)
    }

    @Test
    fun `nobody signed in is allowed nothing`() {
        val notSignedIn = listOf(
            SessionState.Launching,
            SessionState.SignedOut,
            SessionState.TwoFactorPending(SignInIdentifier.Email("someone@example.com"), "password"),
        )
        for (state in notSignedIn) {
            session.value = state

            assertFalse(checker.current.isSignedIn)
            assertFalse(checker.isAllowed(Permission.COMPANY_DASHBOARD))
            assertFalse(checker.isAllowedAny())
            assertFalse(checker.isAllowedAll())
            assertFalse(checker.isAllowed(AccessRule()))
        }
    }

    @Test
    fun `access is published when the permissions change and not when they stay the same`() = runTest {
        val seen = mutableListOf<Access>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { checker.access.toList(seen) }

        session.value = signedIn(AccountType.COMPANY_ROLE, "employee_list")
        session.value = SessionState.SignedIn(user(AccountType.COMPANY_ROLE, name = "Renamed"), setOf("employee_list"))
        session.value = signedIn(AccountType.COMPANY_ROLE, "employee_list", "site_list")
        session.value = SessionState.SignedOut

        assertEquals(
            listOf(
                Access.NONE,
                Access(AccountType.COMPANY_ROLE, setOf("employee_list")),
                Access(AccountType.COMPANY_ROLE, setOf("employee_list", "site_list")),
                Access.NONE,
            ),
            seen,
        )
    }
}
