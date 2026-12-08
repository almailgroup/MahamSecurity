package solutions.maham.feature.payroll

import androidx.compose.runtime.snapshots.Snapshot
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.payroll.PayrollSettingField
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedPayrollRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class PayrollSettingFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayrollRepository()
    private val records = PayrollRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(setting: PayrollSetting): PayrollSettingFormViewModel {
        records.remember(setting)
        val session = signedInSession(testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait"))
        val route = PayrollSettingFormRoute(settingId = setting.id.orEmpty(), userType = TaskWorkforce.EMPLOYEES.userType)
        return PayrollSettingFormViewModel(route, records, server, session, TestTime(Instant.parse("2026-12-02T10:00:00Z")), messenger)
            .also { Snapshot.sendApplyNotifications() }
    }

    @Test
    fun `a tap on Update of an empty setting shows every field's message and the month's, and sends nothing`() = runTest {
        val viewModel = viewModel(PayrollSetting(id = "p-1", personId = "g-1"))
        assertFalse(viewModel.state.value.canSave)
        assertTrue(viewModel.state.value.canAskForMissing)
        assertTrue(viewModel.state.value.errors.isEmpty())

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(PayrollSettingField.entries.associateWith { TaskTextError.REQUIRED }, state.errors)
        assertTrue(state.monthMissing)
        viewModel.save()
        assertTrue(server.calls.isEmpty())

        viewModel.fields.getValue(PayrollSettingField.BASIC_WAGE).type("500")
        assertEquals(PayrollSettingField.entries.toSet() - PayrollSettingField.BASIC_WAGE, viewModel.state.value.errors.keys)
    }
}
