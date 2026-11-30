package solutions.maham.core.repository

import java.io.IOException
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
import solutions.maham.core.model.LoginType
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.SignInResult
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

class AuthRepositoryTest {

    private val server = MockWebServer()
    private val tokenStore = InMemoryTokenStore()
    private val device = FakeDevice()
    private lateinit var repository: AuthRepository

    private val email = SignInIdentifier.Email("ops@alnoor.com")
    private val mobile = SignInIdentifier.Mobile(dialCode = "965", number = "55512345")

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, tokenStore)
        repository = DefaultAuthRepository(client, tokenStore, device, DefaultAccountRepository(client))
    }

    @After
    fun tearDown() {
        server.close()
    }

    // The shape of authController.loginUser: message plus { accessToken, refreshToken, user }.
    private fun loginResponse(userType: Any = 3, access: String = "access-1", refresh: String = "refresh-1") =
        encryptedResponse(
            """
            {"message":"Login successful, Al Noor Security",
             "data":{"accessToken":"$access","refreshToken":"$refresh",
               "user":{"_id":"665f1c2ab7e4a91d3c0a1111","name":"Al Noor Security","email":"ops@alnoor.com",
                 "mobile":"+965 55512345","profileImage":null,"userType":$userType,"roleId":null,
                 "google2faStatus":2,"attendanceTimezone":"Asia/Kuwait"}}}
            """,
        )

    // The shape of profileController.getProfile for a company: the user document plus the
    // members the controller adds.
    private fun profileResponse(userTypeMember: String = """"userType":3,""") = encryptedResponse(
        """
        {"data":{"_id":"665f1c2ab7e4a91d3c0a1111","name":"Al Noor Security","email":"ops@alnoor.com",
          "mobile":"+965 55512345","profileImage":"profile/al-noor.png","isActive":1,"deletedAt":null,
          "google2faStatus":2,"companyId":null,"packageId":"665f1c2ab7e4a91d3c0a2222","roleId":null,
          $userTypeMember "lastLogin":null,"walletBalance":0,
          "location":{"type":"Point","coordinates":[47.9774,29.3759]},
          "address":{"fullAddress":"Block 4, Salmiya","country":"Kuwait","state":"Hawalli","city":"Salmiya",
            "street":"Salem Al Mubarak St","zipCode":"22001","displayAddress":"Salmiya, Kuwait"},
          "countryId":"665f1c2ab7e4a91d3c0a3333","stateId":"665f1c2ab7e4a91d3c0a4444",
          "cityId":"665f1c2ab7e4a91d3c0a5555","allowedRadius":null,"qrKey":null,"language":"en",
          "createdAt":"2025-01-15T08:30:00.000Z","has2faSecret":false,"is2faInconsistent":false,
          "companyDetails":{"_id":"665f1c2ab7e4a91d3c0a6666","company":"665f1c2ab7e4a91d3c0a1111",
            "companyName":"Al Noor Security","logo":"logo/al-noor.png","attendanceTimezone":"Asia/Kuwait",
            "createdAt":"2025-01-15T08:31:00.000Z"},
          "notificationCount":4}}
        """,
    )

    @Test
    fun signIn_byEmail_sendsTheLoginBody_storesTheSession_andLoadsTheProfile() = runBlocking {
        server.enqueue(loginResponse())
        server.enqueue(profileResponse())

        val result = repository.signIn(email, "Passw0rd!")

        val login = server.takeRequest()
        login.assertCall("POST", "/api/user/auth/login")
        assertNull(login.headers["Authorization"])
        login.assertBody(
            """{"type":2,"email":"ops@alnoor.com","password":"Passw0rd!","pushToken":"push-token-1",
               "deviceId":"device-1","deviceType":"M"}""",
        )
        val profile = server.takeRequest()
        profile.assertCall("GET", "/api/user/get-profile?isPermission=true")
        assertEquals("Bearer access-1", profile.headers["Authorization"])

        assertEquals(AuthTokens("access-1", "refresh-1"), tokenStore.read())
        val user = (result as SignInResult.SignedIn).user
        assertEquals("665f1c2ab7e4a91d3c0a1111", user.id)
        assertEquals(AccountType.COMPANY, user.accountType)
        assertEquals("Al Noor Security", user.companyDetails?.companyName)
        assertEquals(4, user.notificationCount)
        assertEquals(2, server.requestCount)
    }

    @Test
    fun signIn_byMobile_sendsTheFormattedNumber_andNoEmail() = runBlocking {
        server.enqueue(loginResponse(userType = 5))
        server.enqueue(profileResponse(userTypeMember = """"userType":5,"""))

        repository.signIn(mobile, "Passw0rd!")

        server.takeRequest().assertBody(
            """{"type":1,"mobile":"+965 55512345","password":"Passw0rd!","pushToken":"push-token-1",
               "deviceId":"device-1","deviceType":"M"}""",
        )
    }

    @Test
    fun signIn_withoutAPushToken_leavesTheMemberOut() = runBlocking {
        for (arrange in listOf<() -> Unit>(
            { device.token = null },
            { device.token = "" },
            { device.tokenFailure = IOException("push service unavailable") },
        )) {
            arrange()
            server.enqueue(loginResponse())
            server.enqueue(profileResponse())

            val result = repository.signIn(email, "Passw0rd!")

            assertTrue(result is SignInResult.SignedIn)
            server.takeRequest().assertBody(
                """{"type":2,"email":"ops@alnoor.com","password":"Passw0rd!","deviceId":"device-1","deviceType":"M"}""",
            )
            server.takeRequest()
        }
    }

    @Test
    fun signIn_whenTwoFactorIsOn_asksForTheCode_andStoresNothing() = runBlocking {
        // authController.loginUser answers with the bare key and no data.
        server.enqueue(encryptedResponse("""{"message":"2fa_enable"}"""))

        val result = repository.signIn(email, "Passw0rd!")

        assertEquals(SignInResult.TwoFactorRequired, result)
        assertNull(tokenStore.read())
        assertEquals(1, server.requestCount)
    }

    @Test
    fun signInWithTwoFactor_sendsTheCodeToTheTwoFactorRoute() = runBlocking {
        server.enqueue(loginResponse(userType = 4))
        server.enqueue(profileResponse(userTypeMember = """"userType":4,"""))

        val result = repository.signInWithTwoFactor(email, "Passw0rd!", "123456")

        val login = server.takeRequest()
        login.assertCall("POST", "/api/user/auth/google2fa-login")
        login.assertBody(
            """{"type":2,"email":"ops@alnoor.com","password":"Passw0rd!","pushToken":"push-token-1",
               "deviceId":"device-1","deviceType":"M","otp":"123456"}""",
        )
        server.takeRequest().assertCall("GET", "/api/user/get-profile?isPermission=true")
        assertEquals(AccountType.COMPANY_ROLE, (result as SignInResult.SignedIn).user.accountType)
        assertEquals(AuthTokens("access-1", "refresh-1"), tokenStore.read())
    }

    @Test
    fun signIn_keepsTheAccountTypeOfTheLoginWhenTheProfileHasNone() = runBlocking {
        server.enqueue(loginResponse(userType = 8))
        server.enqueue(profileResponse(userTypeMember = ""))

        val result = repository.signIn(email, "Passw0rd!")

        assertEquals(AccountType.SITE_SUPERVISOR, (result as SignInResult.SignedIn).user.accountType)
    }

    @Test
    fun signIn_refusesAnAccountTypeWithoutMobileAccess_andClosesTheServerSession() = runBlocking {
        for (userType in listOf<Any>(1, 2, 6, 7, "\"6\"")) {
            server.enqueue(loginResponse(userType = userType, access = "access-site"))
            server.enqueue(encryptedResponse("""{"message":"Logout successful"}"""))

            val result = repository.signIn(email, "Passw0rd!")

            assertTrue("userType $userType", result is SignInResult.AccountTypeRefused)
            server.takeRequest().assertCall("POST", "/api/user/auth/login")
            val logOut = server.takeRequest()
            logOut.assertCall("PATCH", "/api/user/auth/log-out?deviceId=device-1")
            assertEquals("Bearer access-site", logOut.headers["Authorization"])
            assertNull("the refused session is never stored", tokenStore.read())
        }
        assertEquals(10, server.requestCount)
    }

    @Test
    fun signIn_reportsTheRefusedAccountType() = runBlocking {
        server.enqueue(loginResponse(userType = 6))
        server.enqueue(jsonResponse(500, """{"error":"Internal server error"}"""))

        val result = repository.signIn(email, "Passw0rd!")

        assertEquals(SignInResult.AccountTypeRefused(AccountType.SITE_MANAGEMENT), result)
    }

    @Test
    fun signIn_refusesWhenTheProfileReportsAnAccountTypeWithoutMobileAccess() = runBlocking {
        server.enqueue(loginResponse(userType = 3))
        server.enqueue(profileResponse(userTypeMember = """"userType":6,"""))
        server.enqueue(encryptedResponse("""{"message":"Logout successful"}"""))

        val result = repository.signIn(email, "Passw0rd!")

        assertEquals(SignInResult.AccountTypeRefused(AccountType.SITE_MANAGEMENT), result)
        assertNull(tokenStore.read())
        server.takeRequest()
        server.takeRequest()
        val logOut = server.takeRequest()
        logOut.assertCall("PATCH", "/api/user/auth/log-out?deviceId=device-1")
        assertEquals("Bearer access-1", logOut.headers["Authorization"])
    }

    @Test
    fun signIn_whenTheProfileFails_dropsTheSessionAgain_andReportsTheFailure() {
        server.enqueue(loginResponse())
        server.enqueue(jsonResponse(403, """{"error":"Your package has expired."}"""))
        server.enqueue(encryptedResponse("""{"message":"Logout successful"}"""))

        val failure = failureOf<ApiException.Http> { repository.signIn(email, "Passw0rd!") }

        assertEquals(403, failure.status)
        assertEquals("Your package has expired.", failure.serverMessage)
        assertNull(tokenStore.read())
        server.takeRequest()
        server.takeRequest()
        val logOut = server.takeRequest()
        logOut.assertCall("PATCH", "/api/user/auth/log-out?deviceId=device-1")
        assertEquals("Bearer access-1", logOut.headers["Authorization"])
    }

    @Test
    fun signIn_passesTheServerRefusalOn() {
        // authController.loginUser: 404 for an unknown user and for a wrong password.
        server.enqueue(jsonResponse(404, """{"error":"User not found."}"""))

        val failure = failureOf<ApiException.Http> { repository.signIn(email, "wrong") }

        assertEquals(404, failure.status)
        assertEquals("User not found.", failure.serverMessage)
        assertNull(tokenStore.read())
        assertEquals(1, server.requestCount)
    }

    @Test
    fun signIn_reportsFieldErrorsOfTheValidator() {
        server.enqueue(jsonResponse(422, """{"error":{"email":"Invalid email address."}}"""))

        val failure = failureOf<ApiException.Http> { repository.signIn(email, "Passw0rd!") }

        assertEquals(mapOf("email" to "Invalid email address."), failure.fieldErrors)
    }

    @Test
    fun signIn_aSuccessWithoutTokensIsAnInvalidResponse() {
        server.enqueue(encryptedResponse("""{"message":"Login successful, Al Noor Security"}"""))
        failureOf<ApiException.InvalidResponse> { repository.signIn(email, "Passw0rd!") }

        server.enqueue(encryptedResponse("""{"message":"ok","data":{"accessToken":"a","refreshToken":"r"}}"""))
        failureOf<ApiException.InvalidResponse> { repository.signIn(email, "Passw0rd!") }

        // The key only means "ask for a code" on the password route.
        server.enqueue(encryptedResponse("""{"message":"2fa_enable"}"""))
        failureOf<ApiException.InvalidResponse> { repository.signInWithTwoFactor(email, "Passw0rd!", "123456") }

        assertNull(tokenStore.read())
    }

    @Test
    fun requestPasswordReset_byEmail() = runBlocking {
        // authController.forgotPassword: { token, verifyType, type }.
        server.enqueue(
            encryptedResponse(
                """{"message":"OTP sent to your email.","data":{"token":"otp-token-1","verifyType":1,"type":2}}""",
            ),
        )

        val challenge = repository.requestPasswordReset(email)

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/auth/forgot-password")
        request.assertBody("""{"type":2,"email":"ops@alnoor.com"}""")
        assertEquals("otp-token-1", challenge.token)
        assertEquals(OtpPurpose.FORGOT_PASSWORD.value, challenge.verifyType)
        assertEquals(LoginType.EMAIL.value, challenge.type)
    }

    @Test
    fun requestPasswordReset_byMobile_readsNumbersSentAsText() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """{"message":"OTP sent to your mobile.","data":{"token":"otp-token-2","verifyType":"1","type":"1"}}""",
            ),
        )

        val challenge = repository.requestPasswordReset(mobile)

        server.takeRequest().assertBody("""{"type":1,"mobile":"+965 55512345"}""")
        assertEquals(1, challenge.verifyType)
        assertEquals(1, challenge.type)
    }

    @Test
    fun requestPasswordReset_failures() {
        server.enqueue(jsonResponse(400, """{"error":"Invalid email address."}"""))
        assertEquals(400, failureOf<ApiException.Http> { repository.requestPasswordReset(email) }.status)

        server.enqueue(jsonResponse(429, """{"error":"Too many requests. Try again later."}"""))
        assertEquals(429, failureOf<ApiException.Http> { repository.requestPasswordReset(email) }.status)

        server.enqueue(encryptedResponse("""{"message":"OTP sent to your email."}"""))
        failureOf<ApiException.InvalidResponse> { repository.requestPasswordReset(email) }
    }

    @Test
    fun verifyOtp_sendsCodeTokenAndTypes_andReturnsTheVerifiedToken() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"OTP verified.","data":{"token":"verified-token-1"}}"""))

        val token = repository.verifyOtp("4821", "otp-token-1", OtpPurpose.FORGOT_PASSWORD, LoginType.EMAIL.value)

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/auth/verify-otp")
        request.assertBody("""{"otp":"4821","token":"otp-token-1","verifyType":1,"type":2}""")
        assertEquals("verified-token-1", token)
    }

    @Test
    fun verifyOtp_failures() {
        server.enqueue(jsonResponse(422, """{"error":"Invalid OTP."}"""))
        val failure = failureOf<ApiException.Http> {
            repository.verifyOtp("0000", "otp-token-1", OtpPurpose.FORGOT_PASSWORD, 2)
        }
        assertEquals(422, failure.status)
        assertEquals("Invalid OTP.", failure.serverMessage)

        server.enqueue(encryptedResponse("""{"message":"OTP verified."}"""))
        failureOf<ApiException.InvalidResponse> {
            repository.verifyOtp("4821", "otp-token-1", OtpPurpose.FORGOT_PASSWORD, 2)
        }
    }

    @Test
    fun resendOtp_sendsThePreviousToken_andReturnsTheNewOne() = runBlocking {
        // authController.resendOtp: { token, verifyType }.
        server.enqueue(
            encryptedResponse("""{"message":"OTP sent to your mobile.","data":{"token":"otp-token-2","verifyType":1}}"""),
        )

        val token = repository.resendOtp("otp-token-1", LoginType.MOBILE.value)

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/auth/resend-otp")
        request.assertBody("""{"preToken":"otp-token-1","type":1}""")
        assertEquals("otp-token-2", token)
    }

    @Test
    fun resetPassword_sendsTheVerifiedTokenAndBothPasswords() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Password updated successfully."}"""))

        repository.resetPassword("verified-token-1", LoginType.EMAIL.value, "N3w!Passw0rd", "N3w!Passw0rd")

        val request = server.takeRequest()
        request.assertCall("POST", "/api/user/auth/reset-password")
        request.assertBody(
            """{"type":2,"token":"verified-token-1","password":"N3w!Passw0rd","confirmPassword":"N3w!Passw0rd"}""",
        )
    }

    @Test
    fun resetPassword_reusingThePasswordIsAConflict() {
        server.enqueue(jsonResponse(409, """{"error":"New password cannot be the same as the old password."}"""))

        val failure = failureOf<ApiException.Http> { repository.resetPassword("t", 2, "N3w!Passw0rd", "N3w!Passw0rd") }

        assertEquals(409, failure.status)
    }

    @Test
    fun signOut_tellsTheServerWhichDevice_thenClearsTheLocalSession() = runBlocking {
        tokenStore.write(AuthTokens("access-1", "refresh-1"))
        server.enqueue(encryptedResponse("""{"message":"User logged out successfully."}"""))

        repository.signOut()

        val request = server.takeRequest()
        request.assertCall("PATCH", "/api/user/auth/log-out?deviceId=device-1")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertNull(tokenStore.read())
        assertEquals(1, device.deletedPushTokens)
    }

    @Test
    fun signOut_whenTheServerCallFails_keepsTheUserSignedIn() {
        tokenStore.write(AuthTokens("access-1", "refresh-1"))
        server.enqueue(jsonResponse(500, """{"error":"Internal server error"}"""))

        failureOf<ApiException.Http> { repository.signOut() }

        assertEquals(AuthTokens("access-1", "refresh-1"), tokenStore.read())
        assertEquals(0, device.deletedPushTokens)
    }

    @Test
    fun forceSignOut_ignoresTheServerAnswer_andAlwaysClears() = runBlocking {
        tokenStore.write(AuthTokens("access-1", "refresh-1"))
        server.enqueue(jsonResponse(404, """{"error":"Token not found."}"""))

        repository.forceSignOut()

        server.takeRequest().assertCall("PATCH", "/api/user/auth/log-out?deviceId=device-1")
        assertNull(tokenStore.read())
        assertEquals(1, device.deletedPushTokens)
    }

    @Test
    fun forceSignOut_withoutStoredTokens_makesNoCall() = runBlocking {
        repository.forceSignOut()

        assertEquals(0, server.requestCount)
        assertEquals(1, device.deletedPushTokens)
        assertFalse(tokenStore.read() != null)
    }
}
