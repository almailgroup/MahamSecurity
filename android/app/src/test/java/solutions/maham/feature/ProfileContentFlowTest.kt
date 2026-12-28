package solutions.maham.feature

import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.PersonRef
import solutions.maham.core.model.ProfileChange
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.profile.AccountProfileBody
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.accountdeletion.AccountDeleteRequestsViewModel
import solutions.maham.feature.accountdeletion.AccountDeletionFeature
import solutions.maham.feature.auth.ScriptedAuthRepository
import solutions.maham.feature.bulletins.BulletinFeature
import solutions.maham.feature.bulletins.BulletinFormRoute
import solutions.maham.feature.bulletins.BulletinFormViewModel
import solutions.maham.feature.bulletins.BulletinViewModels
import solutions.maham.feature.bulletins.CompanyBulletinsViewModel
import solutions.maham.feature.bulletins.MyBulletinsViewModel
import solutions.maham.feature.editprofile.ChangeCredentialRoute
import solutions.maham.feature.editprofile.ChangeCredentialViewModel
import solutions.maham.feature.editprofile.EditProfileFeature
import solutions.maham.feature.editprofile.EditProfileViewModel
import solutions.maham.feature.editprofile.EditProfileViewModels
import solutions.maham.feature.feedback.FeedbackFeature
import solutions.maham.feature.feedback.FeedbackViewModel
import solutions.maham.feature.notes.NotesFeature
import solutions.maham.feature.notes.NotesViewModel
import solutions.maham.feature.profileupdates.ProfileUpdateRequestDetailsViewModel
import solutions.maham.feature.profileupdates.ProfileUpdateRequestsViewModel
import solutions.maham.feature.profileupdates.ProfileUpdateViewModels
import solutions.maham.feature.profileupdates.ProfileUpdatesFeature
import solutions.maham.navigation.AccountDeleteRequestsRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EditProfileRoute
import solutions.maham.navigation.EmployeeNotesRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.FeedbackRoute
import solutions.maham.navigation.ManageNewsRoute
import solutions.maham.navigation.MyAnnouncementsRoute
import solutions.maham.navigation.ProfileUpdateRequestDetailsRoute
import solutions.maham.navigation.ProfileUpdateRequestsRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeFaceDetector
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountDeleteRequestRepository
import solutions.maham.testing.ScriptedBulletinRepository
import solutions.maham.testing.ScriptedFeedbackRepository
import solutions.maham.testing.ScriptedNoteRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedProfileUpdateRequestRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The screens of the own profile, profile update requests, account delete requests, notes,
 * news, announcements and feedback, as the app wires them: the real features in the real
 * signed-in navigation, on a real session. Only the server and Hilt are replaced.
 */
class ProfileContentFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val messenger = AppMessenger()
    private val bulletins = ScriptedBulletinRepository()
    private val updates = ScriptedProfileUpdateRequestRepository()
    private val deletions = ScriptedAccountDeleteRequestRepository()
    private val notes = ScriptedNoteRepository()
    private val profiles = ScriptedProfileRepository()
    private val feedback = ScriptedFeedbackRepository()
    private val auth = ScriptedAuthRepository()
    private lateinit var sessionManager: SessionManager

    private val bulletinViewModels = object : BulletinViewModels {
        @Composable
        override fun mine(kind: BulletinKind) = viewModel(key = "mine-$kind") { MyBulletinsViewModel(kind, bulletins, sessionManager, testMediaUrls, messenger) }

        @Composable
        override fun company(kind: BulletinKind) = viewModel(key = "company-$kind") {
            CompanyBulletinsViewModel(kind, bulletins, sessionManager, messenger, testMediaUrls)
        }

        @Composable
        override fun form(route: BulletinFormRoute) = viewModel { BulletinFormViewModel(route, bulletins, ScriptedUploadRepository(), testMediaUrls, messenger) }
    }

    private val updateViewModels = object : ProfileUpdateViewModels {
        @Composable
        override fun list(route: ProfileUpdateRequestsRoute) = viewModel {
            ProfileUpdateRequestsViewModel(route, updates, sessionManager, testMediaUrls, messenger, time)
        }

        @Composable
        override fun details(requestId: String) = viewModel {
            ProfileUpdateRequestDetailsViewModel(requestId, updates, sessionManager, pendingCountsOf(sessionManager), testMediaUrls, messenger)
        }
    }

    private val profileViewModels = object : EditProfileViewModels {
        @Composable
        override fun profile() = viewModel {
            EditProfileViewModel(sessionManager, profiles, ScriptedUploadRepository(), FakeFaceDetector(), testMediaUrls, messenger, time)
        }

        @Composable
        override fun credential(route: ChangeCredentialRoute) = viewModel {
            ChangeCredentialViewModel(route, SavedStateHandle(), auth, profiles, sessionManager, messenger)
        }
    }

    @OptIn(ExperimentalLayoutApi::class)
    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Settings and the notifications: the ways the app reaches these screens.
                // Side by side, so that all of them fit above the tab bar with the app's 56dp tap areas.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        FlowRow {
                            TextButton(onClick = { navigator.open(EditProfileRoute) }) { Text("to profile") }
                            TextButton(onClick = { navigator.open(ProfileUpdateRequestsRoute()) }) { Text("to requests") }
                            TextButton(onClick = { navigator.open(ProfileUpdateRequestDetailsRoute("")) }) { Text("to empty request") }
                            TextButton(onClick = { navigator.open(AccountDeleteRequestsRoute(AccountType.GUARD.value)) }) { Text("to deletions") }
                            TextButton(onClick = { navigator.open(EmployeeNotesRoute()) }) { Text("to notes") }
                            TextButton(onClick = { navigator.open(ManageNewsRoute) }) { Text("to news") }
                            TextButton(onClick = { navigator.open(MyAnnouncementsRoute) }) { Text("to announcements") }
                            TextButton(onClick = { navigator.open(FeedbackRoute) }) { Text("to feedback") }
                        }
                    }
                },
                AppFeature { app -> BulletinFeature(messenger).register(app, bulletinViewModels) },
                AppFeature { app -> ProfileUpdatesFeature().register(app, updateViewModels) },
                AppFeature { app -> EditProfileFeature(messenger).register(app, profileViewModels) },
                AppFeature { app ->
                    AccountDeletionFeature().register(app) { type ->
                        viewModel { AccountDeleteRequestsViewModel(type, deletions, sessionManager, pendingCountsOf(sessionManager), messenger) }
                    }
                },
                AppFeature { app ->
                    NotesFeature(messenger).register(app) { site ->
                        viewModel { NotesViewModel(site, notes, ScriptedUploadRepository(), sessionManager, testMediaUrls, messenger, time) }
                    }
                },
                AppFeature { app -> FeedbackFeature().register(app) { viewModel { FeedbackViewModel(feedback, messenger, time) } } },
            ),
        )
    }

    private fun open(user: User) {
        sessionManager = runBlocking { signedInSession(user) }
        val navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), MainDestination.HOME)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    @Test
    fun `the company opens a profile update request from the list and approves it`() {
        val request = ProfileUpdateRequest(
            id = "p-1",
            employee = PersonRef(id = "g-1", name = "Omar Hassan"),
            site = PersonRef(id = "s-1", name = "North Gate"),
            companyStatus = 0,
            siteStatus = 1,
            changes = listOf(ProfileChange("gender", "male", "female")),
        )
        updates.rows = listOf(request)
        updates.details = mapOf("p-1" to request)
        open(testUser(AccountType.COMPANY))

        tap("to requests")
        tap("Omar Hassan")

        compose.onNodeWithText(string(R.string.requested_changes_caps)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.female)).performScrollTo().assertIsDisplayed()
        tap(string(R.string.approve))
        compose.onNodeWithText(string(R.string.approve_request_description)).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.approve)) and hasClickAction() and hasAnyAncestor(isDialog())).performClick()

        compose.waitForIdle()
        assertEquals(listOf("p-1"), updates.approved)
        // Back on the list, which loads again.
        compose.onNodeWithText(string(R.string.profile_update_requests)).assertIsDisplayed()
        assertEquals(2, updates.queries.size)
    }

    @Test
    fun `a notification without a request id shows an error state`() {
        open(testUser(AccountType.COMPANY))

        tap("to empty request")

        compose.onNodeWithText(string(R.string.unknown_error_title)).assertIsDisplayed()
    }

    @Test
    fun `a site supervisor changes the email address through codes and saves it`() {
        val supervisor = testUser(AccountType.SITE_SUPERVISOR).copy(mobile = "+965 51234567")
        auth.verifyAnswer = { "t-verified" }
        open(supervisor)

        tap("to profile")
        tap(string(R.string.change))
        compose.onNodeWithText(string(R.string.otp_verification_screen_description_email)).assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.otp_verification_screen_title))).performTextInput("1234")
        tap(string(R.string.verify))
        compose.onNodeWithText(string(R.string.please_enter_email_address)).assertIsDisplayed()
        compose.onNode(hasSetTextAction()).performTextInput("new@example.com")
        tap(string(R.string.continue_button_label))
        compose.onNode(hasContentDescription(string(R.string.otp_verification_screen_title))).performTextInput("9876")
        tap(string(R.string.verify))
        tap(string(R.string.continue_label))

        // The server saved the address with the code: the header shows it from the session, and the field.
        compose.onAllNodesWithText("new@example.com").assertCountEquals(2)
        compose.onNode(hasText(string(R.string.save)) and hasClickAction()).performScrollTo().performClick()
        compose.waitForIdle()
        assertEquals(
            listOf(AccountProfileBody(name = supervisor.name, email = "new@example.com", emailToken = "t-verified")),
            profiles.updates,
        )
    }

    @Test
    fun `the company's news list opens the form, and announcements list what was sent`() {
        bulletins.rows = listOf(
            Bulletin(id = "a-1", title = LocalizedText(mapOf("en" to "Eid holiday")), targetType = 5, createdBy = PersonRef(name = "Maham Co")),
        )
        open(testUser(AccountType.COMPANY))

        tap("to news")
        compose.onNodeWithText(string(R.string.create_news)).assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.add_news)) and hasClickAction()).performClick()
        compose.onNodeWithText(string(R.string.add_news)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.all_languages_required_hint)).assertIsDisplayed()
        pressBack()
        pressBack()

        tap("to announcements")
        compose.onNodeWithText(string(R.string.my_announcements)).assertIsDisplayed()
        compose.onNodeWithText("Eid holiday").assertIsDisplayed()
        compose.onNodeWithText("Maham Co").assertIsDisplayed()
    }

    @Test
    fun `My Announcements opens the reader on its tab, and the News tab beside it keeps each list`() {
        bulletins.rows = listOf(Bulletin(id = "a-1", title = LocalizedText(mapOf("en" to "Eid holiday")), targetType = 5))
        open(testUser(AccountType.GUARD))

        tap("to announcements")
        compose.onNodeWithText(string(R.string.my_announcements)).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.announcements_tab)) and hasClickAction()).assertIsSelected()

        tap(string(R.string.news_title))
        compose.onNodeWithText(string(R.string.my_news)).assertIsDisplayed()
        compose.onNodeWithText("Eid holiday").assertIsDisplayed()
        tap(string(R.string.announcements_tab))
        compose.onNodeWithText(string(R.string.my_announcements)).assertIsDisplayed()

        compose.waitForIdle()
        assertEquals("each tab reads its list once", listOf(BulletinKind.ANNOUNCEMENT, BulletinKind.NEWS), bulletins.queries.map { it.first })
        assertTrue(bulletins.queries.all { it.second.type == PolicyListType.ASSIGNED })
    }

    @Test
    fun `an employee's notes, the deletion requests and feedback open from their entries`() {
        open(testUser(AccountType.GUARD))

        tap("to notes")
        compose.onNodeWithText(string(R.string.notes)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.no_notes_found)).assertIsDisplayed()
        pressBack()

        tap("to feedback")
        compose.onNodeWithText(string(R.string.feedback_subtitle)).assertIsDisplayed()
        tap(string(R.string.bug))
        pressBack()

        tap("to deletions")
        compose.onNodeWithText("${string(R.string.employee)} — ${string(R.string.account_delete_request)}").assertIsDisplayed()
    }
}
