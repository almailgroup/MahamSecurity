package solutions.maham.core

import org.junit.Assert.assertEquals
import org.junit.Test

class ProbeTest {
    @Test
    fun encodes() {
        assertEquals("""{"name":"maham"}""", probeJson())
    }
}
