package solutions.maham.feature.holidays

import androidx.compose.runtime.snapshots.Snapshot
import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.holiday.HolidayChanges
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Holiday
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.task.TaskTextError
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedHolidayRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.kuwaitDay
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

private val nationalDay = Holiday("h-1", "National Day", kuwaitDay(LocalDate.of(2027, 2, 25)))
private val liberationDay = Holiday("h-2", "Liberation Day", kuwaitDay(LocalDate.of(2027, 2, 26)))

class HolidayListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedHolidayRepository().apply { rows = listOf(liberationDay, nationalDay) }
    private val changes = HolidayChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        HolidayListViewModel(server, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `the company sees its holidays and opens the form with the days they take`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf(liberationDay, nationalDay), viewModel.state.value.list.items)
        assertTrue(viewModel.state.value.canChange)
        viewModel.add()
        assertEquals(HolidayListEvent.OpenForm(listOf("2027-02-26", "2027-02-25")), viewModel.events.first())

        val reads = server.calls.count { it == "holidays(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "holidays(1)" })
    }

    @Test
    fun `a role reads with the view key and changes only with both keys`() = runTest {
        val reader = viewModel(role, Permission.HOLIDAY_SETTING_VIEW)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canChange)
        reader.askDelete(nationalDay)
        assertNull(reader.state.value.question)

        assertTrue(viewModel(role, Permission.HOLIDAY_SETTING_VIEW, Permission.HOLIDAY_SETTING_UPDATE).state.value.canChange)

        server.calls.clear()
        assertFalse(viewModel(role, Permission.HOLIDAY_SETTING_UPDATE).state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `deleting asks first and takes the card away`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        server.changeFailure = httpFailure(500)
        viewModel.askDelete(nationalDay)
        viewModel.confirmDelete()
        assertEquals(2, viewModel.state.value.list.items.size)
        assertEquals(MessageKind.ERROR, shown.last().kind)

        server.changeFailure = null
        viewModel.askDelete(nationalDay)
        assertEquals(nationalDay, viewModel.state.value.question)
        viewModel.confirmDelete()
        assertEquals(listOf(liberationDay), viewModel.state.value.list.items)
        assertNull(viewModel.state.value.question)
        assertEquals(AppMessage(uiText(R.string.holiday_deleted_successfully), MessageKind.SUCCESS), shown.last())
    }
}

class HolidayFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedHolidayRepository()
    private val changes = HolidayChanges()
    private val messenger = AppMessenger()

    // 01:30 on 1 January in Kuwait while it is still 31 December in UTC: tomorrow is 2 January.
    private val time = TestTime(Instant.parse("2026-12-31T22:30:00Z"))

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        HolidayFormViewModel(listOf("2027-02-25"), server, changes, signedInSession(user, *permissions), messenger, time)
            .also { Snapshot.sendApplyNotifications() }

    @Test
    fun `the calendar starts tomorrow on the company's clock and refuses a taken day`() = runTest {
        val viewModel = viewModel()

        assertEquals(LocalDate.of(2027, 1, 2), viewModel.state.value.firstDay)
        viewModel.openDayPicker()
        assertTrue(viewModel.state.value.isPickingDay)
        viewModel.chooseDay(LocalDate.of(2026, 12, 20))
        assertEquals(LocalDate.of(2027, 1, 2), viewModel.state.value.day)
        assertFalse(viewModel.state.value.isPickingDay)

        viewModel.title.type("National Day")
        viewModel.chooseDay(LocalDate.of(2027, 2, 25))
        assertTrue(viewModel.state.value.isDayTaken)
        assertFalse(viewModel.state.value.canSave)
        viewModel.chooseDay(LocalDate.of(2027, 2, 24))
        assertFalse(viewModel.state.value.isDayTaken)
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `the title is checked once typed and sent trimmed`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertNull(viewModel.state.value.titleError)
        viewModel.title.type("E")
        assertEquals(TaskTextError.TOO_SHORT, viewModel.state.value.titleError)
        viewModel.title.type("")
        assertEquals(TaskTextError.REQUIRED, viewModel.state.value.titleError)
        viewModel.title.type(" Eid ")
        viewModel.chooseDay(LocalDate.of(2027, 3, 20))
        viewModel.save()

        assertEquals(listOf("Eid" to LocalDate.of(2027, 3, 20)), server.added)
        assertEquals(1, changes.version.value)
        assertEquals(AppMessage(uiText(R.string.holiday_success), MessageKind.SUCCESS), shown.last())
        assertEquals(HolidayFormEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `Continue on an empty form asks for the day and the title, and adds nothing`() = runTest {
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.dayMissing)
        assertNull(viewModel.state.value.titleError)

        viewModel.showAllErrors()

        assertTrue(viewModel.state.value.dayMissing)
        assertNotNull(viewModel.state.value.titleError)
        viewModel.chooseDay(LocalDate.of(2027, 3, 20))
        assertFalse(viewModel.state.value.dayMissing)
        assertTrue(server.added.isEmpty())
    }

    @Test
    fun `a refused save keeps the form, and a reader cannot use it`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        server.changeFailure = httpFailure(400, "Past date")

        viewModel.title.type("Eid")
        viewModel.chooseDay(LocalDate.of(2027, 3, 20))
        viewModel.save()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSaving)
        assertEquals(0, changes.version.value)

        assertFalse(viewModel(role, Permission.HOLIDAY_SETTING_VIEW).state.value.canUse)
    }
}
