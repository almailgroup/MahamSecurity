package solutions.maham.core.sitesupervisor

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.Address
import solutions.maham.core.model.AddressSerializer
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.AttachedFileListSerializer
import solutions.maham.core.model.LenientBooleanSerializer
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntListSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer

/**
 * A site supervisor of the company (`GET site-supervisor/list`, `GET site-supervisor/get`).
 *
 * A row of the list carries the account, [supervisorNumber], [joinDate] and the [sites] by
 * name; one supervisor read alone also carries [profile], the address ids, the [leavePolicy]
 * and the [documents].
 *
 * @property sites the sites the supervisor looks after; the list leaves out whether each is on.
 */
@Serializable
data class SiteSupervisor(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val supervisorNumber: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val joinDate: Instant? = null,
    @Serializable(with = SupervisorSiteListSerializer::class)
    val sites: List<SupervisorSite> = emptyList(),
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = LenientStringSerializer::class)
    val countryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val stateId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val cityId: String? = null,
    @SerialName("permanentAddressLocation")
    @Serializable(with = AddressSerializer::class)
    val permanentLocation: Address? = null,
    @SerialName("presentAddressLocation")
    @Serializable(with = AddressSerializer::class)
    val presentLocation: Address? = null,
    @SerialName("nationalityDisplay")
    @Serializable(with = LenientStringSerializer::class)
    val nationalityText: String? = null,
    @SerialName("supervisor")
    @Serializable(with = SupervisorProfileSerializer::class)
    val profile: SiteSupervisorProfile? = null,
    @Serializable(with = SupervisorLeavePolicySerializer::class)
    val leavePolicy: LeavePolicyOption? = null,
    @Serializable(with = AttachedFileListSerializer::class)
    val documents: List<AttachedFile> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
) {
    val isActiveSupervisor: Boolean
        get() = isActive == ACTIVE_STATUS

    /** The number on the record, else the one of the profile. */
    val number: String?
        get() = supervisorNumber.filled() ?: profile?.supervisorNumber.filled()

    val leavePolicyId: String?
        get() = profile?.leavePolicyId.filled() ?: leavePolicy?.id.filled()

    /** The names of the sites, in the server's order. */
    val siteNames: List<String>
        get() = sites.mapNotNull { it.name.filled() }

    /** The address on the record, else the one the server joins. */
    val permanentAddress: Address?
        get() = address ?: permanentLocation

    val presentAddress: Address?
        get() = profile?.presentAddress ?: presentLocation
}

/** A site a supervisor looks after; [isActive] is sent only when one supervisor is read. */
@Serializable
data class SupervisorSite(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
) {
    /** On when the server does not say, as a row of the list does not. */
    val isActiveSite: Boolean
        get() = isActive == null || isActive == ACTIVE_STATUS
}

/**
 * The supervisor details the server keeps beside the account (`supervisor`). Dates are the
 * moments the server stores; [nationality] is a country id.
 */
@Serializable
data class SiteSupervisorProfile(
    @Serializable(with = LenientStringSerializer::class)
    val supervisorNumber: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val gender: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val dateOfBirth: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val height: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val weight: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val joinDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val notes: String? = null,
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
    @Serializable(with = LenientIntSerializer::class)
    val experience: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leavePolicyId: String? = null,
    @Serializable(with = LenientIntListSerializer::class)
    val weekOffDays: List<Int> = emptyList(),
)

/**
 * What the supervisor list is asked for.
 *
 * @property isActive 1 active only, 2 inactive only, null both.
 * @property skipsPermissionCheck sends `isPermission=true`, with which the server lists the
 *   supervisors to a company role without `site_supervisor_list`, for a screen that only picks
 *   among them, as the Flutter grace settings ask.
 */
data class SiteSupervisorQuery(
    val search: String? = null,
    val isActive: Int? = null,
    val skipsPermissionCheck: Boolean = false,
)

internal fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }

internal object SupervisorSiteListSerializer : LenientObjectListSerializer<SupervisorSite>({ SupervisorSite.serializer() })

internal object SupervisorProfileSerializer : LenientObjectSerializer<SiteSupervisorProfile>({ SiteSupervisorProfile.serializer() })

internal object SupervisorLeavePolicySerializer : LenientObjectSerializer<LeavePolicyOption>({ LeavePolicyOption.serializer() })
