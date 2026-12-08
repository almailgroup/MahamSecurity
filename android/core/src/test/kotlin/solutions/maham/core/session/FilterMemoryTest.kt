package solutions.maham.core.session

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FilterMemoryTest {

    private class ListA
    private class ListB

    private data class Filter(val status: String? = null, val siteId: String? = null)

    private val memory = FilterMemory()

    @Test
    fun `filters are kept per list and per context`() {
        assertNull(memory.recall(ListA::class, Filter::class))

        memory.remember(ListA::class, Filter::class, Filter(status = "pending"), unfiltered = Filter())

        assertEquals(Filter(status = "pending"), memory.recall(ListA::class, Filter::class))
        assertNull(memory.recall(ListB::class, Filter::class))
        assertNull(memory.recall(ListA::class, Filter::class, context = "news"))

        memory.remember(ListA::class, String::class, "site-1", unfiltered = "", context = "news")
        assertEquals("site-1", memory.recall(ListA::class, String::class, context = "news"))
        assertEquals(Filter(status = "pending"), memory.recall(ListA::class, Filter::class))
    }

    @Test
    fun `a filter that hides nothing is forgotten`() {
        memory.remember(ListA::class, Filter::class, Filter(status = "pending"), unfiltered = Filter())
        memory.remember(ListA::class, Filter::class, Filter(), unfiltered = Filter())
        assertNull(memory.recall(ListA::class, Filter::class))

        memory.remember(ListA::class, String::class, "year", unfiltered = null)
        memory.remember(ListA::class, String::class, null, unfiltered = null)
        assertNull(memory.recall(ListA::class, String::class))
    }

    @Test
    fun `clear forgets every list`() {
        memory.remember(ListA::class, Filter::class, Filter(status = "pending"), unfiltered = Filter())
        memory.remember(ListB::class, String::class, "site-1", unfiltered = "")

        memory.clear()

        assertNull(memory.recall(ListA::class, Filter::class))
        assertNull(memory.recall(ListB::class, String::class))
    }

    @Test
    fun `a list starts on what it kept, or unfiltered`() {
        val list = memory.forList(ListA::class, Filter())
        assertTrue(list.isUsed)
        assertEquals(Filter(), list.initial)

        list.keep(Filter(status = "approved"))

        assertEquals(Filter(status = "approved"), memory.forList(ListA::class, Filter()).initial)
    }

    @Test
    fun `a list opened for a fixed argument neither reads nor changes the memory`() {
        memory.forList(ListA::class, Filter()).keep(Filter(status = "approved"))

        val forSite = memory.forList(ListA::class, Filter(), isUsed = false)
        assertFalse(forSite.isUsed)
        assertEquals(Filter(), forSite.initial)
        forSite.keep(Filter(status = "rejected", siteId = "site-1"))

        assertEquals(Filter(status = "approved"), memory.forList(ListA::class, Filter()).initial)
    }
}
