package solutions.maham.feature.grace

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import kotlinx.coroutines.runBlocking
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfig
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.site.Site
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAttendanceGraceRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedSiteRepository
import solutions.maham.testing.ScriptedSiteSupervisorRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

class AttendanceGraceScreenTest : ScreenTest() {

    private val grace = ScriptedAttendanceGraceRepository().apply {
        baselines = { CompanyGraceBaseline("c-1", 10, 5, "COMPANY") }
        configs = listOf(GraceConfig("r-1", GraceScope.SITE, 7, 3, siteId = "s-1"))
    }
    private val sites = ScriptedSiteRepository().apply {
        rows = { listOf(Site(id = "s-1", name = "Gate", email = "gate@example.com"), Site(id = "s-2", name = "Tower")) }
    }

    private fun show(user: User = testUser(AccountType.COMPANY), vararg permissions: Permission, stressed: Boolean = false) {
        val session = runBlocking { signedInSession(user, *permissions) }
        val viewModel = AttendanceGraceViewModel(
            session,
            grace,
            sites,
            ScriptedEmployeeRepository(),
            ScriptedSiteSupervisorRepository(),
            AppMessenger(),
        )
        compose.setContent {
            if (stressed) Stressed { AttendanceGraceScreen(viewModel, onBack = {}) } else MahamTheme { AttendanceGraceScreen(viewModel, onBack = {}) }
        }
    }

    @Composable
    private fun Stressed(content: @Composable () -> Unit) {
        val density = LocalDensity.current
        CompositionLocalProvider(
            LocalLayoutDirection provides LayoutDirection.Rtl,
            LocalDensity provides Density(density.density, fontScale = 2f),
        ) {
            MahamTheme(darkTheme = true, content = content)
        }
    }

    private fun tab(id: Int) = compose.onNode(hasText(string(id)) and hasClickAction())

    /** Brings a row of the part's list into view; rows below the screen are not drawn until then. */
    private fun scrollTo(matcher: SemanticsMatcher): SemanticsNodeInteraction {
        compose.onNode(hasScrollToNodeAction() and SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange))
            .performScrollToNode(matcher)
        return compose.onNode(matcher)
    }

    private fun button(id: Int) = hasText(string(id)) and hasClickAction()

    @Test
    fun `the parts are chips, and each site shows its rule with its buttons, in the dark, right to left and at twice the text size`() {
        show(stressed = true)

        tab(R.string.grace_tab_company).assertIsSelected()
        compose.onNodeWithText(string(R.string.grace_company_title)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.grace_edit_default)).assertIsDisplayed()

        tab(R.string.grace_tab_sites).performClick()
        scrollTo(hasText("Gate")).assertIsDisplayed()
        scrollTo(button(R.string.grace_remove)).assertIsDisplayed()
        scrollTo(button(R.string.grace_override)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.grace_add_site_override)).assertIsDisplayed()
    }

    @Test
    fun `removing a site's rule is asked about first`() {
        show()

        tab(R.string.grace_tab_sites).performClick()
        scrollTo(button(R.string.grace_remove)).performClick()

        compose.onNodeWithText(string(R.string.grace_remove_override_body, "Gate")).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.grace_yes_remove)).assertIsDisplayed()
    }

    @Test
    fun `a reader sees the buttons that change something disabled`() {
        show(testUser(AccountType.COMPANY_ROLE), Permission.GRACE_SETTING_VIEW)

        compose.onNode(hasText(string(R.string.grace_edit_default)) and hasClickAction()).assertIsNotEnabled()
        tab(R.string.grace_tab_sites).performClick()
        scrollTo(button(R.string.grace_remove)).assertIsNotEnabled()
        compose.onNode(hasText(string(R.string.grace_add_site_override)) and hasClickAction()).assertIsNotEnabled()
    }

    @Test
    fun `a company with no groups creates the first with the button at the foot, which the empty list does not repeat`() {
        show()

        tab(R.string.grace_tab_groups).performClick()

        scrollTo(hasText(string(R.string.grace_no_groups_title))).assertIsDisplayed()
        compose.onNode(button(R.string.grace_create_first_group)).assertDoesNotExist()
        compose.onNode(button(R.string.grace_create_group)).performClick()
        compose.onNodeWithText(string(R.string.grace_create_group_title)).assertIsDisplayed()
    }

    @Test
    fun `a search that finds no site offers Clear, which empties the search`() {
        sites.rows = { emptyList() }
        show()

        tab(R.string.grace_tab_sites).performClick()
        scrollTo(hasText(string(R.string.grace_no_sites))).assertIsDisplayed()
        compose.onNode(hasSetTextAction()).performTextInput("Harbour")

        scrollTo(hasText(string(R.string.empty_list_no_matches))).assertIsDisplayed()
        compose.onNode(button(R.string.clear)).performScrollTo().performClick()

        scrollTo(hasText(string(R.string.grace_no_sites))).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.empty_list_no_matches)).assertDoesNotExist()
    }
}
