package solutions.maham.core.home

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.Workforce

@OptIn(ExperimentalCoroutinesApi::class)
class AvailabilityOverviewTest {

    private class FakeHome : HomeRepository {
        val calls = mutableListOf<String>()
        var answer: suspend (daysLeft: String, workforce: Workforce) -> List<EmployeeAvailability> = { _, _ -> emptyList() }

        override suspend fun employeeAvailability(daysLeft: String, workforce: Workforce, limit: Int): List<EmployeeAvailability> {
            calls += "$daysLeft/$workforce/$limit"
            return answer(daysLeft, workforce)
        }

        override suspend fun dashboard(): DashboardData = error("not part of this test")

        override suspend fun runningSchedule(): RunningSchedule = error("not part of this test")

        override suspend fun assignedShifts(fromDate: String, toDate: String): List<AssignedShift> = error("not part of this test")

        override suspend fun attendance(fromDate: String, toDate: String): List<DailyAttendance> = error("not part of this test")
    }

    private val home = FakeHome()
    private val overview = AvailabilityOverview(home)

    private fun person(name: String) = EmployeeAvailability(guardId = name, guardName = name)

    @Test
    fun `both lists of the employees are asked for, five each`() = runTest {
        home.answer = { daysLeft, _ -> listOf(person(if (daysLeft == "free") "Free Omar" else "Soon Sara")) }

        overview.load()

        assertEquals(setOf("free/EMPLOYEES/5", "7/EMPLOYEES/5"), home.calls.toSet())
        val state = overview.state.value
        assertEquals(Workforce.EMPLOYEES, state.workforce)
        assertEquals(listOf("Free Omar"), state.free.map { it.guardName })
        assertEquals(listOf("Soon Sara"), state.freeingUp.map { it.guardName })
        assertFalse(state.isLoading)
    }

    @Test
    fun `switching to the site supervisors empties the lists until the answer is in`() = runTest(UnconfinedTestDispatcher()) {
        home.answer = { _, _ -> listOf(person("Omar")) }
        overview.load()
        val gate = CompletableDeferred<Unit>()
        home.answer = { _, _ ->
            gate.await()
            listOf(person("Supervisor Huda"))
        }

        val loading = launch { overview.load(Workforce.SITE_SUPERVISORS) }

        assertEquals(Workforce.SITE_SUPERVISORS, overview.state.value.workforce)
        assertTrue(overview.state.value.isLoading)
        assertTrue(overview.state.value.free.isEmpty())
        gate.complete(Unit)
        loading.join()
        assertEquals(listOf("Supervisor Huda"), overview.state.value.free.map { it.guardName })
        assertTrue("7/SITE_SUPERVISORS/5" in home.calls)
    }

    @Test
    fun `a refresh keeps the lists on screen while it loads`() = runTest(UnconfinedTestDispatcher()) {
        home.answer = { _, _ -> listOf(person("Omar")) }
        overview.load()
        val gate = CompletableDeferred<Unit>()
        home.answer = { _, _ ->
            gate.await()
            listOf(person("Omar"), person("Sara"))
        }

        val loading = launch { overview.load() }

        assertTrue(overview.state.value.isLoading)
        assertEquals(1, overview.state.value.free.size)
        gate.complete(Unit)
        loading.join()
        assertEquals(2, overview.state.value.free.size)
    }

    @Test
    fun `a second load of the same workforce does nothing while the first runs`() = runTest(UnconfinedTestDispatcher()) {
        val gate = CompletableDeferred<Unit>()
        home.answer = { _, _ ->
            gate.await()
            emptyList()
        }
        val first = launch { overview.load() }

        overview.load()

        assertEquals(2, home.calls.size)
        gate.complete(Unit)
        first.join()
    }

    @Test
    fun `the answer for a workforce the user has left is dropped`() = runTest(UnconfinedTestDispatcher()) {
        val employees = CompletableDeferred<Unit>()
        home.answer = { _, workforce ->
            if (workforce == Workforce.EMPLOYEES) {
                employees.await()
                listOf(person("Late Employee"))
            } else {
                listOf(person("Supervisor Huda"))
            }
        }
        val first = launch { overview.load(Workforce.EMPLOYEES) }

        overview.load(Workforce.SITE_SUPERVISORS)
        employees.complete(Unit)
        first.join()

        assertEquals(Workforce.SITE_SUPERVISORS, overview.state.value.workforce)
        assertEquals(listOf("Supervisor Huda"), overview.state.value.free.map { it.guardName })
        assertFalse(overview.state.value.isLoading)
    }

    @Test
    fun `a failure keeps what was shown and stops loading`() = runTest {
        home.answer = { _, _ -> listOf(person("Omar")) }
        overview.load()
        home.answer = { _, _ -> throw ApiException.NoConnection() }

        overview.load()

        assertEquals(listOf("Omar"), overview.state.value.free.map { it.guardName })
        assertFalse(overview.state.value.isLoading)
    }

    @Test
    fun `the end of the session empties it`() = runTest {
        home.answer = { _, _ -> listOf(person("Omar")) }
        overview.load(Workforce.SITE_SUPERVISORS)

        overview.onSessionEnded()

        assertEquals(AvailabilityState(), overview.state.value)
    }
}
