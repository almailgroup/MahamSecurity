package solutions.maham.feature.sites

import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.test.onNodeWithText
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.model.AccountType
import solutions.maham.core.profile.Nationality
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.employees.requiredLabel
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedSiteRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

class SiteFormScreenTest : ScreenTest() {

    @Test
    fun `the new site's form starts with the map point, above the name`() {
        val profiles = ScriptedProfileRepository().apply { nationalities = listOf(Nationality("c-1", "Kuwait", "Kuwaiti")) }
        val session = runBlocking { signedInSession(testUser(AccountType.COMPANY)) }
        val viewModel = SiteFormViewModel(null, ScriptedSiteRepository(), ScriptedEmployeeRepository(), profiles, EmployeeChanges(), session, AppMessenger())

        compose.setContent { MahamTheme { SiteFormScreen(viewModel, onBack = {}, onSaved = {}, onPickLocation = {}) } }

        val location = compose.onNodeWithText(requiredLabel(string(R.string.location))).fetchSemanticsNode().positionInRoot.y
        val name = compose.onNodeWithText(requiredLabel(string(R.string.site_name))).fetchSemanticsNode().positionInRoot.y
        assertTrue(location < name)
    }
}
