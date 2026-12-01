package solutions.maham.core.network

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.model.User
import solutions.maham.core.model.UserOrNullSerializer

/*
 * Request bodies are plain classes, not data classes: several hold a password and must not
 * print it through a generated toString. Null members are left out of the JSON.
 */

/** Body of both sign-in calls. [otp] is set only for the two-factor call. */
@Serializable
internal class SignInRequest(
    val type: Int,
    val email: String? = null,
    val mobile: String? = null,
    val password: String,
    val pushToken: String? = null,
    val deviceId: String? = null,
    val deviceType: String = DEVICE_TYPE_MOBILE,
    val otp: String? = null,
)

/** `M` for the mobile apps, `W` for the web panels. */
private const val DEVICE_TYPE_MOBILE = "M"

@Serializable
internal class SignInResponse(
    val accessToken: String? = null,
    val refreshToken: String? = null,
    @Serializable(with = UserOrNullSerializer::class)
    val user: User? = null,
)

@Serializable
internal class ForgotPasswordRequest(
    val type: Int,
    val email: String? = null,
    val mobile: String? = null,
)

@Serializable
internal class VerifyOtpRequest(
    val otp: String,
    val token: String,
    val verifyType: Int,
    val type: Int,
)

@Serializable
internal class ResendOtpRequest(
    val preToken: String,
    val type: Int,
)

/** The answer of the verify and resend calls: the token for the next step. */
@Serializable
internal class OtpTokenResponse(
    val token: String = "",
)

@Serializable
internal class ResetPasswordRequest(
    val type: Int,
    val token: String,
    val password: String,
    val confirmPassword: String,
)

@Serializable
internal class ChangePasswordRequest(
    val currentPassword: String,
    val newPassword: String,
    val confirmPassword: String,
)

@Serializable
internal class TwoFactorCodeRequest(
    val otp: String,
)

/** The one member the language screen changes; the profile form sends the others. */
@Serializable
internal class UpdateLanguageRequest(
    val language: String,
)

/** `user/auth/...`: the calls before a session exists and the ones that end it. */
internal interface AuthService {

    @POST("user/auth/login")
    suspend fun login(@Body body: SignInRequest): ApiResult<SignInResponse>

    @POST("user/auth/google2fa-login")
    suspend fun twoFactorLogin(@Body body: SignInRequest): ApiResult<SignInResponse>

    @POST("user/auth/forgot-password")
    suspend fun forgotPassword(@Body body: ForgotPasswordRequest): ApiResult<PasswordResetChallenge>

    @POST("user/auth/verify-otp")
    suspend fun verifyOtp(@Body body: VerifyOtpRequest): ApiResult<OtpTokenResponse>

    @POST("user/auth/resend-otp")
    suspend fun resendOtp(@Body body: ResendOtpRequest): ApiResult<OtpTokenResponse>

    @POST("user/auth/reset-password")
    suspend fun resetPassword(@Body body: ResetPasswordRequest): ApiResult<Unit>

    /**
     * @param authorization a complete header value for closing a session whose token was never
     *   stored; null sends the stored token as usual.
     */
    @PATCH("user/auth/log-out")
    suspend fun logOut(
        @Query("deviceId") deviceId: String,
        @Header(ApiHeaders.AUTHORIZATION) authorization: String?,
    ): ApiResult<Unit>
}

/** The calls of a signed-in user on the own account. */
internal interface AccountService {

    // isPermission=true skips the role-permission guard, as the Flutter client does: a company
    // role without company_profile_view must still be able to load its own profile.
    @GET("user/get-profile?isPermission=true")
    suspend fun profile(): ApiResult<User>

    @GET("role/permission-list")
    suspend fun rolePermissions(): ApiResult<List<String>>

    @POST("user/auth/change-password")
    suspend fun changePassword(@Body body: ChangePasswordRequest): ApiResult<Unit>

    @PUT("user/auth/generate-google-2fa")
    suspend fun generateTwoFactorSecret(): ApiResult<TwoFactorSetup>

    @PUT("user/auth/google-2fa-check")
    suspend fun toggleTwoFactor(@Body body: TwoFactorCodeRequest): ApiResult<Unit>

    @POST("user/auth/google-2fa-verify")
    suspend fun verifyTwoFactorCode(@Body body: TwoFactorCodeRequest): ApiResult<Unit>

    @PUT("user/update-personal-profile")
    suspend fun updateLanguage(@Body body: UpdateLanguageRequest): ApiResult<Unit>

    // The server reads nothing from the body, but the Flutter client sends an empty object.
    @POST("user/account-delete-request")
    suspend fun requestAccountDeletion(@Body body: JsonObject): ApiResult<Unit>
}
