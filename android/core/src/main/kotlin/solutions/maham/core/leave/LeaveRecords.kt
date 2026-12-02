package solutions.maham.core.leave

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.Leave
import solutions.maham.core.session.SessionEndListener

/**
 * The leaves the lists and the details last showed, so that the edit form starts from the same
 * record, as the Flutter form receives the record itself. A change made on any leave screen is
 * counted in [version], so that the lists and details behind it load again, as the Flutter
 * screens do when the one in front closes with a change. Cleared when the session ends.
 */
class LeaveRecords : SessionEndListener {

    @Volatile
    private var leaves: List<Leave> = emptyList()

    private val changes = MutableStateFlow(0)

    /** Raised by one after every applied, changed, answered or cancelled leave. */
    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(leave: Leave) {
        val id = leave.id ?: return
        leaves = listOf(leave) + leaves.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun leave(id: String): Leave? = leaves.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        leaves = emptyList()
    }

    private companion object {
        // A few are enough: the user goes from a list to one leave and back.
        const val KEPT = 10
    }
}
