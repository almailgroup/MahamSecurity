package solutions.maham.core.location

import org.junit.Assert.assertEquals
import org.junit.Test

class PlaceAddressTest {

    @Test
    fun `the full address joins the known parts in the Flutter order`() {
        val address = PlaceAddress.of(
            name = "Tower 3",
            street = "Gulf Road",
            district = "Sharq",
            city = "Kuwait City",
            state = "Al Asimah",
            postalCode = "13001",
            country = "Kuwait",
        )

        assertEquals("Tower 3, Gulf Road, Sharq, Kuwait City, Al Asimah, 13001, Kuwait", address.fullAddress)
        assertEquals("Gulf Road", address.street)
        assertEquals("Kuwait City", address.city)
        assertEquals("Al Asimah", address.state)
        assertEquals("13001", address.postalCode)
        assertEquals("Kuwait", address.country)
    }

    @Test
    fun `unknown parts are left out of the line and are empty on their own`() {
        val address = PlaceAddress.of(
            name = null,
            street = "",
            district = null,
            city = "Hawalli",
            state = null,
            postalCode = null,
            country = "Kuwait",
        )

        assertEquals("Hawalli, Kuwait", address.fullAddress)
        assertEquals("", address.street)
        assertEquals("", address.state)
        assertEquals("", address.postalCode)
    }
}
