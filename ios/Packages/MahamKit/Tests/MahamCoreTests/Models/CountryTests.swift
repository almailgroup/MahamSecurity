import Testing
@testable import MahamCore

@Suite("Countries")
struct CountryTests {
    @Test("the list is the Flutter picker's: 245 countries, each code once, in its order")
    func list() {
        #expect(Country.all.count == 245)
        #expect(Set(Country.all.map(\.isoCode)).count == 245)
        #expect(Set(Country.all.map(\.iso3Code)).count == 245)
        #expect(Country.all.first?.isoCode == "AF")
        #expect(Country.all.allSatisfy { !$0.dialCode.isEmpty && $0.dialCode.allSatisfy(\.isNumber) })
        #expect(Country.all.allSatisfy { $0.phoneRule.minLength >= 1 && $0.phoneRule.minLength <= $0.phoneRule.maxLength })
    }

    @Test("Kuwait is the starting country, with eight-digit numbers")
    func kuwait() {
        #expect(Country.kuwait.isoCode == "KW")
        #expect(Country.kuwait.iso3Code == "KWT")
        #expect(Country.kuwait.phoneRule == PhoneRule(dialCode: "965", minLength: 8, maxLength: 8))
        #expect(Country.kuwait.id == "KW")
    }

    @Test("countries are found by either ISO code, ignoring case")
    func lookup() {
        #expect(Country.country(iso3Code: "ind")?.dialCode == "91")
        #expect(Country.country(isoCode: "pk")?.phoneRule == PhoneRule(dialCode: "92", minLength: 10, maxLength: 10))
        #expect(Country.country(isoCode: "ZZ") == nil)
        #expect(Country.country(iso3Code: "") == nil)
    }

    @Test("the name follows the app's language where the list has one")
    func names() {
        let kuwait = Country.kuwait
        #expect(kuwait.displayName(languageCode: "en") == "Kuwait")
        #expect(kuwait.displayName(languageCode: "ar") == "الكويت")
        #expect(kuwait.displayName(languageCode: "hi") == "Kuwait")
        #expect(kuwait.displayName(languageCode: "ur") == "Kuwait")

        let bolivia = Country.country(isoCode: "BO")
        #expect(bolivia?.displayName(languageCode: "en") == "Bolivia")
        #expect(bolivia?.displayName(languageCode: "ur") == "Bolivia (Plurinational State of)")
    }

    @Test("the flag is the emoji of the two-letter code")
    func flag() {
        #expect(Country.kuwait.flag == "🇰🇼")
        #expect(Country.country(isoCode: "IN")?.flag == "🇮🇳")
        let odd = Country("K1", "KW1", "Nowhere", "0", 1, 1, en: "Nowhere", ar: "Nowhere")
        #expect(odd.flag.isEmpty)
    }

    @Test("search looks in the name, the codes, the dialling code and the translated names")
    func search() {
        #expect(Country.search("").count == 245)
        #expect(Country.search("   ").count == 245)
        #expect(Country.search("  KUWAIT ").map(\.isoCode) == ["KW"])
        #expect(Country.search("kwt").map(\.isoCode) == ["KW"])
        #expect(Country.search("965").map(\.isoCode) == ["KW"])
        #expect(Country.search("الكويت").map(\.isoCode) == ["KW"])
        #expect(Country.search("no such country").isEmpty)

        let byDialCode = Country.search("91").map(\.isoCode)
        #expect(byDialCode.contains("IN"))
        // The order of the list is kept.
        let united = Country.search("united").map(\.isoCode)
        #expect(united == Country.all.filter { united.contains($0.isoCode) }.map(\.isoCode))
        #expect(united.contains("AE") && united.contains("GB") && united.contains("US"))
    }
}
