package solutions.maham.core.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder

/**
 * The account type, the integer `userType` of a user. The value 7 is not used by the server.
 *
 * Only [COMPANY], [COMPANY_ROLE], [GUARD] and [SITE_SUPERVISOR] may use the mobile app. The
 * server does not enforce that for every type, so the client checks [allowsMobileAppLogin]
 * after each sign-in.
 */
@Serializable(with = AccountTypeSerializer::class)
enum class AccountType(val value: Int) {
    ADMIN(1),
    SUB_ADMIN(2),
    COMPANY(3),
    COMPANY_ROLE(4),
    GUARD(5),
    SITE_MANAGEMENT(6),
    SITE_SUPERVISOR(8),

    /** A missing value or one this version does not know. Written back as 0. */
    UNKNOWN(0);

    val allowsMobileAppLogin: Boolean
        get() = this == COMPANY || this == COMPANY_ROLE || this == GUARD || this == SITE_SUPERVISOR

    /** Role permissions apply to this type only; every other type is decided by the type alone. */
    val usesRolePermissions: Boolean
        get() = this == COMPANY_ROLE

    val showsSiteFilterInLists: Boolean
        get() = this == COMPANY || this == COMPANY_ROLE

    val showsTaskAssigneeTypeFilter: Boolean
        get() = isCompanyOrSupervisor

    val showsIncidentReportTypeTabs: Boolean
        get() = isCompanyOrSupervisor

    val showsComplaintTypeTabs: Boolean
        get() = isCompanyOrSupervisor

    val showsSelfieReminderSettings: Boolean
        get() = this != SITE_SUPERVISOR

    val appliesLeaveOnBehalfOfEmployee: Boolean
        get() = isCompanyOrSupervisor

    private val isCompanyOrSupervisor: Boolean
        get() = this == COMPANY || this == COMPANY_ROLE || this == SITE_SUPERVISOR

    /**
     * The one rule behind every permission check in the app: an account that is not a company
     * role is always allowed, a company role needs the key in the list of its role.
     *
     * @param granted the keys from `GET role/permission-list`.
     */
    fun isAllowed(permission: Permission, granted: Collection<String>): Boolean =
        !usesRolePermissions || permission.key in granted

    /** Allowed when any of [permissions] is granted. */
    fun isAllowedAny(permissions: Collection<Permission>, granted: Collection<String>): Boolean =
        !usesRolePermissions || permissions.any { it.key in granted }

    companion object {
        fun fromValue(value: Int?): AccountType =
            entries.firstOrNull { it.value == value && it != UNKNOWN } ?: UNKNOWN
    }
}

/** Reads the type from an integer, a decimal or a numeric string, like `UserType.parseUserType`. */
internal object AccountTypeSerializer : KSerializer<AccountType> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("solutions.maham.core.model.AccountType", PrimitiveKind.INT)

    override fun deserialize(decoder: Decoder): AccountType {
        val element = (decoder as? JsonDecoder)?.decodeJsonElement()
            ?: throw SerializationException("This serializer reads JSON only")
        return AccountType.fromValue(element.lenientInt())
    }

    override fun serialize(encoder: Encoder, value: AccountType) = encoder.encodeInt(value.value)
}

/** How the user identifies at sign-in and in the password-reset flow: the `type` body member. */
enum class LoginType(val value: Int) {
    MOBILE(1),
    EMAIL(2),
}

/** What a one-time code proves: the `verifyType` member of the OTP calls. */
enum class OtpPurpose(val value: Int) {
    FORGOT_PASSWORD(1),
    VERIFY_OLD_CREDENTIAL(2),
    VERIFY_NEW_CREDENTIAL(3),
}
