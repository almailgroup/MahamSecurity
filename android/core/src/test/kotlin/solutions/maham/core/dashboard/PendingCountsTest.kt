package solutions.maham.core.dashboard

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user

@OptIn(ExperimentalCoroutinesApi::class)
class PendingCountsTest {

    private class FakeDashboard : DashboardRepository {
        var calls = 0
        var answer: suspend () -> DashboardSummary = { DashboardSummary() }

        override suspend fun summary(): DashboardSummary {
            calls++
            return answer()
        }
    }

    private val dashboard = FakeDashboard()
    private val session = MutableStateFlow<SessionState>(SessionState.SignedOut)
    private val counts = PendingCounts(dashboard) { session.value.user }

    private fun signIn(type: AccountType, id: String = "user-1") {
        session.value = SessionState.SignedIn(User(id = id, accountType = type))
    }

    @Test
    fun `nothing is asked while nobody is signed in`() = runTest {
        counts.refresh()

        assertEquals(0, dashboard.calls)
        assertNull(counts.summary.value)
    }

    @Test
    fun `a guard gets an empty summary without a request`() = runTest {
        signIn(AccountType.GUARD)

        counts.refresh()

        assertEquals(0, dashboard.calls)
        assertEquals(DashboardSummary(), counts.summary.value)
    }

    @Test
    fun `the company, a company role and a site supervisor get the server's numbers`() = runTest {
        dashboard.answer = { DashboardSummary(pendingProfileRequests = 3) }

        listOf(AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.SITE_SUPERVISOR).forEach { type ->
            signIn(type)
            counts.refresh()
            assertEquals(type.name, 3, counts.summary.value?.pendingProfileRequests)
        }
        assertEquals(3, dashboard.calls)
    }

    @Test
    fun `a failed refresh keeps the last numbers and throws nothing`() = runTest {
        signIn(AccountType.COMPANY)
        dashboard.answer = { DashboardSummary(pendingSiteTasks = 2) }
        counts.refresh()

        dashboard.answer = { throw ApiException.NoConnection() }
        counts.refresh()

        assertEquals(2, counts.summary.value?.pendingSiteTasks)
    }

    @Test
    fun `the numbers go when the session ends`() = runTest {
        signIn(AccountType.COMPANY)
        counts.refresh()

        counts.onSessionEnded()

        assertNull(counts.summary.value)
    }

    @Test
    fun `an answer that arrives after the user has changed is dropped`() = runTest {
        signIn(AccountType.COMPANY, id = "first")
        val gate = CompletableDeferred<DashboardSummary>()
        dashboard.answer = { gate.await() }

        val refresh = launch(UnconfinedTestDispatcher(testScheduler)) { counts.refresh() }
        counts.onSessionEnded()
        signIn(AccountType.SITE_SUPERVISOR, id = "second")
        gate.complete(DashboardSummary(pendingProfileRequests = 9))
        refresh.join()

        assertNull(counts.summary.value)
    }
}
