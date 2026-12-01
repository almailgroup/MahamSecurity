package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * The signed-in user.
 *
 * The same record comes in two sizes. The sign-in response carries only [id], [name], [email],
 * [mobile], [profileImage], [accountType], [roleId], [twoFactorStatus] and, for a company or a
 * site supervisor, [attendanceTimezone]. `GET user/get-profile` returns the stored user in
 * full, plus the members the server adds per account type.
 */
@Serializable
data class User(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val name: String = "",
    val email: String = "",
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @SerialName("userType")
    val accountType: AccountType = AccountType.UNKNOWN,

    /** The role of a company-role account; see [AccountType.usesRolePermissions]. */
    @Serializable(with = LenientStringSerializer::class)
    val roleId: String? = null,

    /** The owning company's user id. Null on the company account itself. */
    @Serializable(with = LenientStringSerializer::class)
    val companyId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val packageId: String? = null,

    /** 1 active, 2 inactive. */
    @SerialName("isActive")
    @Serializable(with = LenientIntSerializer::class)
    val activeStatus: Int? = null,

    /** 1 on, 2 off. */
    @SerialName("google2faStatus")
    @Serializable(with = LenientIntSerializer::class)
    val twoFactorStatus: Int? = null,

    /** Profile only: a two-factor secret is stored for the account. The secret itself is never sent. */
    @SerialName("has2faSecret")
    @Serializable(with = LenientBooleanSerializer::class)
    val hasTwoFactorSecret: Boolean? = null,

    /** Profile only: two-factor is on but the secret is missing, so no code can ever match. */
    @SerialName("is2faInconsistent")
    @Serializable(with = LenientBooleanSerializer::class)
    val isTwoFactorInconsistent: Boolean? = null,

    /** The language of notifications sent to this user: `en`, `ar`, `hi` or `ur`. */
    @Serializable(with = LenientStringSerializer::class)
    val language: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val lastLogin: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val walletBalance: Double? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
    @Serializable(with = LenientStringSerializer::class)
    val countryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val stateId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val cityId: String? = null,

    /** The IANA zone the company keeps attendance in. Sent for a company, a site supervisor and a guard. */
    @Serializable(with = LenientStringSerializer::class)
    val attendanceTimezone: String? = null,

    /** Profile only: the number of unread notifications. */
    @Serializable(with = LenientIntSerializer::class)
    val notificationCount: Int? = null,

    /** Guard profile only: the company lets guards see the leave policy. */
    @Serializable(with = LenientBooleanSerializer::class)
    val guardLeavePolicyVisible: Boolean? = null,

    /** Profile of a company (the full record) and of a guard (id, owner and name only). */
    @Serializable(with = CompanyDetailsSerializer::class)
    val companyDetails: CompanyDetails? = null,

    /** Guard profile only. */
    @Serializable(with = GuardDetailsSerializer::class)
    val guardDetails: GuardDetails? = null,

    /** Guard profile only: the month of the latest salary record. */
    @Serializable(with = SalaryPeriodSerializer::class)
    val lastSalary: SalaryPeriod? = null,

    /** Company-role profile only: when the owning company was created. */
    @Serializable(with = LenientInstantSerializer::class)
    val startDate: Instant? = null,
) {
    val isActive: Boolean
        get() = activeStatus == STATUS_ON

    val isTwoFactorEnabled: Boolean
        get() = twoFactorStatus == STATUS_ON

    val canReturnAssignedAssets: Boolean
        get() = guardDetails?.assetReturnEnabled == true

    /**
     * This user after two-factor was turned on or off on the server, for publishing the change
     * without fetching the profile again. Turning it off also deletes the secret there.
     */
    fun withTwoFactor(enabled: Boolean): User = copy(
        twoFactorStatus = if (enabled) STATUS_ON else STATUS_OFF,
        hasTwoFactorSecret = enabled,
        isTwoFactorInconsistent = false,
    )
}

