package solutions.maham.core.site

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.country.Countries
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.Address
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.profile.ProfilePhone

class SiteFormTest {

    private val address = EmployeeAddress(
        line = "Block 1, Street 2",
        countryId = "c-1",
        countryName = "Kuwait",
        stateId = "st-1",
        stateName = "Hawalli",
        cityId = "ci-1",
        cityName = "Salmiya",
        states = listOf(PlaceOption("st-1", "Hawalli")),
        cities = listOf(PlaceOption("ci-1", "Salmiya")),
    )

    private val valid = SiteFormValues(
        name = " North Gate ",
        email = " gate@example.com ",
        mobile = ProfilePhone(Countries.default, "55512345"),
        password = "Secret#12",
        address = address,
        place = SitePlace(29.33, 48.08, " Gate 3, Salmiya "),
        radius = " 0.5 ",
    )

    // Rules

    @Test
    fun aValidForm_passes_andTheSavePasswordIsAskedOfANewSiteOnly() {
        assertTrue(valid.isValid(isEditing = false))
        val noPassword = valid.copy(password = "")
        assertTrue(noPassword.failure(SiteFormField.PASSWORD, isEditing = false) is EmployeeFieldError.Password)
        assertFalse(noPassword.isValid(isEditing = false))
        assertNull(noPassword.failure(SiteFormField.PASSWORD, isEditing = true))
        assertTrue(noPassword.isValid(isEditing = true))
    }

    @Test
    fun theForm_needsAPoint_aCountry_andItsStateAndCityWhereItHasAny() {
        assertFalse(valid.copy(place = null).isValid(isEditing = true))
        assertFalse(valid.copy(address = address.copy(countryId = null)).isValid(isEditing = true))
        assertFalse("the state's cities are not chosen", valid.copy(address = address.copy(cityId = null, cityName = "")).isValid(isEditing = true))
        val countryWithoutStates = EmployeeAddress(line = "Main road", countryId = "c-9", countryName = "Monaco", states = emptyList())
        assertTrue(valid.copy(address = countryWithoutStates).isValid(isEditing = true))
    }

    @Test
    fun eachTypedField_hasItsRule() {
        val bad = SiteFormValues(name = "A", email = "", mobile = ProfilePhone(Countries.default, ""), address = EmployeeAddress(), radius = "200")
        assertEquals(EmployeeFieldError.MinLength(2), bad.failure(SiteFormField.NAME, isEditing = true))
        assertEquals(EmployeeFieldError.Required, bad.failure(SiteFormField.EMAIL, isEditing = true))
        assertEquals(EmployeeFieldError.Required, bad.failure(SiteFormField.MOBILE, isEditing = true))
        assertEquals(EmployeeFieldError.Required, bad.failure(SiteFormField.ADDRESS, isEditing = true))
        assertEquals(EmployeeFieldError.InvalidInput, bad.failure(SiteFormField.RADIUS, isEditing = true))
    }

    // The request

    @Test
    fun aNewSite_sendsItsPassword_andAChangeItsId() {
        val created = valid.draft(isEditing = false).body(siteId = null)
        val expected = mapOf(
            "name" to "\"North Gate\"",
            "email" to "\"gate@example.com\"",
            "mobile" to "\"${valid.mobile.formatted}\"",
            "address" to "\"Block 1, Street 2\"",
            "country" to "\"Kuwait\"",
            "countryId" to "\"c-1\"",
            "state" to "\"Hawalli\"",
            "city" to "\"Salmiya\"",
            "stateId" to "\"st-1\"",
            "cityId" to "\"ci-1\"",
            "latitude" to "29.33",
            "longitude" to "48.08",
            "displayAddress" to "\"Gate 3, Salmiya\"",
            "allowedRadius" to "0.5",
            "password" to "\"Secret#12\"",
        )
        assertEquals(expected, created.mapValues { it.value.toString() })

        val changed = valid.draft(isEditing = true).body(siteId = "s-1")
        assertEquals(expected - "password" + ("siteId" to "\"s-1\""), changed.mapValues { it.value.toString() })
    }

