package solutions.maham.feature.payroll

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.onNodeWithText
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.runBlocking
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PayrollHistory
import solutions.maham.core.model.PayslipPerson
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedPayrollRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

class PayrollHistoryScreenTest : ScreenTest() {

    @Test
    fun `a person without wage revisions shows the person and an empty state inside the list`() {
        val server = ScriptedPayrollRepository().apply {
            history = { PayrollHistory(person = PayslipPerson(name = "Ali Hassan")) }
        }
        val session = runBlocking { signedInSession(testUser(AccountType.COMPANY)) }
        compose.setContent {
            MahamTheme {
                PayrollHistoryScreen(viewModel = viewModel { PayrollHistoryViewModel("p-1", server, session, AppMessenger()) }, onBack = {})
            }
        }

        compose.onNodeWithText("Ali Hassan").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.salary_revision)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.no_data_found)).assertIsDisplayed()
    }
}
