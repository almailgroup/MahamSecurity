package solutions.maham.feature.payroll

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PayrollSalaryData
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.auth.type
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedPayrollRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testPayrollPerson
import solutions.maham.testing.testUser

private val EMPLOYEES = TaskWorkforce.EMPLOYEES.userType

/** The month's bank and bonus editors: a "Save" tapped before the chosen rows are right. */
class PayrollEditorScreenTest : ScreenTest() {

    private val server = ScriptedPayrollRepository()
    private val felt = mutableListOf<HapticFeedbackType>()
    private val haptics = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            felt += hapticFeedbackType
        }
    }
    private val session by lazy { runBlocking { signedInSession(testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")) } }

    private fun save() = compose.onNode(hasText(string(R.string.save)) and hasClickAction()).assertIsEnabled().performClick()

    @Test
    fun `Save on a chosen row without bank details buzzes and names each missing field, and sends nothing`() {
        server.people = { listOf(testPayrollPerson("a", name = "Omar")) }
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme {
                    PayrollBankDetailsScreen(
                        viewModel = viewModel {
                            PayrollBankDetailsViewModel(PayrollBankDetailsRoute(11, 2026, EMPLOYEES), server, PayrollRecords(), session, testMediaUrls, AppMessenger())
                        },
                        onBack = {},
                    )
                }
            }
        }

        compose.onNodeWithContentDescription("${string(R.string.select)}, Omar").performClick()
        save()

        compose.onNodeWithText(string(R.string.please_enter_account_holder_name)).performScrollTo().assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertTrue(server.bankUpdates.isEmpty())
    }

    @Test
    fun `Save on a bonus without its note buzzes and lists the person, and sends nothing`() {
        server.people = { listOf(testPayrollPerson("a", name = "Omar", salary = PayrollSalaryData(bonus = 0.0))) }
        val viewModel = PayrollBonusesViewModel(PayrollBonusesRoute(11, 2026, EMPLOYEES), server, PayrollRecords(), session, testMediaUrls, AppMessenger())
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme { PayrollBonusesScreen(viewModel = viewModel { viewModel }, onBack = {}) }
            }
        }

        compose.onNodeWithContentDescription("${string(R.string.select)}, Omar").performClick()
        compose.runOnIdle { viewModel.draft(viewModel.people.value.list.items.single())!!.bonus.type("50") }
        save()

        // The list of people without a note opens above the rows, each name a way to its row.
        compose.onNodeWithText(string(R.string.bonus_note_issues_summary, "1")).assertIsDisplayed()
        compose.onNode(hasText("Omar") and hasClickAction()).assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertTrue(server.bonusUpdates.isEmpty())
    }
}
