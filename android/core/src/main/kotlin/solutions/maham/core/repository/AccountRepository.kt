package solutions.maham.core.repository

import kotlinx.serialization.json.JsonObject
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.model.User
import solutions.maham.core.network.AccountService
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ChangePasswordRequest
import solutions.maham.core.network.TwoFactorCodeRequest
import solutions.maham.core.network.UpdateLanguageRequest
import solutions.maham.core.network.apiCall

/**
 * The signed-in user's own account: profile, role permissions, password and two-factor.
 *
 * Every function throws [ApiException] on failure.
 */
interface AccountRepository {

    /** The full profile of the signed-in user. */
    suspend fun profile(): User

    /**
     * The permission keys of the caller's role, trimmed, without empty entries. Only a company
     * role may ask ([solutions.maham.core.model.AccountType.usesRolePermissions]); the server
     * answers every other mobile account type with HTTP 406.
     */
    suspend fun rolePermissions(): List<String>

    /**
     * Changes the password. A wrong current password fails with HTTP 400, a new password equal
     * to the current one with HTTP 409. This session stays valid; the server closes every
     * other session of the user.
     */
    suspend fun changePassword(currentPassword: String, newPassword: String, confirmPassword: String)

    /**
     * Creates a new two-factor secret and its QR code. Calling it again replaces the secret, so
     * an authenticator entry made from an earlier call stops matching.
     */
    suspend fun beginTwoFactorSetup(): TwoFactorSetup

    /**
     * Turns two-factor on by proving a code from the secret of [beginTwoFactorSetup].
     *
     * The server has one call for on and off and flips whatever the current state is, so call
     * this only while two-factor is off. A wrong code fails with HTTP 400.
     */
    suspend fun enableTwoFactor(code: String)

    /**
     * Turns two-factor off and deletes the secret. The same flipping call as
     * [enableTwoFactor]; call it only while two-factor is on.
     */
    suspend fun disableTwoFactor(code: String)

    /**
     * Checks an authenticator code without changing anything, to confirm the user before a
     * sensitive action. Fails with HTTP 400 when the code is wrong or two-factor is off.
     */
    suspend fun verifyTwoFactorCode(code: String)

    /**
     * Stores the language of the pushes and emails sent to the user: `en`, `ar`, `hi` or `ur`.
     * A company role without `company_profile_view` and `company_profile_update` is refused
     * with HTTP 406.
     */
    suspend fun updateLanguage(languageCode: String)

    /**
     * Asks for the account to be deleted. The request goes to the company for approval; the
     * user stays signed in until it is approved, which arrives as a forced sign-out.
     */
    suspend fun requestAccountDeletion()
}

class DefaultAccountRepository(client: ApiClient) : AccountRepository {

    private val service: AccountService = client.create()

    override suspend fun profile(): User = apiCall { service.profile() }.data

    override suspend fun rolePermissions(): List<String> =
        apiCall { service.rolePermissions() }.data
            .map { it.trim() }
            .filter { it.isNotEmpty() }

    override suspend fun changePassword(currentPassword: String, newPassword: String, confirmPassword: String) {
        val request = ChangePasswordRequest(
            currentPassword = currentPassword,
            newPassword = newPassword,
            confirmPassword = confirmPassword,
        )
        apiCall { service.changePassword(request) }
    }

    override suspend fun beginTwoFactorSetup(): TwoFactorSetup =
        apiCall { service.generateTwoFactorSecret() }.data

    override suspend fun enableTwoFactor(code: String) = toggleTwoFactor(code)

    override suspend fun disableTwoFactor(code: String) = toggleTwoFactor(code)

    private suspend fun toggleTwoFactor(code: String) {
        apiCall { service.toggleTwoFactor(TwoFactorCodeRequest(otp = code)) }
    }

    override suspend fun verifyTwoFactorCode(code: String) {
        apiCall { service.verifyTwoFactorCode(TwoFactorCodeRequest(otp = code)) }
    }

    override suspend fun updateLanguage(languageCode: String) {
        apiCall { service.updateLanguage(UpdateLanguageRequest(language = languageCode)) }
    }

    override suspend fun requestAccountDeletion() {
        apiCall { service.requestAccountDeletion(JsonObject(emptyMap())) }
    }
}
