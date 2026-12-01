package solutions.maham.core.attendance

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/**
 * Tells the employees' attendance list that a day was changed on the day's own screen, so
 * that the list shows the change when the user comes back to it, as the Flutter list reloads
 * when the day's screen closes with changes.
 */
class AttendanceChanges {

    private val counter = MutableStateFlow(0)

    /** Goes up by one with every change. */
    val revision: StateFlow<Int> = counter.asStateFlow()

    fun recordChange() {
        counter.update { it + 1 }
    }
}
