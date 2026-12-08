package solutions.maham.feature.profile

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.menu.ProfileMenu
import solutions.maham.core.menu.ProfileMenuItem
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.session.Access
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

class ProfileScreenTest : ScreenTest() {

    private val opened = mutableListOf<ProfileMenuItem>()
    private var editProfile = 0
    private var signOut = 0
    private var deletion = 0
    private var dismissed = 0

    private fun state(type: AccountType, summary: DashboardSummary? = null) = ProfileUiState(
        name = "Aisha Rahman",
        email = "aisha@example.com",
        companyName = "Al Noor Security",
        accountType = type,
        showsUserProfileButton = true,
        entries = ProfileMenu.entries(Access(type, emptySet()), summary),
    )

    @Composable
    private fun Profile(state: ProfileUiState, field: TextFieldState = TextFieldState()) {
        ProfileContent(
            state = state,
            deleteConfirmationField = field,
            onBack = {},
            onEditProfile = { editProfile++ },
            onItem = { opened += it },
            onSignOut = { signOut++ },
            onRequestDeletion = { deletion++ },
            onDismissDialog = { dismissed++ },
        )
    }

    private fun show(dark: Boolean = false, content: @Composable () -> Unit) {
        compose.setContent { MahamTheme(darkTheme = dark, content = content) }
    }

    private fun inDialog(text: String) = compose.onNode(hasText(text) and hasAnyAncestor(isDialog()))

