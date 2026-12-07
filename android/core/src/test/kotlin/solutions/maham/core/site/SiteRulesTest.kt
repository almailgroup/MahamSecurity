package solutions.maham.core.site

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.country.Countries
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.Permission
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.session.Access

class SiteRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    // Who may do what

    @Test
    fun theCompanyDoesEverything_aSupervisorAndAGuardNothing() {
        val rules = listOf(
            SiteRules.LIST, SiteRules.VIEW, SiteRules.ADD, SiteRules.ADD_FORM, SiteRules.UPDATE,
            SiteRules.DELETE, SiteRules.CHANGE_PASSWORD, SiteRules.QR_CODE,
        )
        assertTrue(rules.all(access(AccountType.COMPANY)::allows))
        assertTrue(rules.none(access(AccountType.SITE_SUPERVISOR)::allows))
        assertTrue(rules.none(access(AccountType.GUARD)::allows))
        assertTrue(rules.none(Access.NONE::allows))
        assertEquals(
            listOf(SiteAction.TOGGLE_STATUS, SiteAction.EDIT, SiteAction.CHANGE_PASSWORD, SiteAction.DELETE),
            SiteRules.actions(access(AccountType.COMPANY)),
        )
    }

    @Test
    fun aCompanyRole_needsTheKeyOfEachStep() {
        val lister = access(AccountType.COMPANY_ROLE, Permission.SITE_LIST)
        assertTrue(lister.allows(SiteRules.LIST))
        assertFalse(lister.allows(SiteRules.VIEW))
        assertFalse("the add button needs the list and the add", lister.allows(SiteRules.ADD))
        assertTrue(SiteRules.actions(lister).isEmpty())

        val adder = access(AccountType.COMPANY_ROLE, Permission.SITE_ADD)
        assertTrue("a shortcut opens the form without the list", adder.allows(SiteRules.ADD_FORM))
        assertFalse(adder.allows(SiteRules.ADD))

        assertEquals(
            "the status switch goes with the update key, as the server checks",
            listOf(SiteAction.TOGGLE_STATUS, SiteAction.EDIT),
            SiteRules.actions(access(AccountType.COMPANY_ROLE, Permission.SITE_LIST, Permission.SITE_UPDATE)),
        )
        assertEquals(
            listOf(SiteAction.CHANGE_PASSWORD, SiteAction.DELETE),
            SiteRules.actions(access(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_SITE_CHANGES_PASSWORD, Permission.SITE_DELETE)),
        )
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SITE_QR).allows(SiteRules.QR_CODE))
        assertFalse(access(AccountType.COMPANY_ROLE, Permission.SITE_VIEW).allows(SiteRules.QR_CODE))
    }

    // Field rules

    @Test
    fun theName_isTwoToFiftyLettersDigitsSpacesUnderscoresOrHyphens_inAnyScript() {
        assertEquals(EmployeeFieldError.Required, SiteRules.nameError("   "))
        assertEquals(EmployeeFieldError.MinLength(2), SiteRules.nameError(" A "))
        assertEquals(EmployeeFieldError.MaxLength(50), SiteRules.nameError("a".repeat(51)))
        assertNull(SiteRules.nameError("a".repeat(50)))
        assertNull(SiteRules.nameError("North Gate_2-B"))
        assertNull(SiteRules.nameError("بوابة الشمال"))
        assertNull("a combining mark is part of a letter", SiteRules.nameError("Cafe\u0301"))
        assertEquals(EmployeeFieldError.InvalidInput, SiteRules.nameError("Gate #1"))
        assertEquals(EmployeeFieldError.InvalidInput, SiteRules.nameError("Gate.A"))
        assertEquals("the server's digits are ASCII", EmployeeFieldError.InvalidInput, SiteRules.nameError("بوابة ٣"))
    }

    @Test
    fun theEmailAndMobile_areRequired_andFollowTheProfileRules() {
        assertEquals(EmployeeFieldError.Required, SiteRules.emailError(" "))
        assertTrue(SiteRules.emailError("gate@") is EmployeeFieldError.Profile)
        assertNull(SiteRules.emailError("gate@example.com"))

        assertEquals(EmployeeFieldError.Required, SiteRules.mobileError(ProfilePhone(Countries.default, "")))
        assertTrue(SiteRules.mobileError(ProfilePhone(Countries.default, "123")) is EmployeeFieldError.Profile)
        assertNull(SiteRules.mobileError(ProfilePhone(Countries.default, "55512345")))
    }

    @Test
    fun theRadius_isFromOneMetreToAHundredKilometres() {
        assertEquals(EmployeeFieldError.Required, SiteRules.radiusError(""))
        assertEquals(EmployeeFieldError.InvalidInput, SiteRules.radiusError("."))
        assertEquals(EmployeeFieldError.InvalidInput, SiteRules.radiusError("0"))
        assertEquals(EmployeeFieldError.InvalidInput, SiteRules.radiusError("0.0009"))
        assertNull(SiteRules.radiusError("0.001"))
        assertNull(SiteRules.radiusError(" 2.5 "))
        assertNull(SiteRules.radiusError("100"))
        assertEquals(EmployeeFieldError.InvalidInput, SiteRules.radiusError("100.01"))
    }

    @Test
    fun theRadiusField_keepsDigitsAndOnePoint_atMostTenCharacters() {
        assertEquals("12.34", SiteRules.radiusInput("1a2.3.4-"))
        assertEquals("1234567890", SiteRules.radiusInput("123456789012"))
        assertEquals("", SiteRules.radiusInput("km"))
    }

    @Test
    fun aRadius_showsWithoutAFractionWhenWhole() {
        assertEquals("5", SiteRules.radiusText(5.0))
        assertEquals("0.5", SiteRules.radiusText(0.5))
        assertEquals("100", SiteRules.radiusText(100.0))
    }

    @Test
    fun theDayASiteWasAdded_isOnTheCompanysCalendar() {
        val site = Site(createdAt = Instant.parse("2026-03-01T22:30:00Z"))
        assertEquals(LocalDate.of(2026, 3, 2), SiteRules.addedOn(site, ZoneId.of("Asia/Kuwait")))
        assertEquals(LocalDate.of(2026, 3, 1), SiteRules.addedOn(site, ZoneId.of("UTC")))
        assertNull(SiteRules.addedOn(Site(), ZoneId.of("UTC")))
    }

    // The site

    @Test
    fun theServersZeroPoint_isNoPoint() {
        assertNull(Site(location = GeoPoint(coordinates = listOf(0.0, 0.0))).position)
        assertNull(Site(location = GeoPoint(coordinates = listOf(47.9))).position)
        assertEquals(DevicePosition(29.37, 47.98), Site(location = GeoPoint("Point", listOf(47.98, 29.37))).position)
    }

    @Test
    fun theAddressShown_isTheLine_elseTheMapAddress_elseThePlaceNames() {
        assertEquals("Block 1", Site(address = Address(fullAddress = " Block 1 ", displayAddress = "Map")).addressText)
        assertEquals("Map", Site(address = Address(fullAddress = " ", displayAddress = "Map")).addressText)
        assertEquals("Salmiya, Hawalli, Kuwait", Site(address = Address(country = "Kuwait", state = "Hawalli", city = "Salmiya")).addressText)
        assertNull(Site(address = Address()).addressText)
    }

    // The QR code

    @Test
    fun aCode_isScannable_asTheSiteIdAndASecretJoinedByADot() {
        assertTrue(SiteQrCode("s-1.abc", null).isScannable)
        assertFalse(SiteQrCode("s-1", null).isScannable)
        assertFalse(SiteQrCode("s-1.", null).isScannable)
        assertFalse(SiteQrCode("s-1.a.b", null).isScannable)
        assertFalse(SiteQrCode("", null).isScannable)
    }

    @Test
    fun whenTheCodeWasMade_fallsBackAsTheFlutterCardDoes() {
        val now = Instant.parse("2026-12-07T10:00:00Z")
        val made = Instant.parse("2026-12-01T08:00:00Z")
        val qr = Instant.parse("2026-11-01T08:00:00Z")
        val updated = Instant.parse("2026-10-01T08:00:00Z")
        val created = Instant.parse("2026-09-01T08:00:00Z")
        val site = Site(qrGeneratedAt = qr, updatedAt = updated, createdAt = created)
        assertEquals(made, SiteQrRules.generatedAt(SiteQrCode("s-1.a", made), site, now))
        assertEquals(qr, SiteQrRules.generatedAt(SiteQrCode("s-1.a", null), site, now))
        assertEquals(updated, SiteQrRules.generatedAt(null, site.copy(qrGeneratedAt = null), now))
        assertEquals(created, SiteQrRules.generatedAt(null, Site(createdAt = created), now))
        assertEquals(now, SiteQrRules.generatedAt(null, null, now))
    }

    @Test
    fun theTimeTheCodeWasMade_isWrittenInTheCompanysZone_withLatinDigits() {
        val at = Instant.parse("2026-12-07T13:05:00Z")
        assertEquals("07 Dec 2026, 04:05 PM", SiteQrRules.generatedAtText(at, ZoneId.of("Asia/Kuwait")))
        assertEquals("07 Dec 2026, 01:05 PM", SiteQrRules.generatedAtText(at, ZoneId.of("UTC")))
    }

    @Test
    fun theSavedFile_isNamedWithAsciiOnly() {
        val at = Instant.fromEpochMilliseconds(1_765_000_000_000)
        assertEquals("QR_North_Gate-2_1765000000000.png", SiteQrRules.fileName(" North Gate-2 ", at))
        assertEquals("QR_____A_1765000000000.png", SiteQrRules.fileName("بوا A", at))
        assertEquals("QR_site_1765000000000.png", SiteQrRules.fileName("  ", at))
        assertEquals("QR_site_1765000000000.png", SiteQrRules.fileName(null, at))
    }
}
