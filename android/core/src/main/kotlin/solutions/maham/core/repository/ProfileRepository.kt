package solutions.maham.core.repository

import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.profile.AccountProfileBody
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileChangeRequestBody

/**
 * The signed-in user's own profile: saving it, asking for an employee's changes to be approved,
 * and the one-time codes that prove a new email address or mobile number. The codes themselves
 * are checked with [AuthRepository.verifyOtp] and sent again with [AuthRepository.resendOtp].
 * Every call throws [ApiException].
 */
interface ProfileRepository {

    /** Saves the profile of a company, a company role or a site supervisor at once. */
    suspend fun updateProfile(body: AccountProfileBody)

    /**
     * Asks for an employee's changes to be approved. A pending request is changed instead of a
     * second one being made.
     */
    suspend fun requestChanges(body: ProfileChangeRequestBody)

    /**
     * Sends a one-time code to the user's current email address or mobile number.
     *
     * @return the token that goes with the code.
     */
    suspend fun sendCodeToCurrent(kind: CredentialKind): String

    /**
     * Sends a one-time code to the new [value], once the code of the current one was verified
     * with [verifiedToken]. A value another account has fails with HTTP 422.
     *
     * @return the token that goes with the new code.
     */
    suspend fun sendCodeToNew(kind: CredentialKind, verifiedToken: String, value: String): String

    /** The countries the nationality is picked from. */
    suspend fun nationalities(): List<Nationality>
}

@Serializable
internal class CredentialTypeBody(val type: Int)

@Serializable
internal class NewCredentialBody(val type: Int, val token: String, val email: String? = null, val mobile: String? = null)

@Serializable
internal class CredentialTokenResponse(val token: String = "")

internal interface ProfileService {

    @PUT("user/update-personal-profile")
    suspend fun updateProfile(@Body body: AccountProfileBody): ApiResult<Unit>

    @POST("profile-update-requests")
    suspend fun requestChanges(@Body body: ProfileChangeRequestBody): ApiResult<Unit>

    @POST("user/send-otp-old-cred")
    suspend fun sendCodeToCurrent(@Body body: CredentialTypeBody): ApiResult<CredentialTokenResponse>

    @POST("user/change-credential")
    suspend fun sendCodeToNew(@Body body: NewCredentialBody): ApiResult<CredentialTokenResponse>

    @GET("countries/list-countries")
    suspend fun nationalities(): ApiResult<List<Nationality>>
}

class DefaultProfileRepository(client: ApiClient) : ProfileRepository {

    private val service: ProfileService = client.create()

    override suspend fun updateProfile(body: AccountProfileBody) {
        apiCall { service.updateProfile(body) }
    }

    override suspend fun requestChanges(body: ProfileChangeRequestBody) {
        apiCall { service.requestChanges(body) }
    }

    override suspend fun sendCodeToCurrent(kind: CredentialKind): String =
        apiCall { service.sendCodeToCurrent(CredentialTypeBody(kind.value)) }.data.token.requireToken()

    override suspend fun sendCodeToNew(kind: CredentialKind, verifiedToken: String, value: String): String = apiCall {
        val body = when (kind) {
            CredentialKind.MOBILE -> NewCredentialBody(kind.value, verifiedToken, mobile = value)
            CredentialKind.EMAIL -> NewCredentialBody(kind.value, verifiedToken, email = value)
        }
        service.sendCodeToNew(body)
    }.data.token.requireToken()

    override suspend fun nationalities(): List<Nationality> = apiCall { service.nationalities() }.data

    private fun String.requireToken(): String = ifEmpty { throw ApiException.InvalidResponse() }
}
