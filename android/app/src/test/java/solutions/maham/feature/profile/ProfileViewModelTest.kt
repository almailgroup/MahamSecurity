package solutions.maham.feature.profile

import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.menu.ProfileMenuItem
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.CompanyDetails
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.realtime.SocketMessage
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.SignOutAuthRepository
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class ProfileViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository()
    private val auth = SignOutAuthRepository()
    private val dashboard = ScriptedDashboardRepository()
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager

    private val chat = ChatHub(FakeSocketClient())

    private suspend fun viewModel(user: User, vararg permissions: Permission): ProfileViewModel {
        sessionManager = signedInSession(user, *permissions, accounts = accounts, auth = auth)
        accounts.calls.clear()
        return ProfileViewModel(sessionManager, pendingCountsOf(sessionManager, dashboard), accounts, testMediaUrls, messenger, chat)
    }

    private fun ProfileViewModel.items() = state.value.entries.map { it.item }

    @Test
    fun `the header shows who is signed in`() = runTest {
        val user = testUser(AccountType.GUARD).copy(
            profileImage = "profile/aisha.jpg",
            companyDetails = CompanyDetails(companyName = "Al Noor Security"),
        )

        val state = viewModel(user).state.value

        assertEquals("Aisha Rahman", state.name)
        assertEquals("aisha@example.com", state.email)
        assertEquals("Al Noor Security", state.companyName)
        assertEquals("https://example-bucket.s3.me-south-1.amazonaws.com/profile/aisha.jpg", state.imageUrl)
        assertEquals(AccountType.GUARD, state.accountType)
        assertTrue(state.showsUserProfileButton)
    }

    @Test
    fun `missing values show a dash, and no company line or picture`() = runTest {
        val state = viewModel(User(id = "u", accountType = AccountType.SITE_SUPERVISOR)).state.value

        assertEquals("-", state.name)
        assertEquals("-", state.email)
        assertNull(state.companyName)
        assertNull(state.imageUrl)
    }

    @Test
    fun `each account type gets its own menu`() = runTest {
        assertEquals(ProfileMenuItem.ATTENDANCE, viewModel(testUser(AccountType.GUARD)).items().first())
        assertEquals(ProfileMenuItem.EMPLOYEE, viewModel(testUser(AccountType.SITE_SUPERVISOR)).items().first())
        assertEquals(31, viewModel(testUser(AccountType.COMPANY)).items().size)
    }

    @Test
    fun `a company role sees what its permissions allow, and the profile button needs one too`() = runTest {
        val bare = viewModel(testUser(AccountType.COMPANY_ROLE))
        assertFalse(ProfileMenuItem.EMPLOYEE in bare.items())
        assertFalse(bare.state.value.showsUserProfileButton)

        val allowed = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.EMPLOYEE_LIST, Permission.COMPANY_PROFILE_VIEW)
        assertTrue(ProfileMenuItem.EMPLOYEE in allowed.items())
        assertTrue(allowed.state.value.showsUserProfileButton)
    }

    @Test
    fun `the Chat row counts the unread chat messages the server reports`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        fun badge() = viewModel.state.value.entries.first { it.item == ProfileMenuItem.CHAT }.badge
        assertEquals(0, badge())

        chat.onMessage(SocketMessage(ChatEvents.INBOX, Json.parseToJsonElement("""{"data":[],"meta":{"unreadTotal":6}}""")))

        assertEquals(6, badge())
    }

    @Test
    fun `a refresh loads the waiting counts into the badges`() = runTest {
        dashboard.answer = { DashboardSummary(pendingProfileRequests = 4) }
        val viewModel = viewModel(testUser(AccountType.SITE_SUPERVISOR))
        fun badge() = viewModel.state.value.entries.first { it.item == ProfileMenuItem.PROFILE_UPDATE_REQUESTS }.badge
        assertEquals(0, badge())

        viewModel.refresh()

        assertEquals(1, dashboard.calls)
        assertEquals(4, badge())
        assertEquals("only a company role has permissions to refresh", emptyList<String>(), accounts.calls)
    }

    @Test
    fun `a guard's refresh asks the server for nothing`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))

        viewModel.refresh()

        assertEquals(0, dashboard.calls)
        assertEquals(emptyList<String>(), accounts.calls)
    }

    @Test
    fun `a company role's refresh also fetches the permissions, and the menu follows them`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY_ROLE))
        accounts.permissionsAnswer = { listOf("site_list", "employee_list") }
        assertFalse(ProfileMenuItem.SITE in viewModel.items())

        viewModel.refresh()

        assertEquals(listOf("rolePermissions"), accounts.calls)
        assertEquals(1, dashboard.calls)
        assertTrue(ProfileMenuItem.SITE in viewModel.items())
        assertTrue(ProfileMenuItem.EMPLOYEE in viewModel.items())
    }

    @Test
    fun `a failed permission refresh keeps the menu and says why`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.SITE_LIST)
        val shown = record(messenger)

        viewModel.refresh()

        assertTrue(ProfileMenuItem.SITE in viewModel.items())
        assertEquals(listOf(AppMessage(uiText(R.string.internet_error_description), MessageKind.ERROR)), shown)
    }

    @Test
    fun `signing out asks first, then tells the server and ends the session`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))

        viewModel.signOut()
        assertEquals("nothing happens before the question was asked", 0, auth.signOutCalls)

        viewModel.askToSignOut()
        assertEquals(ProfileDialog.SIGN_OUT, viewModel.state.value.dialog)
        viewModel.signOut()

        assertEquals(1, auth.signOutCalls)
        assertEquals(SessionState.SignedOut, sessionManager.state.value)
    }

    @Test
    fun `the sign-out question can be withdrawn`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        viewModel.askToSignOut()

        viewModel.dismissDialog()

        assertNull(viewModel.state.value.dialog)
        assertEquals(0, auth.signOutCalls)
        assertTrue(sessionManager.state.value is SessionState.SignedIn)
    }

    @Test
    fun `while the server is being told, the dialog waits and a second tap does nothing`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        val gate = CompletableDeferred<Unit>()
        auth.signOutAnswer = { gate.await() }
        viewModel.askToSignOut()

        viewModel.signOut()
        viewModel.signOut()
        viewModel.dismissDialog()

        assertEquals(1, auth.signOutCalls)
        assertEquals(ProfileDialog.SIGN_OUT, viewModel.state.value.dialog)
        assertTrue(viewModel.state.value.isWorking)

        gate.complete(Unit)
        assertEquals(SessionState.SignedOut, sessionManager.state.value)
    }

    @Test
    fun `a sign-out the server could not be told about leaves the user signed in and says why`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        val shown = record(messenger)
        auth.signOutAnswer = { throw ApiException.NoConnection() }
        viewModel.askToSignOut()

        viewModel.signOut()

        assertTrue(sessionManager.state.value is SessionState.SignedIn)
        assertNull(viewModel.state.value.dialog)
        assertFalse(viewModel.state.value.isWorking)
        assertEquals(listOf(AppMessage(uiText(R.string.internet_error_description), MessageKind.ERROR)), shown)
    }

    @Test
    fun `the deletion request needs the word DELETE, exactly`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        viewModel.askToDeleteAccount()
        assertEquals(ProfileDialog.DELETE_ACCOUNT, viewModel.state.value.dialog)
        assertFalse(viewModel.state.value.canConfirmDeletion)

        viewModel.deleteConfirmationField.type("DELET")
        assertFalse(viewModel.state.value.canConfirmDeletion)
        viewModel.requestAccountDeletion()
        assertEquals(emptyList<String>(), accounts.calls)

        viewModel.deleteConfirmationField.type("DELETE")
        assertTrue(viewModel.state.value.canConfirmDeletion)
    }

    @Test
    fun `a sent deletion request closes the dialog, says so and keeps the user signed in`() = runTest {
        val viewModel = viewModel(testUser(AccountType.SITE_SUPERVISOR))
        val shown = record(messenger)
        accounts.deletionAnswer = {}
        viewModel.askToDeleteAccount()
        viewModel.deleteConfirmationField.type("DELETE")

        viewModel.requestAccountDeletion()

        assertEquals(listOf("requestAccountDeletion"), accounts.calls)
        assertNull(viewModel.state.value.dialog)
        assertTrue(sessionManager.state.value is SessionState.SignedIn)
        assertEquals(
            listOf(AppMessage(uiText(R.string.account_delete_request_submitted_successfully), MessageKind.SUCCESS)),
            shown,
        )
    }

    @Test
    fun `a refused deletion request shows the server's words`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        val shown = record(messenger)
        accounts.deletionAnswer = { throw httpFailure(400, "A delete request is already pending.") }
        viewModel.askToDeleteAccount()
        viewModel.deleteConfirmationField.type("DELETE")

        viewModel.requestAccountDeletion()

        assertNull(viewModel.state.value.dialog)
        assertEquals(listOf(AppMessage(uiText("A delete request is already pending."), MessageKind.ERROR)), shown)
    }

    @Test
    fun `the confirmation word is asked for afresh every time`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        viewModel.askToDeleteAccount()
        viewModel.deleteConfirmationField.type("DELETE")
        viewModel.dismissDialog()

        viewModel.askToDeleteAccount()
        // What the next frame does in the app: tells observers that the field was cleared.
        Snapshot.sendApplyNotifications()

        assertEquals("", viewModel.deleteConfirmationField.text.toString())
        assertFalse(viewModel.state.value.canConfirmDeletion)
        viewModel.requestAccountDeletion()
        assertEquals(emptyList<String>(), accounts.calls)
    }
}