// The server's convention for its on/off numbers: 1 is on or active, 2 is off or inactive.
private const val STATUS_ON = 1
private const val STATUS_OFF = 2

/** A postal address as stored on a user or a company. */
@Serializable
data class Address(
    @Serializable(with = LenientStringSerializer::class)
    val fullAddress: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val displayAddress: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val country: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val state: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val city: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val street: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val zipCode: String? = null,
)

/** A GeoJSON point. [coordinates] holds longitude first, then latitude. */
@Serializable
data class GeoPoint(
    @Serializable(with = LenientStringSerializer::class)
    val type: String? = null,
    @Serializable(with = LenientDoubleListSerializer::class)
    val coordinates: List<Double> = emptyList(),
) {
    val longitude: Double?
        get() = coordinates.getOrNull(0)

    val latitude: Double?
        get() = coordinates.getOrNull(1)
}

/** The company record attached to a profile. A guard receives only [id], [company] and [companyName]. */
@Serializable
data class CompanyDetails(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,

    /** The user id of the company account. */
    @Serializable(with = LenientStringSerializer::class)
    val company: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyName: String? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = LenientStringSerializer::class)
    val countryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val stateId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val cityId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val clientNumberPrefix: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val appName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val logo: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val lightLogo: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val favicon: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val salaryUpdateAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val attendanceTimezone: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

/** The employee record of a guard, attached to the guard's own profile. */
@Serializable
data class GuardDetails(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,

    /** The user id this record belongs to. */
    @Serializable(with = LenientStringSerializer::class)
    val user: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val addedBy: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyId: String? = null,

    /** The site the guard is attached to. */
    @Serializable(with = LenientStringSerializer::class)
    val siteManagementId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardNumber: String? = null,

    /** The stored path of the guard's picture; the profile's own [User.profileImage] comes first. */
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,

    /** The id of the employee type. */
    @Serializable(with = LenientStringSerializer::class)
    val guardType: String? = null,

    /** `male`, `female` or `other`. */
    @Serializable(with = LenientStringSerializer::class)
    val gender: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val dateOfBirth: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val joinDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val height: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val weight: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val language: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val notes: String? = null,

    /** The id of the country of nationality. */
    @Serializable(with = LenientStringSerializer::class)
    val nationality: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val civilId: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val civilIdExpiryDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val passportNumber: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val passportExpiryDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val drivingLicence: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val drivingLicenceExpiryDate: Instant? = null,
    @Serializable(with = AddressSerializer::class)
    val presentAddress: Address? = null,
    @Serializable(with = LenientStringSerializer::class)
    val presentAddressCountryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val presentAddressStateId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val presentAddressCityId: String? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isPresentSameAsPermanent: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class)
    val qualification: String? = null,

    /** Years of experience. */
    @Serializable(with = LenientIntSerializer::class)
    val experience: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leavePolicyId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val activeLeaveAssignmentId: String? = null,

    /** Weekly days off, 0 to 6. */
    @Serializable(with = LenientIntListSerializer::class)
    val weekOffDays: List<Int> = emptyList(),
    @Serializable(with = LenientBooleanSerializer::class)
    val assetReturnEnabled: Boolean? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

/** The month a salary record belongs to. */
@Serializable
data class SalaryPeriod(
    @Serializable(with = LenientIntSerializer::class)
    val month: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val year: Int? = null,
)

internal object UserOrNullSerializer : LenientObjectSerializer<User>({ User.serializer() })

internal object AddressSerializer : LenientObjectSerializer<Address>({ Address.serializer() })

internal object GeoPointSerializer : LenientObjectSerializer<GeoPoint>({ GeoPoint.serializer() })

internal object CompanyDetailsSerializer : LenientObjectSerializer<CompanyDetails>({ CompanyDetails.serializer() })

internal object GuardDetailsSerializer : LenientObjectSerializer<GuardDetails>({ GuardDetails.serializer() })

internal object SalaryPeriodSerializer : LenientObjectSerializer<SalaryPeriod>({ SalaryPeriod.serializer() })
