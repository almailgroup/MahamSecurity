package solutions.maham.feature.profile

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.menu.ProfileMenu
import solutions.maham.core.menu.ProfileMenuEntry
import solutions.maham.core.menu.ProfileMenuItem
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The question the menu is asking, if any. */
enum class ProfileDialog { SIGN_OUT, DELETE_ACCOUNT }

/**
 * @property name the user's name, or a dash when the server has none.
 * @property companyName shown only when the profile carries one.
 * @property accountType null only in the instant between the end of the session and the
 *   screen going away.
 * @property canConfirmDeletion the word in the confirmation field is exactly [DELETE_CONFIRMATION_WORD].
 * @property isWorking the request of the open dialog is running.
 */
data class ProfileUiState(
    val name: String = MISSING_VALUE,
    val email: String = MISSING_VALUE,
    val companyName: String? = null,
    val imageUrl: String? = null,
    val accountType: AccountType? = null,
    val showsUserProfileButton: Boolean = false,
    val entries: List<ProfileMenuEntry> = emptyList(),
    val dialog: ProfileDialog? = null,
    val canConfirmDeletion: Boolean = false,
    val isWorking: Boolean = false,
) {
    /** The count on the line of [item], in a group or not; zero when it has none. */
    fun badgeOf(item: ProfileMenuItem): Int =
        entries.flatMap { listOf(it) + it.children.orEmpty() }.firstOrNull { it.item == item }?.badge ?: 0
}

/** What the user types to confirm the deletion request; not translated, as in the Flutter app. */
const val DELETE_CONFIRMATION_WORD = "DELETE"

private const val MISSING_VALUE = "-"

/**
 * The profile menu: who is signed in, the lines that account may see with their waiting
 * counts, and the two actions that live in the menu itself, signing out and asking for the
 * account to be deleted.
 */
@HiltViewModel
class ProfileViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val accounts: AccountRepository,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val chat: ChatHub,
) : ViewModel() {

    val deleteConfirmationField = TextFieldState()

    private val progress = MutableStateFlow(Progress())

    val state: StateFlow<ProfileUiState> = combine(
        sessionManager.state,
        pendingCounts.summary,
        snapshotFlow { deleteConfirmationField.text.toString() },
        progress,
        chat.unreadTotal,
        ::describe,
    ).stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = describe(sessionManager.state.value, pendingCounts.summary.value, "", Progress(), chat.unreadTotal.value),
    )

    private fun describe(
        session: SessionState,
        summary: DashboardSummary?,
        confirmation: String,
        progress: Progress,
        chatUnread: Int,
    ): ProfileUiState {
        val user = session.user
        val access = Access.of(session)
        return ProfileUiState(
            name = user?.name?.ifBlank { null } ?: MISSING_VALUE,
            email = user?.email?.ifBlank { null } ?: MISSING_VALUE,
            companyName = user?.companyDetails?.companyName?.ifBlank { null },
            imageUrl = mediaUrls.url(user?.profileImage),
            accountType = user?.accountType,
            showsUserProfileButton = ProfileMenu.showsUserProfileButton(access),
            entries = ProfileMenu.entries(access, summary, chatUnread),
            dialog = progress.dialog,
            canConfirmDeletion = confirmation == DELETE_CONFIRMATION_WORD,
            isWorking = progress.working,
        )
    }

    /**
     * Brings the waiting counts up to date and, for a company role, the permissions of the
     * role. The screen calls it when the menu opens and on every return to it, because both
     * can have changed on the screen the user comes back from.
     */
    fun refresh() {
        viewModelScope.launch { pendingCounts.refresh() }
        if (sessionManager.state.value.user?.accountType?.usesRolePermissions == true) {
            viewModelScope.launch {
                try {
                    sessionManager.refreshPermissions()
                } catch (cancellation: CancellationException) {
                    throw cancellation
                } catch (failure: Exception) {
                    messenger.showError(failure)
                }
            }
        }
    }

    fun askToSignOut() = ask(ProfileDialog.SIGN_OUT)

    fun askToDeleteAccount() {
        deleteConfirmationField.clearText()
        ask(ProfileDialog.DELETE_ACCOUNT)
    }

    private fun ask(dialog: ProfileDialog) {
        progress.update { if (it.working) it else it.copy(dialog = dialog) }
    }

    fun dismissDialog() {
        progress.update { if (it.working) it else it.copy(dialog = null) }
    }

    /**
     * Signs out. The server is told first; when that fails the user stays signed in and sees
     * why. On success the session ends and the app shows the sign-in screen by itself.
     */
    fun signOut() {
        if (!begin(ProfileDialog.SIGN_OUT)) return
        viewModelScope.launch {
            try {
                sessionManager.signOut()
                // The dialog keeps its spinner until the screen is gone with the session.
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                progress.value = Progress()
                messenger.showError(failure)
            }
        }
    }

    /** Sends the deletion request for approval. The user stays signed in. */
    fun requestAccountDeletion() {
        // Read from the field itself: the state can be one frame behind it.
        if (deleteConfirmationField.text.toString() != DELETE_CONFIRMATION_WORD) return
        if (!begin(ProfileDialog.DELETE_ACCOUNT)) return
        viewModelScope.launch {
            try {
                accounts.requestAccountDeletion()
                messenger.showSuccess(uiText(R.string.account_delete_request_submitted_successfully))
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                progress.value = Progress()
            }
        }
    }

    /** Marks the open [dialog] as working. False when it is not open or already working. */
    private fun begin(dialog: ProfileDialog): Boolean {
        var started = false
        progress.update { current ->
            started = current.dialog == dialog && !current.working
            if (started) current.copy(working = true) else current
        }
        return started
    }

    private data class Progress(val dialog: ProfileDialog? = null, val working: Boolean = false)
}
