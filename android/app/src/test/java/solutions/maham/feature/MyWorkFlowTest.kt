package solutions.maham.feature

import android.content.Intent
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import solutions.maham.R
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Payslip
import solutions.maham.core.model.Policy
import solutions.maham.core.model.ScheduleAssignee
import solutions.maham.core.model.ScheduleInstruction
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.ShiftTimes
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.schedule.OpenedSchedules
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.payslips.PayslipDetailsRoute
import solutions.maham.feature.payslips.PayslipDetailsViewModel
import solutions.maham.feature.payslips.PayslipsFeature
import solutions.maham.feature.payslips.PayslipsViewModel
import solutions.maham.feature.payslips.PayslipsViewModels
import solutions.maham.feature.policy.CompanyPoliciesViewModel
import solutions.maham.feature.policy.MyPoliciesViewModel
import solutions.maham.feature.policy.PolicyFeature
import solutions.maham.feature.policy.PolicyFormRoute
import solutions.maham.feature.policy.PolicyFormViewModel
import solutions.maham.feature.policy.PolicyViewModels
import solutions.maham.feature.profile.ProfileFeature
import solutions.maham.feature.profile.ProfileRoute
import solutions.maham.feature.profile.ProfileViewModel
import solutions.maham.feature.schedule.MyScheduleFeature
import solutions.maham.feature.schedule.MyScheduleViewModel
import solutions.maham.feature.schedule.MyScheduleViewModels
import solutions.maham.feature.schedule.ShiftDetailsViewModel
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ManagePoliciesRoute
import solutions.maham.navigation.MyPolicyRoute
import solutions.maham.navigation.MyShiftListRoute
import solutions.maham.navigation.ShiftDetailsRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedPayslipRepository
import solutions.maham.testing.ScriptedPolicyRepository
import solutions.maham.testing.ScriptedScheduleRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * "Shift", the payslips and the policies as the app wires them: the real features in the real
 * signed-in navigation, on a real session. Only the server and Hilt are replaced.
 */
class MyWorkFlowTest : ScreenTest() {

