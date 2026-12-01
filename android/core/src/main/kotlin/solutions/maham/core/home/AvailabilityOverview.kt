package solutions.maham.core.home

import java.util.concurrent.atomic.AtomicInteger
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.SessionEndListener

/**
 * @property freeingUp people whose schedule ends within a week.
 * @property free people without a schedule.
 * @property isLoading a load is running; with both lists empty there is nothing to show yet.
 */
data class AvailabilityState(
    val workforce: Workforce = Workforce.EMPLOYEES,
    val freeingUp: List<EmployeeAvailability> = emptyList(),
    val free: List<EmployeeAvailability> = emptyList(),
    val isLoading: Boolean = false,
)

/**
 * The availability overview of the company's dashboard: who is free and who will be, for the
 * employees or for the site supervisors. A failed load keeps what was shown and says nothing,
 * as in the Flutter app.
 */
class AvailabilityOverview(private val repository: HomeRepository) : SessionEndListener {

    private val current = MutableStateFlow(AvailabilityState())

    val state: StateFlow<AvailabilityState> = current.asStateFlow()

    // Raised by every load, so that the answer for a workforce the user has left is dropped.
    private val requests = AtomicInteger()

    /** Loads both lists of [workforce]. Does nothing while the same workforce is already loading. */
    suspend fun load(workforce: Workforce = current.value.workforce) {
        val before = current.value
        if (before.isLoading && before.workforce == workforce) return

        val mine = requests.incrementAndGet()
        val switching = before.workforce != workforce
        current.value = AvailabilityState(
            workforce = workforce,
            freeingUp = if (switching) emptyList() else before.freeingUp,
            free = if (switching) emptyList() else before.free,
            isLoading = true,
        )
        try {
            val (free, freeingUp) = coroutineScope {
                val free = async { repository.employeeAvailability(FREE, workforce, LIMIT) }
                val freeingUp = async { repository.employeeAvailability(WITHIN_A_WEEK, workforce, LIMIT) }
                free.await() to freeingUp.await()
            }
            if (requests.get() == mine) {
                current.value = AvailabilityState(workforce = workforce, freeingUp = freeingUp, free = free)
            }
        } catch (cancellation: CancellationException) {
            settle(mine)
            throw cancellation
        } catch (_: Exception) {
            settle(mine)
        }
    }

    private fun settle(mine: Int) {
        current.update { if (requests.get() == mine) it.copy(isLoading = false) else it }
    }

    override suspend fun onSessionEnded() {
        requests.incrementAndGet()
        current.value = AvailabilityState()
    }

    companion object {
        /** A section shows this many people and offers the full list when there are more. */
        const val VISIBLE = 4

        private const val LIMIT = 5
        private const val FREE = "free"
        private const val WITHIN_A_WEEK = "7"
    }
}
