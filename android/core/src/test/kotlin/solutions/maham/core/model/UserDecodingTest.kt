package solutions.maham.core.model

import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.network.ApiJson

class UserDecodingTest {

    private fun user(text: String): User = ApiJson.decodeFromString(User.serializer(), text)

    @Test
    fun anEmptyObject_givesTheDefaults() {
        val user = user("{}")

        assertEquals(User(), user)
        assertNull(user.id)
        assertEquals("", user.name)
        assertEquals("", user.email)
        assertEquals(AccountType.UNKNOWN, user.accountType)
        assertFalse(user.isActive)
        assertFalse(user.isTwoFactorEnabled)
        assertFalse(user.canReturnAssignedAssets)
    }

    @Test
    fun nulls_areReadAsAbsent() {
        val user = user(
            """
            {"_id":null,"name":null,"email":null,"mobile":null,"profileImage":null,"userType":null,
             "roleId":null,"companyId":null,"packageId":null,"isActive":null,"google2faStatus":null,
             "has2faSecret":null,"is2faInconsistent":null,"language":null,"lastLogin":null,"createdAt":null,
             "walletBalance":null,"address":null,"location":null,"countryId":null,"stateId":null,"cityId":null,
             "attendanceTimezone":null,"notificationCount":null,"guardLeavePolicyVisible":null,
             "companyDetails":null,"guardDetails":null,"lastSalary":null,"startDate":null}
            """,
        )

        assertEquals(User(), user)
    }

    @Test
    fun unknownMembers_areIgnored() {
        val user = user("""{"_id":"u1","name":"Huda","futureMember":{"a":[1,2]},"guardLimit":25}""")

        assertEquals("u1", user.id)
        assertEquals("Huda", user.name)
    }

    @Test
    fun numbersSentAsText_andTextSentAsNumbers() {
        val user = user(
            """
            {"_id":12345,"name":77,"mobile":96555512345,"userType":"4","isActive":"1","google2faStatus":1.0,
             "notificationCount":"7","walletBalance":"12.5","has2faSecret":"true","is2faInconsistent":0,
             "guardLeavePolicyVisible":"1","lastSalary":{"month":"10","year":2026.0}}
            """,
        )

        assertEquals("12345", user.id)
        assertEquals("77", user.name)
        assertEquals("96555512345", user.mobile)
        assertEquals(AccountType.COMPANY_ROLE, user.accountType)
        assertTrue(user.isActive)
        assertTrue(user.isTwoFactorEnabled)
        assertEquals(7, user.notificationCount)
        assertEquals(12.5, user.walletBalance)
        assertEquals(true, user.hasTwoFactorSecret)
        assertEquals(false, user.isTwoFactorInconsistent)
        assertEquals(true, user.guardLeavePolicyVisible)
        assertEquals(SalaryPeriod(month = 10, year = 2026), user.lastSalary)
    }

    @Test
    fun flags_followTheFlutterReadings() {
        fun flag(json: String): Boolean? = user("""{"guardLeavePolicyVisible":$json}""").guardLeavePolicyVisible

        assertEquals(true, flag("true"))
        assertEquals(false, flag("false"))
        assertEquals(true, flag("1"))
        assertEquals(true, flag("2"))
        assertEquals(false, flag("0"))
        assertEquals(true, flag("\" TRUE \""))
        assertEquals(false, flag("\"False\""))
        assertEquals(true, flag("\"1\""))
        assertEquals(false, flag("\"0\""))
        assertNull(flag("\"yes\""))
        assertNull(flag("\"2\""))
        assertNull(flag("{}"))
        assertNull(flag("[]"))
    }

    @Test
    fun unreadableScalars_becomeNull_withoutLosingTheRecord() {
        val user = user(
            """
            {"_id":"u1","isActive":"active","google2faStatus":{"on":true},"notificationCount":[3],
             "walletBalance":"a lot","lastLogin":"yesterday","createdAt":1736930000000,"language":["en"]}
            """,
        )

        assertEquals("u1", user.id)
        assertNull(user.activeStatus)
        assertNull(user.twoFactorStatus)
        assertNull(user.notificationCount)
        assertNull(user.walletBalance)
        assertNull(user.lastLogin)
        assertNull(user.createdAt)
        assertNull(user.language)
    }

    @Test
    fun accountType_unknownValuesMapToUnknown() {
        fun type(json: String): AccountType = user("""{"userType":$json}""").accountType

        assertEquals(AccountType.ADMIN, type("1"))
        assertEquals(AccountType.SUB_ADMIN, type("2"))
        assertEquals(AccountType.COMPANY, type("3"))
        assertEquals(AccountType.COMPANY_ROLE, type("4"))
        assertEquals(AccountType.GUARD, type("5"))
        assertEquals(AccountType.SITE_MANAGEMENT, type("6"))
        assertEquals(AccountType.SITE_SUPERVISOR, type("8"))
        assertEquals(AccountType.SITE_SUPERVISOR, type("\"8\""))
        assertEquals(AccountType.GUARD, type("5.0"))
        for (unknown in listOf("7", "0", "9", "-1", "99", "\"guard\"", "\"\"", "true", "{}", "[5]")) {
            assertEquals(unknown, AccountType.UNKNOWN, type(unknown))
        }
    }

    @Test
    fun nestedRecordsOfTheWrongShape_becomeNull() {
        val user = user(
            """
            {"_id":"u1","address":"Block 4, Salmiya","location":[47.9,29.3],
             "companyDetails":"665f1c2ab7e4a91d3c0a6666","guardDetails":[],"lastSalary":5}
            """,
        )

        assertEquals("u1", user.id)
        assertNull(user.address)
        assertNull(user.location)
        assertNull(user.companyDetails)
        assertNull(user.guardDetails)
        assertNull(user.lastSalary)
    }

