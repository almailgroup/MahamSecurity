package solutions.maham.designsystem

import android.content.Intent
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import solutions.maham.R
import solutions.maham.core.model.GeoPoint
import solutions.maham.designsystem.component.ContactLink
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.platform.dialableNumber
import solutions.maham.testing.ScreenTest

/** "Call" under a phone number and "View on map" under a placed address, one tap each. */
class ContactLinksTest : ScreenTest() {

    @Test
    fun `a number is dialled as written, without its spaces and signs, keeping a leading plus`() {
        assertEquals("+96555512345", dialableNumber("+965 5551-2345"))
        assertEquals("96522233344", dialableNumber(" (965) 2223.3344 "))
        // Arabic-Indic digits, as an Arabic keyboard types them.
        assertEquals("99887766", dialableNumber("٩٩٨٨٧٧٦٦"))
        // A plus inside the number is not a country prefix.
        assertEquals("112", dialableNumber("112+"))
    }

    @Test
    fun `nothing to dial offers no Call`() {
        listOf(null, "", "-", "+12").forEach { number -> assertNull("$number", ContactLink.call(number)) }
        assertEquals(ContactLink.Call("+96555512345"), ContactLink.call("+965 5551 2345"))
    }

    @Test
    fun `only a known position offers View on map`() {
        assertEquals(ContactLink.Map(latitude = 29.3763, longitude = 47.9776), ContactLink.map(GeoPoint(coordinates = listOf(47.9776, 29.3763))))
        assertNull(ContactLink.map(null))
        assertNull(ContactLink.map(GeoPoint()))
        assertNull("what a record without a position sends", ContactLink.map(GeoPoint(coordinates = listOf(0.0, 0.0))))
    }

    @Test
    fun `Call opens the phone app with the number typed in`() {
        compose.setContent {
            MahamTheme { DetailRow("Mobile", "+965 5551 2345", link = ContactLink.call("+965 5551 2345")) }
        }

        compose.onNode(hasText(string(R.string.contact_call)) and hasClickAction()).performClick()

        val intent = shadowOf(compose.activity).nextStartedActivity
        assertEquals(Intent.ACTION_DIAL, intent.action)
        assertEquals("tel:+96555512345", intent.dataString)
    }

    @Test
    fun `View on map opens the maps app at the place`() {
        compose.setContent {
            MahamTheme { DetailRow("Address", "Tower A, Gulf Road", link = ContactLink.map(GeoPoint(coordinates = listOf(47.9776, 29.3763)))) }
        }

        compose.onNode(hasText(string(R.string.site_location_view_on_map)) and hasClickAction()).performClick()

        val intent = shadowOf(compose.activity).nextStartedActivity
        assertEquals(Intent.ACTION_VIEW, intent.action)
        assertEquals("geo:29.376300,47.977600?q=29.376300,47.977600", intent.dataString)
    }

    @Test
    fun `a row without a link has no button`() {
        compose.setContent { MahamTheme { DetailRow("Email", "gate@example.com") } }

        compose.onNodeWithText("gate@example.com").assertExists()
        compose.onNodeWithText(string(R.string.contact_call)).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.site_location_view_on_map)).assertDoesNotExist()
    }
}
