package solutions.maham.core.attendance

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PunchGateTest {

    private val gate = PunchGate()

    @Test
    fun `what stops the punch stays until it is cleared`() {
        assertNull(gate.blocker.value)

        gate.block(PunchBlocker.OUTSIDE_SITE)
        assertEquals(PunchBlocker.OUTSIDE_SITE, gate.blocker.value)

        gate.block(PunchBlocker.LOCATION_OFF)
        assertEquals(PunchBlocker.LOCATION_OFF, gate.blocker.value)

        gate.clear()
        assertNull(gate.blocker.value)
    }

    @Test
    fun `a check-in asked for elsewhere reaches the one who starts it, once`() = runTest {
        gate.requestCheckIn()
        gate.requestCheckIn()

        val first = launch { gate.checkInRequests.first() }
        runCurrent()
        assertTrue(first.isCompleted)

        val second = launch { gate.checkInRequests.first() }
        runCurrent()
        assertFalse("two taps before anyone listened are one check-in", second.isCompleted)
        second.cancel()
    }

    @Test
    fun `the end of the session forgets the card's message and a request nobody took`() = runTest {
        gate.block(PunchBlocker.PROFILE_IMAGE_MISSING)
        gate.requestCheckIn()

        gate.onSessionEnded()

        assertNull(gate.blocker.value)
        val request = launch { gate.checkInRequests.first() }
        runCurrent()
        assertFalse(request.isCompleted)
        request.cancel()
    }
}