    @Test
    fun aPopulatedReference_isReducedToItsId() {
        val user = user(
            """
            {"roleId":{"_id":"r1","roleName":"HR"},"companyId":{"_id":"c1","name":"Al Noor"},
             "packageId":{"name":"no id here"},
             "guardDetails":{"guardType":{"_id":"gt1","name":"Armed"},"nationality":{"_id":"n1"}}}
            """,
        )

        assertEquals("r1", user.roleId)
        assertEquals("c1", user.companyId)
        assertNull(user.packageId)
        assertEquals("gt1", user.guardDetails?.guardType)
        assertEquals("n1", user.guardDetails?.nationality)
    }

    @Test
    fun lists_skipWhatTheyCannotRead() {
        val user = user(
            """
            {"location":{"type":"Point","coordinates":["47.9774",29.3759,"east",null]},
             "guardDetails":{"weekOffDays":["5",6,6.0,"friday",null,{}],"experience":"6",
               "assetReturnEnabled":1,"isPresentSameAsPermanent":"false"}}
            """,
        )

        assertEquals(listOf(47.9774, 29.3759), user.location?.coordinates)
        assertEquals(47.9774, user.location?.longitude)
        assertEquals(29.3759, user.location?.latitude)
        assertEquals(listOf(5, 6, 6), user.guardDetails?.weekOffDays)
        assertEquals(6, user.guardDetails?.experience)
        assertEquals(true, user.guardDetails?.assetReturnEnabled)
        assertEquals(false, user.guardDetails?.isPresentSameAsPermanent)
        assertTrue(user.canReturnAssignedAssets)

        val noList = user("""{"location":{"coordinates":"47.9,29.3"},"guardDetails":{"weekOffDays":null}}""")
        assertEquals(emptyList<Double>(), noList.location?.coordinates)
        assertNull(noList.location?.latitude)
        assertEquals(emptyList<Int>(), noList.guardDetails?.weekOffDays)
    }

    @Test
    fun timestamps_areReadFromIsoText() {
        val user = user(
            """{"lastLogin":"2026-11-29T05:58:12.345Z","createdAt":"2025-03-02T13:00:00+03:00","startDate":""}""",
        )

        assertEquals(Instant.parse("2026-11-29T05:58:12.345Z"), user.lastLogin)
        assertEquals(Instant.parse("2025-03-02T10:00:00Z"), user.createdAt)
        assertNull(user.startDate)
    }

    @Test
    fun aUser_survivesBeingWrittenAndReadBack() {
        val original = user(
            """
            {"_id":"u1","name":"Ramesh Kumar","email":"ramesh@alnoor.com","mobile":"+965 60012345","userType":5,
             "isActive":1,"google2faStatus":2,"has2faSecret":false,"walletBalance":3.5,
             "createdAt":"2025-03-02T10:00:00.000Z",
             "address":{"fullAddress":"Block 4","city":"Salmiya"},
             "location":{"type":"Point","coordinates":[47.9774,29.3759]},
             "companyDetails":{"_id":"cd1","company":"c1","companyName":"Al Noor Security"},
             "guardDetails":{"_id":"g1","guardNumber":"G-0042","weekOffDays":[5,6],"assetReturnEnabled":true,
               "dateOfBirth":"1990-04-12T00:00:00.000Z","presentAddress":{"city":"Farwaniya"}},
             "lastSalary":{"month":10,"year":2026},"guardLeavePolicyVisible":true,"notificationCount":12}
            """,
        )

        val text = ApiJson.encodeToString(User.serializer(), original)

        assertEquals(original, user(text))
        assertTrue("\"userType\":5" in text)
        assertTrue("\"_id\":\"u1\"" in text)
    }

    @Test
    fun anUnknownAccountType_isWrittenAsZero_andReadBackAsUnknown() {
        val text = ApiJson.encodeToString(User.serializer(), User(id = "u1"))

        assertTrue("\"userType\":0" in text)
        assertEquals(AccountType.UNKNOWN, user(text).accountType)
    }

    @Test
    fun passwordResetChallenge_decodesLeniently() {
        fun challenge(text: String) = ApiJson.decodeFromString(PasswordResetChallenge.serializer(), text)

        assertEquals(PasswordResetChallenge("t1", 1, 2), challenge("""{"token":"t1","verifyType":1,"type":2}"""))
        assertEquals(PasswordResetChallenge("t1", 1, 2), challenge("""{"token":"t1","verifyType":"1","type":"2","x":1}"""))
        assertEquals(PasswordResetChallenge(), challenge("""{"token":null,"verifyType":null}"""))
        assertEquals(PasswordResetChallenge(), challenge("{}"))
    }

    @Test
    fun twoFactorSetup_decodesLeniently_andHidesTheSecret() {
        fun setup(text: String) = ApiJson.decodeFromString(TwoFactorSetup.serializer(), text)

        val full = setup("""{"data_url":"data:image/png;base64,AAAA","secret":"DUMMYSECRETBASE32"}""")
        assertEquals("data:image/png;base64,AAAA", full.qrCodeDataUrl)
        assertEquals("DUMMYSECRETBASE32", full.secret)
        assertEquals("TwoFactorSetup(redacted)", full.toString())
        assertEquals(TwoFactorSetup(), setup("{}"))
        assertEquals(TwoFactorSetup(), setup("""{"data_url":null,"secret":null}"""))
    }
}
