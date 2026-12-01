package solutions.maham.core.dashboard

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.User
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.session.SessionEndListener

/**
 * The dashboard summary of the signed-in user, shared by every screen that shows a badge of
 * waiting items: the profile menu, the settings menu and the dashboard.
 *
 * A screen calls [refresh] when it opens and when the user returns to it, and draws from
 * [summary]. The numbers are decoration: a refresh that fails keeps the last ones and says
 * nothing.
 *
 * @param signedInUser the user of the current session, or null; asked on every refresh. It is
 *   a function because the session manager, which answers it, in turn tells this class when
 *   the session ends.
 */
class PendingCounts(
    private val dashboard: DashboardRepository,
    private val signedInUser: () -> User?,
) : SessionEndListener {

    private val current = MutableStateFlow<DashboardSummary?>(null)

    /** Null until the first answer of this session. */
    val summary: StateFlow<DashboardSummary?> = current.asStateFlow()

    suspend fun refresh() {
        val user = signedInUser() ?: return
        if (user.accountType == AccountType.GUARD) {
            // A guard manages no requests; the server is not asked.
            current.value = DashboardSummary()
            return
        }
        val answer = try {
            dashboard.summary()
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: Exception) {
            return
        }
        // An answer that arrives after a sign-out, or in the session of another user, is not theirs.
        if (signedInUser()?.id == user.id) current.value = answer
    }

    override suspend fun onSessionEnded() {
        current.value = null
    }
}
