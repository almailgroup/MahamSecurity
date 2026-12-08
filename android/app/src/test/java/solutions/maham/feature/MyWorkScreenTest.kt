package solutions.maham.feature

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.BankDetails
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Payslip
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyTemplateRef
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.ShiftTimes
import solutions.maham.core.paging.PagedList
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyDraft
import solutions.maham.core.policy.PolicyRights
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.payslips.PayslipContent
import solutions.maham.feature.payslips.PayslipDetailsContent
import solutions.maham.feature.payslips.PayslipDetailsUiState
import solutions.maham.feature.payslips.PayslipsContent
import solutions.maham.feature.payslips.PayslipsUiState
import solutions.maham.feature.policy.CompanyPoliciesActions
import solutions.maham.feature.policy.CompanyPoliciesContent
import solutions.maham.feature.policy.CompanyPoliciesUiState
import solutions.maham.feature.policy.PolicyConfirmation
import solutions.maham.feature.policy.PolicyFormActions
import solutions.maham.feature.policy.PolicyFormContent
import solutions.maham.feature.policy.PolicyFormUiState
import solutions.maham.feature.schedule.MyScheduleActions
import solutions.maham.feature.schedule.MyScheduleContent
import solutions.maham.feature.schedule.MyScheduleUiState
import solutions.maham.testing.ScreenTest

/** The screens of "Shift", the payslips and the policies, drawn from their states. */
class MyWorkScreenTest : ScreenTest() {

    private val kuwait = ZoneId.of("Asia/Kuwait")

    /** In the dark, right to left and at twice the text size: the hardest way to draw a screen. */
    private fun showHard(content: @Composable () -> Unit) = compose.setContent {
        val density = LocalDensity.current
        CompositionLocalProvider(
            LocalLayoutDirection provides LayoutDirection.Rtl,
            LocalDensity provides Density(density.density, fontScale = 2f),
        ) {
            MahamTheme(darkTheme = true, content = content)
        }
    }

    private fun assertShown(text: String) = compose.onNodeWithText(text, substring = true).performScrollTo().assertIsDisplayed()

    @Test
    fun `a schedule card draws in the dark, right to left and at twice the text size`() {
        val schedule = AssignedShift(
            id = "s-1",
            fromDate = Instant.parse("2026-02-28T21:00:00Z"),
            site = ScheduleSite(name = "North Gate", mobile = "+96550000000"),
            shift = ShiftTimes(shiftName = "evening", startTime = "16:00", endTime = "23:59"),
        )
        showHard {
            MyScheduleContent(
                state = MyScheduleUiState(list = PagedList(items = listOf(schedule), endReached = true), zone = kuwait),
                search = TextFieldState(),
                onBack = null,
                actions = MyScheduleActions(),
            )
        }

        compose.onNodeWithText("Evening Shift").assertIsDisplayed()
        // The 1st of March in Kuwait, although it is still the 28th in UTC.
        compose.onNodeWithText("2026-03-01").assertExists()
        compose.onNodeWithText(string(R.string.view_info)).assertExists()
    }

    @Test
    fun `an empty schedule list says so`() {
        compose.setContent {
            MahamTheme {
                MyScheduleContent(
                    state = MyScheduleUiState(list = PagedList(endReached = true)),
                    search = TextFieldState(),
                    onBack = {},
                    actions = MyScheduleActions(),
                )
            }
        }

        compose.onNodeWithText(string(R.string.no_shift_list_found)).assertIsDisplayed()
    }

