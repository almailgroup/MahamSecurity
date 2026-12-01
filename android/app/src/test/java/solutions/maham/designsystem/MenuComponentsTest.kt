package solutions.maham.designsystem

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.menu.MenuEntry
import solutions.maham.core.model.AccountType
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.MenuEntryRow
import solutions.maham.designsystem.component.UpperCaseLetters
import solutions.maham.designsystem.text.labelRes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

class MenuComponentsTest : ScreenTest() {

    @Test
    fun `a plain entry reports its tap, a group opens to its rows and reports only theirs`() {
        val opened = mutableListOf<String>()
        val entries = listOf(
            MenuEntry("Sites", badge = 3),
            MenuEntry("Leave", badge = 120, children = listOf(MenuEntry("Policy"), MenuEntry("Requests", badge = 8))),
        )
        compose.setContent {
            MahamTheme {
                Column {
                    entries.forEach { entry ->
                        MenuEntryRow(entry = entry, label = { it }, icon = { R.drawable.ic_site }, onOpen = { opened += it })
                    }
                }
            }
        }

        compose.onNodeWithText("3").assertIsDisplayed()
        compose.onNodeWithText("99+").assertIsDisplayed()
        compose.onAllNodesWithText("Requests").assertCountEquals(0)

        compose.onNodeWithText("Sites").performClick()
        compose.onNodeWithText("Leave").performClick()
        compose.onNodeWithText("8").assertIsDisplayed()
        compose.onNodeWithText("Requests").performClick()

        assertEquals(listOf("Sites", "Requests"), opened)
    }

    @Test
    fun `the confirmation-word filter keeps letters and makes them capitals`() {
        val field = TextFieldState()
        compose.setContent {
            MahamTheme { MahamTextField(state = field, label = "Word", inputTransformation = UpperCaseLetters) }
        }

        compose.onNode(hasSetTextAction()).performTextInput("d3l-e Te!")
        compose.waitForIdle()

        assertEquals("DLETE", field.text.toString())
    }

    @Test
    fun `every account type that can sign in has a name`() {
        assertEquals(
            mapOf(
                AccountType.COMPANY to R.string.company_management,
                AccountType.COMPANY_ROLE to R.string.company_role,
                AccountType.GUARD to R.string.security_employee,
                AccountType.SITE_SUPERVISOR to R.string.site_supervisor,
            ),
            AccountType.entries.filter { it.allowsMobileAppLogin }.associateWith { it.labelRes },
        )
        assertEquals(null, AccountType.UNKNOWN.labelRes)
    }
}
