package solutions.maham.feature.schedule

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.network.ApiException
import solutions.maham.core.schedule.MyScheduleQuery
import solutions.maham.core.schedule.OpenedSchedules
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.ShiftDetailsRoute
import solutions.maham.testing.ScriptedScheduleRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

// 15:00 on the 12th of November in Kuwait.
private val NOW = Instant.parse("2026-11-12T12:00:00Z")

@OptIn(ExperimentalCoroutinesApi::class)
class MyScheduleViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedScheduleRepository()
    private val opened = OpenedSchedules()

    private suspend fun viewModel(type: AccountType = AccountType.GUARD): MyScheduleViewModel {
        val user = testUser(type).copy(attendanceTimezone = "Asia/Kuwait", createdAt = Instant.parse("2025-03-01T22:30:00Z"))
        return MyScheduleViewModel(server, signedInSession(user), opened, TestTime(NOW))
    }

    @Test
    fun `a guard's list opens on the first page of the own schedules`() = runTest {
        server.stored = { List(12) { AssignedShift(id = "s-$it") } }

        val state = viewModel().state.value

        assertEquals(listOf(ScriptedScheduleRepository.PageRequest(1, 10, MyScheduleQuery())), server.pageRequests)
        assertEquals(10, state.list.items.size)
        assertFalse(state.isFilterApplied)
        assertEquals("Asia/Kuwait", state.zone.id)
    }

    @Test
    fun `a site supervisor asks for the own schedules only`() = runTest {
        viewModel(AccountType.SITE_SUPERVISOR)

        assertEquals(8, server.pageRequests.single().query.assigneeUserType)
    }

    @Test
    fun `the list searches half a second after the last key, trimmed and in lower case`() = runTest {
        val viewModel = viewModel()
        server.pageRequests.clear()

        viewModel.search.type("No")
        advanceTimeBy(300)
        viewModel.search.type(" North ")
        advanceTimeBy(499)
        runCurrent()
        assertTrue(server.pageRequests.isEmpty())

        advanceTimeBy(2)
        runCurrent()
        assertEquals(listOf("north"), server.pageRequests.map { it.query.search })
    }

    @Test
    fun `the filter offers days from the account's creation to five years ahead and applies on apply`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()

        val sheet = checkNotNull(viewModel.state.value.filterSheet)
        assertEquals(LocalDate.of(2025, 3, 2), sheet.earliestDay)
        assertEquals(LocalDate.of(2031, 11, 12), sheet.latestDay)
        assertEquals(LocalDate.of(2026, 11, 12), sheet.today)
        assertFalse(sheet.canClear)

        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))
        viewModel.chooseToDate(LocalDate.of(2026, 11, 30))
        assertEquals(1, server.pageRequests.size)

        viewModel.applyFilter()

        val query = server.pageRequests.last().query
        assertEquals(LocalDate.of(2026, 11, 1), query.fromDate)
        assertEquals(LocalDate.of(2026, 11, 30), query.toDate)
        assertTrue(viewModel.state.value.isFilterApplied)
        assertNull(viewModel.state.value.filterSheet)

        viewModel.clearFilter()
        assertEquals(MyScheduleQuery(), server.pageRequests.last().query)
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `dismissing the sheet keeps the list as it was`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))

        viewModel.dismissFilter()

        assertNull(viewModel.state.value.filterSheet)
        assertEquals(1, server.pageRequests.size)
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `opening a schedule keeps it for its details screen`() = runTest {
        val viewModel = viewModel()
        val schedule = AssignedShift(id = "s-1")

        viewModel.open(schedule)
        viewModel.open(AssignedShift(id = null))

        assertEquals(MyScheduleEvent.OpenDetails("s-1"), viewModel.events.first())
        assertEquals(schedule, opened.find("s-1"))
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ShiftDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedScheduleRepository()
    private val opened = OpenedSchedules()

    private suspend fun viewModel(id: String, type: AccountType = AccountType.GUARD) =
        ShiftDetailsViewModel(ShiftDetailsRoute(id), server, opened, signedInSession(testUser(type)))

    @Test
    fun `a schedule opened from the list is shown without asking the server`() = runTest {
        val schedule = AssignedShift(id = "s-1")
        opened.remember(schedule)

        val state = viewModel("s-1").state.value

        assertEquals(ShiftDetailsContent.Loaded(schedule), state.content)
        assertTrue(server.allRequests.isEmpty())
    }

    @Test
    fun `otherwise it is found again among the own schedules`() = runTest {
        server.allAnswer = { listOf(AssignedShift(id = "s-1"), AssignedShift(id = "s-2")) }

        val state = viewModel("s-2", AccountType.SITE_SUPERVISOR).state.value

        assertEquals(ShiftDetailsContent.Loaded(AssignedShift(id = "s-2")), state.content)
        assertEquals(listOf<Int?>(8), server.allRequests)
    }

    @Test
    fun `a schedule that is no longer assigned says so`() = runTest {
        server.allAnswer = { listOf(AssignedShift(id = "s-1")) }

        assertEquals(ShiftDetailsContent.Missing, viewModel("s-9").state.value.content)
        assertEquals(listOf<Int?>(null), server.allRequests)
    }

    @Test
    fun `a failed load can be tried again`() = runTest {
        server.allAnswer = { throw ApiException.NoConnection() }
        val viewModel = viewModel("s-1")
        assertTrue(viewModel.state.value.content is ShiftDetailsContent.Failed)

        server.allAnswer = { listOf(AssignedShift(id = "s-1")) }
        viewModel.retry()

        assertEquals(ShiftDetailsContent.Loaded(AssignedShift(id = "s-1")), viewModel.state.value.content)
    }
}
