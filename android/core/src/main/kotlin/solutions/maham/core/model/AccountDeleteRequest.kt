package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * A request to delete an account, as `GET user/account-delete-request-list` lists it.
 *
 * @property requesterUserType the account type of who asked; older employee requests have none.
 * @property siteStatus the site supervisor's step, for an employee's request; [companyStatus] the
 *   company's step. Both are [AccountDeletionStatus] values.
 * @property accountDeleteReason why the user asked, when they said.
 */
@Serializable
data class AccountDeleteRequest(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val userId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val requesterUserType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val companyStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteStatus: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyRejectReason: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteRejectReason: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val accountDeleteReason: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

/**
 * A step of an account deletion request. The server also knows "escalated" (4), which the
 * Flutter app shows as pending, as every value it does not know.
 */
enum class AccountDeletionStatus(val value: Int) {
    PENDING(1),
    APPROVED(2),
    REJECTED(3);

    companion object {
        /** Null when the step has no value at all. */
        fun of(value: Int?): AccountDeletionStatus? = when (value) {
            null -> null
            else -> entries.firstOrNull { it.value == value } ?: PENDING
        }
    }
}