    @Test
    fun `the header shows the name, the email, the company and the account type`() {
        show { Profile(state(AccountType.GUARD)) }

        compose.onNodeWithText("Aisha Rahman").assertIsDisplayed()
        compose.onNodeWithText("aisha@example.com").assertIsDisplayed()
        compose.onNodeWithText("Al Noor Security").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.security_employee)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.go_back)).assertIsDisplayed()
    }

    @Test
    fun `the Edit Profile button opens the profile form`() {
        show { Profile(state(AccountType.COMPANY)) }
        compose.onAllNodesWithText(string(R.string.user_profile)).assertCountEquals(0)
        compose.onNodeWithText(string(R.string.edit_profile)).performClick()
        assertEquals(1, editProfile)
    }

    @Test
    fun `without the permission there is no user profile button, and without a company no company line`() {
        show { Profile(state(AccountType.COMPANY_ROLE).copy(showsUserProfileButton = false, companyName = null)) }

        compose.onAllNodesWithText(string(R.string.edit_profile)).assertCountEquals(0)
        compose.onAllNodesWithText("Al Noor Security").assertCountEquals(0)
        compose.onNodeWithText(string(R.string.company_role)).assertIsDisplayed()
    }

    @Test
    fun `a guard's lines are there under their names and a tap reports the line`() {
        show { Profile(state(AccountType.GUARD)) }

        listOf(R.string.attendance, R.string.complaints, R.string.notes, R.string.my_news, R.string.deactive_account, R.string.logout)
            .forEach { compose.onNodeWithText(string(it)).performScrollTo().assertIsDisplayed() }
        compose.onAllNodesWithText(string(R.string.mark_or_note)).assertCountEquals(0)
        compose.onAllNodesWithText(string(R.string.complain_title)).assertCountEquals(0)

        compose.onNodeWithText(string(R.string.payslips)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.logout)).performScrollTo().performClick()

        assertEquals(listOf(ProfileMenuItem.PAYSLIPS, ProfileMenuItem.LOGOUT), opened)
    }

    @Test
    fun `Support sits right under Complaints in the guard's menu`() {
        show { Profile(state(AccountType.GUARD)) }

        val complaints = compose.onNodeWithText(string(R.string.complaints)).performScrollTo().fetchSemanticsNode().positionInRoot.y
        val support = compose.onNodeWithText(string(R.string.support)).fetchSemanticsNode().positionInRoot.y
        val incidents = compose.onNodeWithText(string(R.string.incident_reports)).fetchSemanticsNode().positionInRoot.y
        assertTrue(complaints < support && support < incidents)

        compose.onNodeWithText(string(R.string.support)).performScrollTo().performClick()
        assertEquals(listOf(ProfileMenuItem.SUPPORT), opened)
    }

    @Test
    fun `a group opens in place, shows its lines and closes again without leading anywhere`() {
        show { Profile(state(AccountType.COMPANY)) }
        val group = string(R.string.scheduling_title)
        val child = string(R.string.scheduling_list_title)
        compose.onAllNodesWithText(child).assertCountEquals(0)

        compose.onNodeWithText(group).performScrollTo().performClick()
        compose.onNodeWithText(child).performScrollTo().assertIsDisplayed().performClick()
        compose.onNodeWithText(string(R.string.employee_availability)).performScrollTo().assertIsDisplayed()

        assertEquals(listOf(ProfileMenuItem.SCHEDULING_LIST), opened)

        compose.onNodeWithText(group).performScrollTo().performClick()
        compose.onAllNodesWithText(child).assertCountEquals(0)
    }

    @Test
    fun `the supervisor's attendance group names the employees' list with two words`() {
        show { Profile(state(AccountType.SITE_SUPERVISOR)) }

        compose.onNodeWithText(string(R.string.attendance)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.employee) + " " + string(R.string.attendance))
            .performScrollTo()
            .performClick()

        assertEquals(listOf(ProfileMenuItem.EMPLOYEE_ATTENDANCE), opened)
    }

    @Test
    fun `waiting counts show as badges, capped at 99`() {
        val summary = DashboardSummary(pendingProfileRequests = 7, pendingMissedSelfieActions = 250)
        show { Profile(state(AccountType.SITE_SUPERVISOR, summary)) }

        compose.onNodeWithText("7").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("99+").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the sign-out question has the Flutter words and both answers`() {
        show { Profile(state(AccountType.GUARD).copy(dialog = ProfileDialog.SIGN_OUT)) }

        inDialog(string(R.string.logout_desc)).assertIsDisplayed()
        inDialog(string(R.string.cancel)).performClick()
        assertEquals(1, dismissed)

        compose.onNode(hasText(string(R.string.logout)) and hasAnyAncestor(isDialog()) and hasClickAction())
            .performClick()
        assertEquals(1, signOut)
    }

    @Test
    fun `while signing out the question cannot be answered again`() {
        show { Profile(state(AccountType.GUARD).copy(dialog = ProfileDialog.SIGN_OUT, isWorking = true)) }

        inDialog(string(R.string.cancel)).assertIsNotEnabled()
    }

    @Test
    fun `the deletion request stays off until the word is there, and typing is forced to capital letters`() {
        val field = TextFieldState()
        show {
            Profile(
                state(AccountType.GUARD).copy(
                    dialog = ProfileDialog.DELETE_ACCOUNT,
                    canConfirmDeletion = field.text.toString() == DELETE_CONFIRMATION_WORD,
                ),
                field,
            )
        }
        val confirm = compose.onNode(
            hasText(string(R.string.deactive_account)) and hasAnyAncestor(isDialog()) and hasClickAction(),
        )

        inDialog(string(R.string.are_you_sure_you_want_to_deactive_account)).assertIsDisplayed()
        confirm.assertIsNotEnabled()

        compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog())).performTextInput("del3 ete")
        compose.waitForIdle()

        assertEquals("DELETE", field.text.toString())
        confirm.assertIsEnabled().performClick()
        assertEquals(1, deletion)
    }

    @Test
    fun `the company menu draws in the dark, right to left and at twice the text size`() {
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalLayoutDirection provides LayoutDirection.Rtl,
                LocalDensity provides Density(density.density, fontScale = 2f),
            ) {
                MahamTheme(darkTheme = true) {
                    Profile(state(AccountType.COMPANY, DashboardSummary(pendingSiteTasks = 3)))
                }
            }
        }

        compose.onNodeWithText("Aisha Rahman").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.logout)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.task)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.task_penalties)).performScrollTo().assertIsDisplayed()
    }
}
