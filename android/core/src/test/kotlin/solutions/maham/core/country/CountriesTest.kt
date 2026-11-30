package solutions.maham.core.country

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.validation.PhoneRule

class CountriesTest {

    @Test
    fun theListIsTheOneOfTheFlutterPicker() {
        assertEquals(245, Countries.all.size)
        assertEquals("Afghanistan", Countries.all.first().name)
        assertEquals(Countries.all.size, Countries.all.map { it.isoCode }.toSet().size)
        assertEquals(Countries.all.size, Countries.all.map { it.iso3Code }.toSet().size)
    }

    @Test
    fun everyCountryHasACallingCodeOfDigitsAndUsableLengths() {
        for (country in Countries.all) {
            assertTrue(country.name, country.dialCode.isNotEmpty() && country.dialCode.all { it in '0'..'9' })
            assertTrue(country.name, country.phoneRule.minLength in 1..country.phoneRule.maxLength)
            assertEquals(country.name, 2, country.isoCode.length)
        }
    }

    @Test
    fun aMobileNumberFieldStartsWithKuwait() {
        val kuwait = Countries.default

        assertEquals("KW", kuwait.isoCode)
        assertEquals("KWT", kuwait.iso3Code)
        assertEquals(PhoneRule(dialCode = "965", minLength = 8, maxLength = 8), kuwait.phoneRule)
        assertEquals("965", kuwait.dialCode)
    }

    @Test
    fun theNameIsArabicInArabicAndEnglishInEveryOtherLanguage() {
        val kuwait = Countries.default

        assertEquals("الكويت", kuwait.displayName("ar"))
        assertEquals("Kuwait", kuwait.displayName("en"))
        assertEquals("Kuwait", kuwait.displayName("hi"))
        assertEquals("Kuwait", kuwait.displayName("ur"))
        assertEquals("Nowhere", Country("XX", "XXX", "Nowhere", null, PhoneRule("0", 1, 1)).displayName("ar"))
    }

    @Test
    fun theFlagIsTheIsoCodeInRegionalIndicators() {
        assertEquals("🇰🇼", Countries.default.flagEmoji)
        assertEquals("🇮🇳", Countries.byIsoCode("in")?.flagEmoji)
    }

    @Test
    fun aCountryIsFoundByItsIsoCodeInAnyCase() {
        assertSame(Countries.default, Countries.byIsoCode("kw"))
        assertSame(Countries.default, Countries.byIsoCode("KW"))
        assertNull(Countries.byIsoCode("ZZ"))
        assertNull(Countries.byIsoCode(null))
    }

    @Test
    fun aBlankSearchListsEveryCountryInOrder() {
        assertSame(Countries.all, Countries.search(""))
        assertSame(Countries.all, Countries.search("   "))
    }

    @Test
    fun searchMatchesNameCodesCallingCodeAndArabicName() {
        assertEquals(listOf("Kuwait"), Countries.search("kuw").map { it.name })
        assertEquals(listOf("Kuwait"), Countries.search("  KUWAIT ").map { it.name })
        assertTrue(Countries.search("kwt").any { it.isoCode == "KW" })
        assertTrue(Countries.search("965").any { it.isoCode == "KW" })
        assertEquals(listOf("KW"), Countries.search("الكويت").map { it.isoCode })
        assertTrue(Countries.search("91").any { it.isoCode == "IN" })
        assertEquals(emptyList<Country>(), Countries.search("zzzz"))
    }
}