    @Test
    fun aStateOrCityWithoutAnId_isLeftOut_neverSentEmpty() {
        val monaco = valid.copy(address = EmployeeAddress(line = "Main road", countryId = "c-9", countryName = "Monaco", stateName = "Old", cityName = "Old", states = emptyList()))
        val body = monaco.draft(isEditing = true).body(siteId = "s-1")
        assertFalse(body.containsKey("state"))
        assertFalse(body.containsKey("city"))
        assertFalse(body.containsKey("stateId"))
        assertFalse(body.containsKey("cityId"))
    }

    @Test
    fun aChange_opensWithTheSitesValues() {
        val site = Site(
            id = "s-1",
            name = "North Gate",
            email = "gate@example.com",
            mobile = "+965 55512345",
            address = Address(fullAddress = "Block 1", displayAddress = "Gate 3, Salmiya", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
            location = GeoPoint("Point", listOf(48.08, 29.33)),
            allowedRadius = 2.0,
            countryId = "c-1",
            stateId = "st-1",
            cityId = " ",
        )
        val values = SiteFormValues.of(site)
        assertEquals("North Gate", values.name)
        assertEquals("55512345", values.mobile.number)
        assertEquals("Block 1", values.address.line)
        assertEquals("c-1", values.address.countryId)
        assertEquals("st-1", values.address.stateId)
        assertNull("an empty id is no id", values.address.cityId)
        assertEquals("Salmiya", values.address.cityName)
        assertEquals(SitePlace(29.33, 48.08, "Gate 3, Salmiya"), values.place)
        assertEquals("2", values.radius)
        assertEquals("", values.password)

        val unnamed = SiteFormValues.of(site.copy(address = Address(fullAddress = "Block 1")))
        assertEquals("a point the server has no address for shows its coordinates", "29.33000, 48.08000", unnamed.place?.address)
        assertNull("the server's zero point is no point", SiteFormValues.of(site.copy(location = GeoPoint(coordinates = listOf(0.0, 0.0)))).place)
    }

    // The location picker

    @Test
    fun aPointThePhoneCannotName_showsItsCoordinates_withADecimalPoint() {
        assertEquals("29.37586, 47.97830", SiteLocationRules.coordinatesText(DevicePosition(29.375859, 47.9783)))
        assertEquals("-33.86880, 151.20930", SiteLocationRules.coordinatesText(DevicePosition(-33.8688, 151.2093)))
    }

    @Test
    fun theDetails_goBeforeTheAddress() {
        assertEquals("Gate 3, Salmiya, Kuwait", SiteLocationRules.displayAddress(" Gate 3 ", " Salmiya, Kuwait "))
        assertEquals("Salmiya, Kuwait", SiteLocationRules.displayAddress("  ", "Salmiya, Kuwait"))
        assertEquals("Gate 3", SiteLocationRules.displayAddress("Gate 3", " "))
    }

    @Test
    fun aPoint_canBeKeptOnceItsAddressIsKnown() {
        val point = DevicePosition(29.3, 47.9)
        assertTrue(SiteLocationRules.canSave(point, "Salmiya", isFinding = false))
        assertFalse(SiteLocationRules.canSave(point, "Salmiya", isFinding = true))
        assertFalse(SiteLocationRules.canSave(point, " ", isFinding = false))
        assertFalse(SiteLocationRules.canSave(null, "Salmiya", isFinding = false))
    }

    @Test
    fun `a map point gives its address to the line, cut to the line's limit, but not its coordinates`() {
        assertEquals("Gate 3, Salmiya", SitePlace(29.33, 48.08, " Gate 3, Salmiya ").addressLine)
        assertEquals(EmployeeRules.ADDRESS_LIMIT, SitePlace(29.33, 48.08, "a".repeat(300)).addressLine?.length)
        assertNull(SitePlace(29.33, 48.08, SiteLocationRules.coordinatesText(DevicePosition(29.33, 48.08))).addressLine)
        assertNull(SitePlace(29.33, 48.08, " ").addressLine)
    }
}
