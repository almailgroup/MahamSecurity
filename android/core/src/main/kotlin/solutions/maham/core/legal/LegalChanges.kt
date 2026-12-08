package solutions.maham.core.legal

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/**
 * Tells a legal page that it was saved in the editor above it, so that the page shows the new
 * text when the user comes back to it, as the Flutter page loads again when the editor closes.
 */
class LegalChanges {

    private val counter = MutableStateFlow(0)

    /** Goes up by one with every save. */
    val revision: StateFlow<Int> = counter.asStateFlow()

    fun recordChange() {
        counter.update { it + 1 }
    }
}