    // 15:00 on the 12th of March 2026 in Kuwait.
    private val time = TestTime(Instant.parse("2026-03-12T12:00:00Z"))
    private val accounts = ScriptedAccountRepository()
    private val schedules = ScriptedScheduleRepository()
    private val payslips = ScriptedPayslipRepository()
    private val policies = ScriptedPolicyRepository()
    private val opened = OpenedSchedules()
    private val files = FakeExportFileStore()
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private var navigation by mutableStateOf(MainNavigationState())

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for Home, the settings menu and a notification: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(ProfileRoute) }) { Text("to profile") }
                            TextButton(onClick = { navigator.open(ShiftDetailsRoute("s-9")) }) { Text("to today's schedule") }
                            TextButton(onClick = { navigator.open(MyShiftListRoute) }) { Text("to schedule notification") }
                            TextButton(onClick = { navigator.open(MyPolicyRoute) }) { Text("to my policy") }
                            TextButton(onClick = { navigator.open(ManagePoliciesRoute) }) { Text("to company policies") }
                        }
                    }
                },
                AppFeature { app ->
                    ProfileFeature().register(app) {
                        viewModel { ProfileViewModel(sessionManager, pendingCountsOf(sessionManager), accounts, testMediaUrls, messenger, ChatHub(FakeSocketClient())) }
                    }
                },
                AppFeature { app ->
                    MyScheduleFeature().register(
                        app,
                        object : MyScheduleViewModels {
                            @androidx.compose.runtime.Composable
                            override fun list() = viewModel { MyScheduleViewModel(schedules, sessionManager, opened, time) }

                            @androidx.compose.runtime.Composable
                            override fun details(route: ShiftDetailsRoute) =
                                viewModel { ShiftDetailsViewModel(route, schedules, opened, sessionManager) }
                        },
                    )
                },
                AppFeature { app ->
                    PayslipsFeature().register(
                        app,
                        object : PayslipsViewModels {
                            @androidx.compose.runtime.Composable
                            override fun months() = viewModel { PayslipsViewModel(sessionManager, time) }

                            @androidx.compose.runtime.Composable
                            override fun details(route: PayslipDetailsRoute) =
                                viewModel { PayslipDetailsViewModel(route, payslips, files, messenger, time) }
                        },
                    )
                },
                AppFeature { app ->
                    PolicyFeature().register(
                        app,
                        object : PolicyViewModels {
                            @androidx.compose.runtime.Composable
                            override fun mine() = viewModel { MyPoliciesViewModel(policies, sessionManager, testMediaUrls) }

                            @androidx.compose.runtime.Composable
                            override fun company() = viewModel { CompanyPoliciesViewModel(policies, sessionManager, messenger, testMediaUrls) }

                            @androidx.compose.runtime.Composable
                            override fun form(route: PolicyFormRoute) = viewModel { PolicyFormViewModel(route, policies, messenger) }
                        },
                    )
                },
            ),
        )
    }

    private fun open(user: User, tab: MainDestination = MainDestination.HOME) {
        sessionManager = runBlocking { signedInSession(user.copy(attendanceTimezone = "Asia/Kuwait"), accounts = accounts) }
        navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), tab)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(
                    navigation = navigation,
                    features = features,
                    onSelectTab = { false },
                    onBackOnShell = {},
                    messages = messages,
                )
            }
        }
    }

    private val schedule = AssignedShift(
        id = "s-1",
        fromDate = Instant.parse("2026-03-01T00:00:00Z"),
        toDate = Instant.parse("2026-03-31T00:00:00Z"),
        site = ScheduleSite(id = "site-1", name = "North Gate", email = "gate@example.com", address = Address(fullAddress = "Sharq")),
        shift = ShiftTimes(shiftName = "morning", startTime = "08:00", endTime = "16:00"),
        guard = ScheduleAssignee(name = "omar hassan", email = "omar@example.com", mobile = "+96551111111"),
        instructions = listOf(ScheduleInstruction(title = "Keys", description = "<p>Collect the <strong>keys</strong></p>")),
    )

    private fun go(text: String) = compose.onNodeWithText(text).performClick()

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performScrollTo().performClick()

    private fun assertShown(text: String) = compose.onNodeWithText(text, substring = true).assertIsDisplayed()

    /** Brings [text] on screen in a screen that scrolls as a whole. */
    private fun scrollTo(text: String) {
        compose.onNodeWithText(text, substring = true).performScrollTo()
    }

    @Test
    fun `a guard's shift tab lists the own schedules and opens one without asking again`() {
        schedules.stored = { listOf(schedule) }
        open(testUser(AccountType.GUARD), tab = MainDestination.SHIFT)

        assertShown("Morning Shift")
        assertShown("08:00 AM to 04:00 PM")
        assertShown("2026-03-01")
        compose.onNodeWithContentDescription(string(R.string.go_back)).assertDoesNotExist()

        tap(string(R.string.view_info))

        compose.onAllNodesWithText(string(R.string.shift_details)).onFirst().assertIsDisplayed()
        scrollTo("Omar hassan")
        assertShown("Omar hassan")
        scrollTo("Collect the keys")
        assertShown("Collect the keys")
        assertTrue(schedules.allRequests.isEmpty())

        pressBack()
        assertShown(string(R.string.view_info))
    }

    @Test
    fun `shift details lead with the shift, the site and the instructions, and end with the guard's own details`() {
        schedules.stored = { listOf(schedule) }
        open(testUser(AccountType.GUARD), tab = MainDestination.SHIFT)
        tap(string(R.string.view_info))

        // The details scroll as a whole, so every card is laid out, on screen or not.
        fun top(text: String) = compose.onNodeWithText(text).fetchSemanticsNode().positionInRoot.y
        val site = top(string(R.string.site_details))
        val instructions = top(string(R.string.instruction))
        val employee = top(string(R.string.employee_details))
        assertTrue(site < instructions && instructions < employee)
    }

    @Test
    fun `shift details offer Call under each phone and View on map under a placed address`() {
        val placed = schedule.site?.copy(mobile = "+965 2222 3333", location = GeoPoint(coordinates = listOf(47.9776, 29.3763)))
        schedules.stored = { listOf(schedule.copy(site = placed)) }
        open(testUser(AccountType.GUARD), tab = MainDestination.SHIFT)
        tap(string(R.string.view_info))

        compose.onNode(hasText(string(R.string.site_location_view_on_map)) and hasClickAction()).performScrollTo().assertIsDisplayed()
        compose.onAllNodes(hasText(string(R.string.contact_call)) and hasClickAction()).assertCountEquals(2)

        // The site comes before the guard's own details, so its Call is the first.
        compose.onAllNodes(hasText(string(R.string.contact_call)) and hasClickAction()).onFirst().performScrollTo().performClick()

        val dialled = shadowOf(compose.activity).nextStartedActivity
        assertEquals(Intent.ACTION_DIAL, dialled.action)
        assertEquals("tel:+96522223333", dialled.dataString)
    }

    @Test
    fun `home's schedule card and a notification reach the schedules too`() {
        schedules.allAnswer = { listOf(schedule.copy(id = "s-9")) }
        schedules.stored = { listOf(schedule) }
        open(testUser(AccountType.SITE_SUPERVISOR))

        go("to today's schedule")
        scrollTo("North Gate")
        assertShown("North Gate")
        assertEquals(listOf<Int?>(8), schedules.allRequests)

        pressBack()
        go("to schedule notification")
        assertShown("Morning Shift")
        compose.onNodeWithContentDescription(string(R.string.go_back)).assertIsDisplayed()
        assertEquals(8, schedules.pageRequests.last().query.assigneeUserType)
    }

    @Test
    fun `a guard opens a month's payslip from the profile menu and downloads it`() {
        payslips.answer = { month, year -> Payslip(month = month, year = year, finalSalary = 320.0, netWage = 300.5) }
        open(
            testUser(AccountType.GUARD).copy(
                id = "account-1",
                guardDetails = GuardDetails(user = "guard-user-1", joinDate = Instant.parse("2025-12-03T08:00:00Z")),
            ),
        )

        go("to profile")
        tap(string(R.string.payslips))

        assertShown("${string(R.string.payslips_for)} 2026")
        tap(string(R.string.february))

        assertShown("${string(R.string.payslip)} ${string(R.string.february)} 2026")
        scrollTo(string(R.string.payable_salary))
        assertShown("KWD 320.00")
        assertEquals(listOf(2 to 2026), payslips.requests)

        compose.onNodeWithContentDescription(string(R.string.download)).performClick()
        compose.waitUntil { files.opened.isNotEmpty() }
        assertEquals(listOf(ScriptedPayslipRepository.Download("guard-user-1", 2, 2026)), payslips.downloads)
    }

    @Test
    fun `my policy shows the policies addressed to the user, each in all four languages`() {
        policies.stored = {
            listOf(
                Policy(
                    id = "p-1",
                    title = LocalizedText(mapOf("en" to "Uniform rules", "ar" to "قواعد الزي")),
                    description = LocalizedText(mapOf("en" to "<p>Wear the uniform</p>")),
                    targetType = 5,
                    status = 1,
                ),
            )
        }
        open(testUser(AccountType.GUARD))

        go("to my policy")
        assertShown(string(R.string.my_policy))
        assertShown("Wear the uniform")
        assertEquals(PolicyListType.ASSIGNED, policies.queries.single().type)

        tap("Uniform rules")
        assertShown(string(R.string.policy_details))
        compose.onNode(hasText("AR") and hasClickAction()).performClick()
        assertShown("قواعد الزي")
    }

    @Test
    fun `a company writes a policy in every language and finds the list fresh on the way back`() {
        open(testUser(AccountType.COMPANY))
        go("to company policies")
        assertShown(string(R.string.no_policy_found))
        val listLoads = policies.calls.count { it.startsWith("policies") }

        compose.onNodeWithContentDescription(string(R.string.add_policy)).performClick()
        assertShown(string(R.string.add_policy))
        go("${string(R.string.visible_to)} *")
        compose.onNode(hasText(string(R.string.employee)) and hasClickAction()).performClick()

        AppLanguage.entries.forEach { language ->
            compose.onNode(hasText("${language.code.uppercase()} *") and hasClickAction()).performScrollTo().performClick()
            compose.onNode(hasSetTextAction() and hasText(string(R.string.title))).performTextInput("Uniform rules")
            compose.onNode(hasSetTextAction() and hasContentDescription(string(R.string.enter_description_param, language.nativeName)))
                .performTextInput("Wear the uniform on every shift.")
        }
        compose.onNode(hasText(string(R.string.save)) and hasClickAction()).performClick()

        compose.waitUntil { policies.saved.isNotEmpty() }
        val request = policies.saved.single()
        assertEquals(5, request.targetType)
        assertEquals("Uniform rules", request.title["ar"])
        assertEquals("<p>Wear the uniform on every shift.</p>", request.description["ur"])
        compose.waitUntil { policies.calls.count { it.startsWith("policies") } > listLoads }
        assertShown(string(R.string.create_policy))
    }

    @Test
    fun `a company edits a policy whose text holds markup and signs, and keeps its template`() {
        val stored = Policy(
            id = "p-7",
            title = LocalizedText(mapOf("en" to "Pay 50% & more?", "ar" to "الأجر #1", "hi" to "वेतन नियम", "ur" to "تنخواہ / اصول")),
            description = LocalizedText(
                mapOf(
                    "en" to "<p>Read <a href=\"https://example.com/a?b=1&amp;c=2#top\">this</a> &amp; sign</p>",
                    "ar" to "<p>اقرأ القواعد</p>",
                    "hi" to "<ul><li>नियम एक</li></ul>",
                    "ur" to "<p>قواعد پڑھیں</p>",
                ),
            ),
            targetType = 8,
            status = Policy.STATUS_ACTIVE,
            policyTemplate = solutions.maham.core.model.PolicyTemplateRef(id = "tpl-3"),
        )
        policies.stored = { listOf(stored) }
        open(testUser(AccountType.COMPANY))
        go("to company policies")

        tap(string(R.string.edit))

        assertShown(string(R.string.edit_policy))
        compose.onNodeWithText("Pay 50% & more?").assertIsDisplayed()
        compose.onNode(hasText(string(R.string.update)) and hasClickAction()).performClick()

        compose.waitUntil { policies.saved.isNotEmpty() }
        val request = policies.saved.single()
        assertEquals("p-7", request.id)
        assertEquals(8, request.targetType)
        assertEquals("tpl-3", request.policyTemplate)
        assertEquals("الأجر #1", request.title["ar"])
        assertEquals(
            "<p>Read <a href=\"https://example.com/a?b=1&amp;c=2#top\" target=\"_blank\">this</a> &amp; sign</p>",
            request.description["en"],
        )
        assertEquals("<ul><li>नियम एक</li></ul>", request.description["hi"])
    }
}
