package solutions.maham.core.time

import kotlin.time.Clock
import kotlin.time.Instant

/** The current moment; a seam so that tests can choose it. */
fun interface TimeSource {
    fun now(): Instant

    companion object {
        val SYSTEM = TimeSource { Clock.System.now() }
    }
}