    @Test
    fun `the payslip shows every amount in dinars and a dash for what the record lacks`() {
        val payslip = Payslip(
            month = 2,
            year = 2026,
            basicWage = 300.0,
            bonus = 20.0,
            bonusNote = "Eid",
            finalSalary = 317.75,
            bankDetails = BankDetails(bankName = "NBK"),
        )
        showHard {
            PayslipDetailsContent(
                state = PayslipDetailsUiState(month = 2, year = 2026, content = PayslipContent.Loaded(payslip)),
                onBack = {},
                onRetry = {},
                onDownload = {},
            )
        }

        assertShown("${string(R.string.payslip)} ${string(R.string.february)} 2026")
        assertShown("NBK")
        // The email, the IBAN code and the account number.
        assertEquals(3, compose.onAllNodesWithText("—").fetchSemanticsNodes().size)
        assertShown("KWD 300.00")
        assertShown("Eid")
        // Gross, net, present days, overtime, penalties and leave are not in the record.
        assertEquals(6, compose.onAllNodesWithText("KWD 0.0").fetchSemanticsNodes().size)
        assertShown("KWD 317.75")
        compose.onNodeWithContentDescription(string(R.string.download)).assertIsDisplayed()
    }

    @Test
    fun `the payable salary comes first, above the bank and the earnings`() {
        val payslip = Payslip(month = 2, year = 2026, basicWage = 300.0, finalSalary = 317.75, bankDetails = BankDetails(bankName = "NBK"))
        compose.setContent {
            MahamTheme {
                PayslipDetailsContent(
                    state = PayslipDetailsUiState(month = 2, year = 2026, content = PayslipContent.Loaded(payslip)),
                    onBack = {},
                    onRetry = {},
                    onDownload = {},
                )
            }
        }

        val payable = compose.onNodeWithText(string(R.string.payable_salary), substring = true).fetchSemanticsNode().positionInRoot.y
        val bank = compose.onNodeWithText("NBK", substring = true).fetchSemanticsNode().positionInRoot.y
        val earnings = compose.onNodeWithText(string(R.string.earnings)).fetchSemanticsNode().positionInRoot.y
        assertTrue(payable < bank)
        assertTrue(payable < earnings)
    }

