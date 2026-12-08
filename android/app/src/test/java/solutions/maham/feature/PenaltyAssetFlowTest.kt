package solutions.maham.feature

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetAssignmentRef
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.AssetHistoryEntry
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.assets.AssetAssignRoute
import solutions.maham.feature.assets.AssetAssignViewModel
import solutions.maham.feature.assets.AssetCategoriesViewModel
import solutions.maham.feature.assets.AssetDetailsRoute
import solutions.maham.feature.assets.AssetDetailsViewModel
import solutions.maham.feature.assets.AssetFormRoute
import solutions.maham.feature.assets.AssetFormViewModel
import solutions.maham.feature.assets.AssetListViewModel
import solutions.maham.feature.assets.AssetViewModels
import solutions.maham.feature.assets.AssetsFeature
import solutions.maham.feature.penalties.PenaltiesFeature
import solutions.maham.feature.penalties.PenaltiesViewModel
import solutions.maham.feature.penalties.PenaltyDetailsRoute
import solutions.maham.feature.penalties.PenaltyDetailsViewModel
import solutions.maham.feature.penalties.PenaltyFormRoute
import solutions.maham.feature.penalties.PenaltyFormViewModel
import solutions.maham.feature.penalties.PenaltyOptionFormRoute
import solutions.maham.feature.penalties.PenaltyOptionFormViewModel
import solutions.maham.feature.penalties.PenaltyOptionsViewModel
import solutions.maham.feature.penalties.PenaltyViewModels
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AssetCategoriesRoute
import solutions.maham.navigation.AssetsRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.PenaltyOptionsRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakePlaceNamer
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAssetRepository
import solutions.maham.testing.ScriptedPenaltyRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The penalty and asset screens as the app wires them: the real features in the real signed-in
 * navigation, on a real session. Only the server, the location and Hilt are replaced.
 */
class PenaltyAssetFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val messenger = AppMessenger()
    private val penalties = ScriptedPenaltyRepository()
    private val assets = ScriptedAssetRepository()
    private val penaltyRecords = PenaltyRecords()
    private val assetRecords = AssetRecords()
    private lateinit var sessionManager: SessionManager
    private val felt = mutableListOf<HapticFeedbackType>()
    private val haptics = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            felt += hapticFeedbackType
        }
    }

    private val penaltyViewModels = object : PenaltyViewModels {
        @Composable
        override fun list() = viewModel {
            PenaltiesViewModel(penalties, penaltyRecords, sessionManager, pendingCountsOf(sessionManager), FakeExportFileStore(), time, testMediaUrls, messenger)
        }

        @Composable
        override fun details(route: PenaltyDetailsRoute) = viewModel {
            PenaltyDetailsViewModel(route.penaltyId, penalties, penaltyRecords, sessionManager, pendingCountsOf(sessionManager), FakePlaceNamer(), testMediaUrls, messenger)
        }

        @Composable
        override fun form(route: PenaltyFormRoute) = viewModel {
            PenaltyFormViewModel(
                TaskWorkforce.of(route.assigneeUserType) ?: TaskWorkforce.EMPLOYEES,
                penalties,
                ScriptedUploadRepository(),
                penaltyRecords,
                pendingCountsOf(sessionManager),
                FakeDeviceLocator(),
                sessionManager,
                time,
                messenger,
            )
        }

        @Composable
        override fun options() = viewModel { PenaltyOptionsViewModel(penalties, penaltyRecords, sessionManager, messenger) }

        @Composable
        override fun optionForm(route: PenaltyOptionFormRoute) = viewModel {
            PenaltyOptionFormViewModel(route.optionId, route.readOnly, penalties, penaltyRecords, sessionManager, messenger)
        }
    }

    private val assetViewModels = object : AssetViewModels {
        @Composable
        override fun list() = viewModel { AssetListViewModel(assets, assetRecords, sessionManager, messenger) }

        @Composable
        override fun details(route: AssetDetailsRoute) = viewModel {
            AssetDetailsViewModel(route.assetId, assets, assetRecords, sessionManager, testMediaUrls, messenger)
        }

        @Composable
        override fun form(route: AssetFormRoute) = viewModel {
            AssetFormViewModel(route.assetId, assets, ScriptedUploadRepository(), assetRecords, sessionManager, testMediaUrls, messenger)
        }

        @Composable
        override fun assign(route: AssetAssignRoute) = viewModel {
            AssetAssignViewModel(route.assetId, route.reassign, assets, assetRecords, sessionManager, messenger)
        }

        @Composable
        override fun categories() = viewModel { AssetCategoriesViewModel(assets, sessionManager, messenger) }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Home and the notifications: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(PenaltiesRoute) }) { Text("to penalties") }
                            TextButton(onClick = { navigator.open(PenaltyOptionsRoute) }) { Text("to penalty options") }
                            TextButton(onClick = { navigator.open(AssetsRoute) }) { Text("to assets") }
                            TextButton(onClick = { navigator.open(AssetCategoriesRoute) }) { Text("to asset categories") }
                        }
                    }
                },
                AppFeature { app -> PenaltiesFeature(messenger).register(app, penaltyViewModels) },
                AppFeature { app -> AssetsFeature(messenger).register(app, assetViewModels) },
            ),
        )
    }

    private fun open(type: AccountType) {
        sessionManager = runBlocking { signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait")) }
        val navigation = MainNavigationState(MainDestination.forAccountType(type), MainDestination.HOME)
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme {
                    val messages = remember { SnackbarHostState() }
                    MessageEffect(messenger.messages, messages)
                    SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
                }
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    private fun tapInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text) and hasClickAction())
        compose.onNode(hasText(text) and hasClickAction()).performSemanticsAction(SemanticsActions.OnClick)
    }

    private val late = Penalty(
        id = "p-1",
        guardName = "Ali Hassan",
        siteName = "North Gate",
        createdByName = "Omar",
        sitePenaltyAmount = 15.0,
        status = 1,
        option = PenaltyOption(id = "o-1", title = LocalizedText(mapOf("en" to "Late arrival"))),
    )

    @Test
    fun `the company opens a penalty from the list, and adds one from the tab it is on`() {
        penalties.rows = listOf(late)
        open(AccountType.COMPANY)

        tap("to penalties")
        compose.onNodeWithText(string(R.string.employees)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.site_supervisors)).assertIsDisplayed()
        tapInList("Ali Hassan")

        compose.onNodeWithText(string(R.string.penalty_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.penalty_information)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Late arrival").performScrollTo().assertIsDisplayed()
        tap(string(R.string.approve))
        compose.onNodeWithText(string(R.string.penalty_company_approved_amount)).assertIsDisplayed()
    }

    @Test
    fun `adding a penalty opens the form, which says what is missing`() {
        open(AccountType.COMPANY)

        tap("to penalties")
        compose.onNode(hasContentDescription(string(R.string.add_penalty)) and hasClickAction()).performClick()

        compose.onAllNodesWithText(string(R.string.add_penalty)).onFirst().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.select_assignee_type)).assertIsDisplayed()
        // The person is picked from a site, and the empty person field says so.
        compose.onNodeWithText(string(R.string.please_select_site_first)).performScrollTo().assertIsDisplayed()
        tap(string(R.string.submit))
        compose.onNodeWithText(string(R.string.please_select_site)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `Submit on the unfinished penalty buzzes and brings the first missing field back into view`() {
        open(AccountType.COMPANY)
        tap("to penalties")
        compose.onNode(hasContentDescription(string(R.string.add_penalty)) and hasClickAction()).performClick()
        compose.onNode(hasText(string(R.string.documents_attachments), substring = true)).performScrollTo()
        compose.onNodeWithText("${string(R.string.select)} ${string(R.string.sites_management)} *").assertIsNotDisplayed()

        tap(string(R.string.submit))
        compose.waitForIdle()

        compose.onNodeWithText(string(R.string.please_select_site)).assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertTrue(penalties.created.isEmpty())
    }

    @Test
    fun `Submit on an unfinished penalty option buzzes and names the language that is missing`() {
        open(AccountType.COMPANY)
        tap("to penalty options")
        compose.onNode(hasContentDescription(string(R.string.add_penalty_option)) and hasClickAction()).performClick()

        tap(string(R.string.submit))

        compose.onNodeWithText(string(R.string.penalty_option_name_required, AppLanguage.ENGLISH.nativeName)).assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertTrue(penalties.savedOptions.isEmpty())
    }

    @Test
    fun `Submit on the unfinished asset buzzes and brings the name back into view`() {
        assets.categories = listOf(AssetCategory(id = "c-1", title = "Radios", isActive = 1))
        open(AccountType.COMPANY)
        tap("to assets")
        tap(string(R.string.add_asset))
        compose.onNodeWithText(string(R.string.asset_photos)).performScrollTo()
        compose.onNodeWithText("${string(R.string.asset_name)} *").assertIsNotDisplayed()

        tap(string(R.string.submit))
        compose.waitForIdle()

        compose.onNodeWithText(string(R.string.asset_name_required)).assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertTrue(assets.saved.isEmpty())
    }

    @Test
    fun `the company adds a penalty option in every language`() {
        open(AccountType.COMPANY)

        tap("to penalty options")
        compose.onNodeWithText(string(R.string.no_penalty_options_found)).assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.add_penalty_option)) and hasClickAction()).performClick()

        compose.onNodeWithText(string(R.string.add_penalty_option)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.all_languages_required_hint)).assertIsDisplayed()
        compose.onNodeWithText("AR").assertIsDisplayed()
    }

    @Test
    fun `a guard sees their asset and hands it to a colleague`() {
        assets.mine = listOf(
            Asset(
                id = "a-1",
                name = "Radio",
                serialNumber = "SN-1",
                status = 4,
                isActive = 1,
                currentGuardId = "user-5",
                activeAssignment = AssetAssignmentRef(batchId = "b-1", level = 2, batchStatus = 2),
            ),
        )
        open(AccountType.GUARD)

        tap("to assets")
        compose.onNodeWithText("Radio").assertIsDisplayed()
        tapInList(string(R.string.reassign_asset))
        compose.onNodeWithText(string(R.string.asset_reassign_desc)).assertIsDisplayed()
    }

    @Test
    fun `the company opens an asset with its history, and its categories`() {
        val radio = Asset(
            id = "a-1",
            name = "Radio",
            serialNumber = "SN-1",
            status = 1,
            isActive = 1,
            history = listOf(AssetHistoryEntry(action = "CREATED", actorName = "Omar", createdAt = Instant.parse("2026-12-01T08:00:00Z"))),
        )
        assets.rows = listOf(radio)
        assets.categories = listOf(AssetCategory(id = "c-1", title = "Radios", isActive = 1))
        open(AccountType.COMPANY)

        tap("to assets")
        compose.onNodeWithText(string(R.string.add_asset)).assertIsDisplayed()
        tapInList(string(R.string.view_details))

        compose.onNodeWithText(string(R.string.asset_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.asset_action_created)).performScrollTo().assertIsDisplayed()
        pressBack()

        pressBack()
        tap("to asset categories")
        compose.onNodeWithText("Radios").assertIsDisplayed()
    }
}
