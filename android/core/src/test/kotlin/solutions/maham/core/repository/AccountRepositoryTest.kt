package solutions.maham.core.repository

import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

class AccountRepositoryTest {

    private val server = MockWebServer()
    private val tokenStore = InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))
    private lateinit var repository: AccountRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultAccountRepository(testClient(server, tokenStore))
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun profile_ofAGuard_decodesWhatTheControllerAdds() = runBlocking {
        // profileController.getProfile, case UserType.GUARD: the user document, guardDetails,
        // lastSalary, attendanceTimezone, the short companyDetails, guardLeavePolicyVisible and
        // notificationCount.
        server.enqueue(
            encryptedResponse(
                """
                {"data":{"_id":"665f1c2ab7e4a91d3c0b1111","name":"Ramesh Kumar","email":"ramesh@alnoor.com",
                  "mobile":"+965 60012345","profileImage":"profile/ramesh.jpg","isActive":1,"deletedAt":null,
                  "google2faStatus":1,"companyId":"665f1c2ab7e4a91d3c0a1111","packageId":null,"roleId":null,
                  "userType":5,"lastLogin":"2026-11-29T05:58:12.000Z","walletBalance":0,
                  "location":{"type":"Point","coordinates":[0,0]},"language":"hi",
                  "createdAt":"2025-03-02T10:00:00.000Z","allowedRadius":null,
                  "has2faSecret":true,"is2faInconsistent":false,
                  "lastSalary":{"_id":"665f1c2ab7e4a91d3c0b9999","month":10,"year":2026},
                  "guardDetails":{"_id":"665f1c2ab7e4a91d3c0b2222","user":"665f1c2ab7e4a91d3c0b1111",
                    "addedBy":"665f1c2ab7e4a91d3c0a1111","gender":"male","dateOfBirth":"1990-04-12T00:00:00.000Z",
                    "height":"175","weight":"72","language":"Hindi","guardType":"665f1c2ab7e4a91d3c0b3333",
                    "joinDate":"2025-03-01T00:00:00.000Z","notes":"Night shift preferred","guardNumber":"G-0042",
                    "nationality":"665f1c2ab7e4a91d3c0b4444","civilId":"290041200123",
                    "civilIdExpiryDate":"2027-04-11T00:00:00.000Z","passportNumber":null,"passportExpiryDate":null,
                    "presentAddress":{"fullAddress":"Farwaniya Block 2","country":"Kuwait","state":"Farwaniya",
                      "city":"Farwaniya","street":"Street 12","zipCode":"81000"},
                    "presentAddressCountryId":"665f1c2ab7e4a91d3c0a3333","presentAddressStateId":null,
                    "presentAddressCityId":null,"isPresentSameAsPermanent":false,"qualification":"Diploma",
                    "experience":6,"siteManagementId":"665f1c2ab7e4a91d3c0b5555",
                    "companyId":"665f1c2ab7e4a91d3c0a1111","leavePolicyId":"665f1c2ab7e4a91d3c0b6666",
                    "activeLeaveAssignmentId":null,"weekOffDays":[5,6],"assetReturnEnabled":true,
                    "createdAt":"2025-03-02T10:00:00.000Z"},
                  "attendanceTimezone":"Asia/Kuwait",
                  "companyDetails":{"_id":"665f1c2ab7e4a91d3c0a6666","company":"665f1c2ab7e4a91d3c0a1111",
                    "companyName":"Al Noor Security"},
                  "guardLeavePolicyVisible":true,"notificationCount":12}}
                """,
            ),
        )

        val user = repository.profile()

        val request = server.takeRequest()
        request.assertCall("GET", "/api/user/get-profile?isPermission=true")
        assertEquals("Bearer access-1", request.headers["Authorization"])

        assertEquals("665f1c2ab7e4a91d3c0b1111", user.id)
        assertEquals("Ramesh Kumar", user.name)
        assertEquals("ramesh@alnoor.com", user.email)
        assertEquals("+965 60012345", user.mobile)
        assertEquals(AccountType.GUARD, user.accountType)
        assertTrue(user.isActive)
        assertTrue(user.isTwoFactorEnabled)
        assertEquals(true, user.hasTwoFactorSecret)
        assertEquals(false, user.isTwoFactorInconsistent)
        assertEquals("665f1c2ab7e4a91d3c0a1111", user.companyId)
        assertNull(user.roleId)
        assertEquals("hi", user.language)
        assertEquals(Instant.parse("2026-11-29T05:58:12Z"), user.lastLogin)
        assertEquals(Instant.parse("2025-03-02T10:00:00Z"), user.createdAt)
        assertEquals(0.0, user.walletBalance)
        assertEquals(0.0, user.location?.longitude)
        assertNull(user.address)
        assertEquals("Asia/Kuwait", user.attendanceTimezone)
        assertEquals(true, user.guardLeavePolicyVisible)
        assertEquals(12, user.notificationCount)
        assertEquals(10, user.lastSalary?.month)
        assertEquals(2026, user.lastSalary?.year)
        assertEquals("Al Noor Security", user.companyDetails?.companyName)
        assertEquals("665f1c2ab7e4a91d3c0a1111", user.companyDetails?.company)
        assertTrue(user.canReturnAssignedAssets)

        val guard = requireNotNull(user.guardDetails)
        assertEquals("G-0042", guard.guardNumber)
        assertEquals("male", guard.gender)
        assertEquals(Instant.parse("1990-04-12T00:00:00Z"), guard.dateOfBirth)
        assertEquals(Instant.parse("2025-03-01T00:00:00Z"), guard.joinDate)
        assertEquals("175", guard.height)
        assertEquals("665f1c2ab7e4a91d3c0b3333", guard.guardType)
        assertEquals("665f1c2ab7e4a91d3c0b4444", guard.nationality)
        assertEquals(Instant.parse("2027-04-11T00:00:00Z"), guard.civilIdExpiryDate)
        assertNull(guard.passportNumber)
        assertNull(guard.passportExpiryDate)
        assertEquals("Farwaniya", guard.presentAddress?.city)
        assertEquals(false, guard.isPresentSameAsPermanent)
        assertEquals(6, guard.experience)
        assertEquals("665f1c2ab7e4a91d3c0b5555", guard.siteManagementId)
        assertEquals("665f1c2ab7e4a91d3c0b6666", guard.leavePolicyId)
        assertEquals(listOf(5, 6), guard.weekOffDays)
    }

    @Test
    fun profile_ofACompanyRole_decodesTheRoleAndTheStartDate() = runBlocking {
        // case UserType.COMPANY_ROLE adds startDate, the creation date of the company.
        server.enqueue(
            encryptedResponse(
                """
                {"data":{"_id":"665f1c2ab7e4a91d3c0c1111","name":"Huda Salem","email":"huda@alnoor.com",
                  "mobile":"+965 50012345","profileImage":null,"isActive":1,"google2faStatus":2,
                  "companyId":"665f1c2ab7e4a91d3c0a1111","roleId":"665f1c2ab7e4a91d3c0c2222","userType":4,
                  "language":"ar","createdAt":"2025-05-20T07:00:00.000Z","has2faSecret":false,
                  "is2faInconsistent":false,"startDate":"2025-01-15T08:30:00.000Z","notificationCount":0}}
                """,
            ),
        )

        val user = repository.profile()

        assertEquals(AccountType.COMPANY_ROLE, user.accountType)
        assertEquals("665f1c2ab7e4a91d3c0c2222", user.roleId)
        assertEquals(Instant.parse("2025-01-15T08:30:00Z"), user.startDate)
        assertFalse(user.isTwoFactorEnabled)
        assertEquals(0, user.notificationCount)
        assertNull(user.guardDetails)
        assertNull(user.companyDetails)
    }

    @Test
    fun profile_failure() {
        server.enqueue(jsonResponse(404, """{"error":"User not found."}"""))

        val failure = failureOf<ApiException.Http> { repository.profile() }

        assertEquals(404, failure.status)
        assertEquals("User not found.", failure.serverMessage)
    }

    @Test
    fun rolePermissions_trimsTheKeys_andDropsEmptyOnes() = runBlocking {
        // roleController.getPermission: the permissionName of every permission of the role.
        server.enqueue(
            encryptedResponse(
                """{"message":"Role details.","data":["employee_list"," site_list ","","guard_list","policy_List"]}""",
            ),
        )

        val keys = repository.rolePermissions()

        val request = server.takeRequest()
        request.assertCall("GET", "/api/role/permission-list")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals(listOf("employee_list", "site_list", "guard_list", "policy_List"), keys)
    }

    @Test
    fun rolePermissions_ofARoleWithoutPermissions_isEmpty() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Role details.","data":[]}"""))
        assertEquals(emptyList<String>(), repository.rolePermissions())

        server.enqueue(encryptedResponse("""{"message":"Role details."}"""))
        assertEquals(emptyList<String>(), repository.rolePermissions())
    }

    @Test
    fun rolePermissions_isRefusedForOtherAccountTypes() {
        server.enqueue(
            jsonResponse(406, """{"error":"Access denied. Required roles: [SUB_ADMIN, COMPANY_ROLE], but your role is: COMPANY"}"""),
        )

        assertEquals(406, failureOf<ApiException.Http> { repository.rolePermissions() }.status)
    }

    @Test
    fun changePassword_sendsAllThreePasswords() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Password updated successfully."}"""))

        repository.changePassword("Old!Passw0rd", "N3w!Passw0rd", "N3w!Passw0rd")

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/auth/change-password")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        request.assertBody(
            """{"currentPassword":"Old!Passw0rd","newPassword":"N3w!Passw0rd","confirmPassword":"N3w!Passw0rd"}""",
        )
    }

    @Test
    fun changePassword_failures() {
        server.enqueue(jsonResponse(400, """{"error":"Current password is incorrect."}"""))
        val wrong = failureOf<ApiException.Http> { repository.changePassword("x", "N3w!Passw0rd", "N3w!Passw0rd") }
        assertEquals(400, wrong.status)
        assertEquals("Current password is incorrect.", wrong.serverMessage)

        server.enqueue(jsonResponse(409, """{"error":"New password cannot be the same as the old password."}"""))
        assertEquals(
            409,
            failureOf<ApiException.Http> { repository.changePassword("N3w!Passw0rd", "N3w!Passw0rd", "N3w!Passw0rd") }.status,
        )

        server.enqueue(jsonResponse(422, """{"error":{"newPassword":"Password must be at least 8 characters."}}"""))
        val invalid = failureOf<ApiException.Http> { repository.changePassword("x", "short", "short") }
        assertEquals("Password must be at least 8 characters.", invalid.fieldErrors["newPassword"])
    }

    @Test
    fun beginTwoFactorSetup_returnsTheQrCodeAndTheSecret() = runBlocking {
        // authController.generateGoogle2fa: { data_url, secret }.
        server.enqueue(
            encryptedResponse(
                """{"message":"Google 2FA generated.","data":{"data_url":"data:image/png;base64,iVBORw0KGgo=","secret":"DUMMYSECRETBASE32"}}""",
            ),
        )

        val setup = repository.beginTwoFactorSetup()

        val request = server.takeRequest()
        request.assertCall("PUT", "/api/user/auth/generate-google-2fa")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals("", request.body?.utf8().orEmpty())
        assertEquals("data:image/png;base64,iVBORw0KGgo=", setup.qrCodeDataUrl)
        assertEquals("DUMMYSECRETBASE32", setup.secret)
        assertFalse("the secret stays out of logs", "DUMMYSECRETBASE32" in setup.toString())
    }

    @Test
    fun enableAndDisableTwoFactor_sendTheCodeToTheTogglingRoute() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Google 2FA enabled."}"""))
        server.enqueue(encryptedResponse("""{"message":"Google 2FA disabled."}"""))

        repository.enableTwoFactor("123456")
        repository.disableTwoFactor("654321")

        val enable = server.takeRequest()
        enable.assertCall("PUT", "/api/user/auth/google-2fa-check")
        enable.assertBody("""{"otp":"123456"}""")
        val disable = server.takeRequest()
        disable.assertCall("PUT", "/api/user/auth/google-2fa-check")
        disable.assertBody("""{"otp":"654321"}""")
    }

    @Test
    fun enableTwoFactor_wrongCode() {
        server.enqueue(jsonResponse(400, """{"error":"Invalid OTP."}"""))

        val failure = failureOf<ApiException.Http> { repository.enableTwoFactor("000000") }

        assertEquals(400, failure.status)
        assertEquals("Invalid OTP.", failure.serverMessage)
    }

    @Test
    fun verifyTwoFactorCode_sendsTheCodeWithoutChangingTheState() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"OTP verified."}"""))

        repository.verifyTwoFactorCode("123456")

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/auth/google-2fa-verify")
        request.assertBody("""{"otp":"123456"}""")
    }

    @Test
    fun updateLanguage_sendsOnlyTheLanguage() = runBlocking {
        // profileController.updatePersonalProfile stores `language` and answers with a message.
        server.enqueue(encryptedResponse("""{"message":"Profile updated successfully."}"""))

        repository.updateLanguage("ar")

        val request = server.takeRequest()
        request.assertCall("PUT", "/api/user/update-personal-profile")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        request.assertBody("""{"language":"ar"}""")
    }

    @Test
    fun updateLanguage_refusedForARoleWithoutThePermission() {
        server.enqueue(
            jsonResponse(406, """{"error":"You do not have the required permissions to access this module."}"""),
        )

        val refused = failureOf<ApiException.Http> { repository.updateLanguage("hi") }

        assertEquals(406, refused.status)
        assertEquals("You do not have the required permissions to access this module.", refused.serverMessage)
    }

    @Test
    fun requestAccountDeletion_postsAnEmptyObject_whichIsSentPlain() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Account delete request submitted."}"""))

        repository.requestAccountDeletion()

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/account-delete-request")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals("{}", request.body?.utf8())
    }

    @Test
    fun requestAccountDeletion_passesTheServersRefusalOn() {
        server.enqueue(jsonResponse(400, """{"error":"A delete request is already pending."}"""))

        val refused = failureOf<ApiException.Http> { repository.requestAccountDeletion() }

        assertEquals("A delete request is already pending.", refused.serverMessage)
    }
}