    @Test
    fun `a month without a payslip says so and offers no download`() {
        compose.setContent {
            MahamTheme {
                PayslipDetailsContent(
                    state = PayslipDetailsUiState(month = 2, year = 2026, content = PayslipContent.Empty),
                    onBack = {},
                    onRetry = {},
                    onDownload = {},
                )
            }
        }

        compose.onNodeWithText(string(R.string.no_payslips_data)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.the_payslip_for_this_month_is_not_available)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.download)).assertDoesNotExist()
    }

    @Test
    fun `the year header opens the choice of years`() {
        var opened = 0
        val chosen = mutableListOf<Int>()
        compose.setContent {
            MahamTheme {
                PayslipsContent(
                    state = PayslipsUiState(years = listOf(2026, 2025), selectedYear = 2026, months = listOf(3, 2, 1), showsYearPicker = true),
                    onBack = {},
                    onOpenYearPicker = { opened++ },
                    onDismissYearPicker = {},
                    onSelectYear = { chosen += it },
                    onOpenMonth = {},
                )
            }
        }

        compose.onNodeWithText(string(R.string.march)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.select_year)).assertIsDisplayed()
        compose.onNode(hasText("2025") and hasClickAction()).performClick()

        assertEquals(listOf(2025), chosen)
    }

    private val policy = Policy(
        id = "p-1",
        title = LocalizedText(mapOf("en" to "Uniform rules", "ar" to "قواعد الزي")),
        description = LocalizedText(mapOf("en" to "<p>Wear the <strong>uniform</strong></p>")),
        targetType = 3,
        roleCodes = listOf("Human Resources"),
        status = Policy.STATUS_ACTIVE,
        policyTemplate = PolicyTemplateRef(id = "tpl-1", title = LocalizedText(mapOf("en" to "Dress code"))),
        createdAt = Instant.parse("2026-11-10T09:30:00Z"),
    )

    private fun showCompany(state: CompanyPoliciesUiState, actions: CompanyPoliciesActions = CompanyPoliciesActions()) =
        compose.setContent { MahamTheme { CompanyPoliciesContent(state = state, search = TextFieldState(), onBack = {}, actions = actions) } }

    @Test
    fun `a policy card shows its facts and only the buttons the role allows`() {
        val edited = mutableListOf<Policy>()
        showCompany(
            CompanyPoliciesUiState(
                rights = PolicyRights(canView = true, canAdd = false, canEdit = true, canDelete = false, canChangeStatus = false),
                list = PagedList(items = listOf(policy), endReached = true),
                zone = kuwait,
            ),
            CompanyPoliciesActions(onEdit = { edited += it }),
        )

        compose.onNodeWithText("Uniform rules").assertIsDisplayed()
        compose.onNodeWithText("${string(R.string.template)}: Dress code").assertIsDisplayed()
        compose.onNodeWithText("Human Resources").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("10 Nov 2026, 12:30 PM").assertExists()
        compose.onNodeWithText(string(R.string.delete)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.add_policy)).assertDoesNotExist()

        compose.onNode(hasText(string(R.string.edit)) and hasClickAction()).performScrollTo().performClick()
        assertEquals(listOf(policy), edited)
    }

    @Test
    fun `a role without the list is refused`() {
        showCompany(CompanyPoliciesUiState(rights = PolicyRights(false, false, false, false, false)))

        compose.onNodeWithText(string(R.string.access_denied)).assertIsDisplayed()
    }

    @Test
    fun `the status dialog names the status the policy will get`() {
        showCompany(
            CompanyPoliciesUiState(
                rights = PolicyRights(true, true, true, true, true),
                list = PagedList(items = listOf(policy), endReached = true),
                confirmation = PolicyConfirmation.ChangeStatus(policy),
            ),
        )

        compose.onNodeWithText(string(R.string.are_you_sure)).assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.in_active)).fetchSemanticsNodes().let { assertEquals(3, it.size) }
    }

    @Test
    fun `the form asks for roles only for a company policy and shows its errors in the dark, right to left`() {
        val titles = AppLanguage.entries.associateWith { TextFieldState() }
        val descriptions = AppLanguage.entries.associateWith { RichTextFieldState() }
        val company = PolicyFormUiState(draft = PolicyDraft(), showsErrors = true, language = AppLanguage.ARABIC)
        var state by mutableStateOf(company)
        showHard { PolicyFormContent(state = state, titles = titles, descriptions = descriptions, onBack = {}, actions = PolicyFormActions()) }

        assertShown(string(R.string.role_is_required))
        // The Arabic title and description are both missing.
        assertEquals(2, compose.onAllNodesWithText(string(R.string.error_extra_input_required)).fetchSemanticsNodes().size)
        compose.onNodeWithText(string(R.string.enter_description_param, AppLanguage.ARABIC.nativeName)).performScrollTo().assertIsDisplayed()

        state = company.copy(draft = PolicyDraft().withAudience(PolicyAudience.EMPLOYEE))
        compose.onNodeWithText("${string(R.string.roles)} *").assertDoesNotExist()
        compose.onNodeWithText(string(R.string.save)).assertIsDisplayed()
    }

    @Test
    fun `Save on the unfinished policy buzzes and asks for what is missing, and saves nothing`() {
        val felt = mutableListOf<HapticFeedbackType>()
        val haptics = object : HapticFeedback {
            override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                felt += hapticFeedbackType
            }
        }
        val titles = AppLanguage.entries.associateWith { TextFieldState() }
        val descriptions = AppLanguage.entries.associateWith { RichTextFieldState() }
        var state by mutableStateOf(PolicyFormUiState(draft = PolicyDraft()))
        var saved = 0
        val actions = PolicyFormActions(onSave = { saved++ }, onShowErrors = { state = state.copy(showsErrors = true) })
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme { PolicyFormContent(state = state, titles = titles, descriptions = descriptions, onBack = {}, actions = actions) }
            }
        }
        compose.onNodeWithText(string(R.string.role_is_required)).assertDoesNotExist()

        compose.onNode(hasText(string(R.string.save)) and hasClickAction()).assertIsEnabled().performClick()
        compose.waitForIdle()

        compose.onNodeWithText(string(R.string.role_is_required)).assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertEquals(0, saved)
    }
}
