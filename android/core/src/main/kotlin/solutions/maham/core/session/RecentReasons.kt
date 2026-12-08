package solutions.maham.core.session

/**
 * The last [LIMIT] reasons the signed-in person typed to reject a request (an attendance
 * request, a manual entry, a leave, a missed selfie), newest first. They are kept on the device
 * and go with the rest of the session at sign-out. The reject forms offer them as one-tap
 * choices; typing stays possible.
 */
class RecentReasons internal constructor(private val storage: SessionStorage) {

    suspend fun all(): List<String> = storage.recentReasons().take(LIMIT)

    /** Puts [reason] first, once, after a rejection was sent with it. */
    suspend fun remember(reason: String) {
        val before = all()
        val after = added(before, reason)
        if (after != before) storage.saveRecentReasons(after)
    }

    companion object {
        const val LIMIT = 3

        /** [reasons] with [reason] first: trimmed, once in any letter case, at most [LIMIT]. */
        fun added(reasons: List<String>, reason: String): List<String> {
            val text = reason.trim()
            if (text.isEmpty()) return reasons
            return (listOf(text) + reasons.filterNot { it.equals(text, ignoreCase = true) }).take(LIMIT)
        }
    }
}
