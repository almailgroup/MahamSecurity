package solutions.maham.core.employee

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.Address
import solutions.maham.core.model.AddressSerializer
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.AttachedFileListSerializer
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.GuardDetailsSerializer
import solutions.maham.core.model.LenientBooleanSerializer
import solutions.maham.core.model.LenientDoubleSerializer
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientReferenceSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.model.SiteOption
import solutions.maham.core.profile.Nationality

/**
 * An employee of the company (`GET gaurd/guard-list`, `GET gaurd/get-guard`): the user record
 * with the employee details under `guard` and the records the server joins to it.
 *
 * @property details the employee details; the server names them `guard`.
 * @property site the site record the server joins; [siteId] is the one to rely on.
 * @property nationalityText the nationality as the list writes it; [nationalityName] reads it
 *   with the joined country as a fallback.
 * @property documents the files the company stored for the employee.
 */
@Serializable
data class Employee(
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
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = LenientStringSerializer::class)
    val countryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val stateId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val cityId: String? = null,
    @SerialName("guard")
    @Serializable(with = GuardDetailsSerializer::class)
    val details: GuardDetails? = null,
    @SerialName("guardType")
    @Serializable(with = EmployeeTypeReferenceSerializer::class)
    val employeeType: EmployeeType? = null,
    @SerialName("siteDetails")
    @Serializable(with = EmployeeSiteRecordSerializer::class)
    val site: SiteOption? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isDocumentExpired: Boolean? = null,
    @SerialName("nationalityDisplay")
    @Serializable(with = LenientStringSerializer::class)
    val nationalityText: String? = null,
    @Serializable(with = NationalityRecordSerializer::class)
    val nationalityCountry: Nationality? = null,
    @SerialName("permanentAddressLocation")
    @Serializable(with = AddressSerializer::class)
    val permanentLocation: Address? = null,
    @SerialName("presentAddressLocation")
    @Serializable(with = AddressSerializer::class)
    val presentLocation: Address? = null,
    @SerialName("guardDocuments")
    @Serializable(with = AttachedFileListSerializer::class)
    val documents: List<AttachedFile> = emptyList(),
    @SerialName("leavePolicyDetails")
    @Serializable(with = LeavePolicyRecordSerializer::class)
    val leavePolicy: LeavePolicyOption? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
) {
    val isActiveEmployee: Boolean
        get() = isActive == ACTIVE_STATUS

    /**
     * The site the employee works at. The details carry it as `siteManagementId`; the Flutter
     * form read a `siteId` the server does not send, so its edit form lost the site.
     */
    val siteId: String?
        get() = details?.siteManagementId.filled() ?: site?.id.filled()

    val leavePolicyId: String?
        get() = details?.leavePolicyId.filled() ?: leavePolicy?.id.filled()

    val nationalityName: String?
        get() = nationalityText.filled() ?: nationalityCountry?.nationality.filled() ?: nationalityCountry?.name.filled()

    /** The address on the user record, else the one the server joins. */
    val permanentAddress: Address?
        get() = address ?: permanentLocation

    val presentAddress: Address?
        get() = details?.presentAddress ?: presentLocation
}

/** An employee type (`GET gaurd/get-guard-types`). */
@Serializable
data class EmployeeType(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
) {
    val isActiveType: Boolean
        get() = isActive == ACTIVE_STATUS

    val displayTitle: String
        get() = title?.trim().orEmpty()
}

/** A site as the employee screens offer it (`GET site/site-list`), with whether it is on. */
@Serializable
data class EmployeeSite(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
) {
    val isActiveSite: Boolean
        get() = isActive == ACTIVE_STATUS

    val label: String
        get() = option.label

    val option: SiteOption
        get() = SiteOption(id = id, name = name, email = email)
}

/** A leave policy of the company (`GET company-leave-policy/company-get-leave-policies`). */
@Serializable
data class LeavePolicyOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val policyName: String? = null,
)

/** A state or a city of the address pickers (`GET countries/list-states`, `list-cities`). */
@Serializable
data class PlaceOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

/**
 * Whether the selfie reminder is on (`GET setting/selfie-reminder`): the company's default and
 * the sites that differ from it.
 */
data class SelfieReminderSettings(val isEnabled: Boolean = false, val siteOverrides: Map<String, Boolean> = emptyMap()) {

    fun isEnabledAt(siteId: String?): Boolean = siteId?.let { siteOverrides[it] } ?: isEnabled
}

@Serializable
internal data class SelfieReminderSettingsJson(
    @Serializable(with = SelfieDefaultsSerializer::class)
    val companyDefaults: SelfieDefaultsJson? = null,
    @Serializable(with = SelfieOverrideListSerializer::class)
    val siteOverrides: List<SelfieOverrideJson> = emptyList(),
) {
    fun settings(): SelfieReminderSettings = SelfieReminderSettings(
        isEnabled = companyDefaults?.selfieReminderEnabled ?: false,
        siteOverrides = buildMap {
            siteOverrides.forEach { override ->
                val site = override.siteId.filled() ?: return@forEach
                val enabled = override.selfieReminderEnabled ?: return@forEach
                put(site, enabled)
            }
        },
    )
}

@Serializable
internal data class SelfieDefaultsJson(
    @Serializable(with = LenientBooleanSerializer::class)
    val selfieReminderEnabled: Boolean? = null,
)

@Serializable
internal data class SelfieOverrideJson(
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val selfieReminderEnabled: Boolean? = null,
)

/** The company setting the add form starts from (`GET setting/v2/get-setting`). */
@Serializable
data class EmployeeFormDefaults(
    @SerialName("guardAssetReturnEnabled")
    @Serializable(with = LenientBooleanSerializer::class)
    val assetReturnEnabled: Boolean? = null,
)

/** Whether an employee's leave policy may change now (`GET gaurd/:id/leave-policy/can-change`). */
@Serializable
data class LeavePolicyChangeCheck(
    @Serializable(with = LenientBooleanSerializer::class)
    val canChange: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class)
    val reason: String? = null,
)

/** One leave type of the current or the new policy in a change preview. */
@Serializable
data class LeaveSummaryItem(
    @Serializable(with = LenientStringSerializer::class)
    val leaveCode: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveName: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val allocated: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val taken: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val remaining: Double? = null,
)

/** A balance the new policy would give, which the company may change before confirming. */
@Serializable
data class LeavePolicyNewBalance(
    @Serializable(with = LenientStringSerializer::class)
    val leaveCode: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val leaveType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val allocatedDays: Double? = null,
)

/** What moving an employee to another leave policy would do (`PUT gaurd/:id/leave-policy/change`). */
@Serializable
data class LeavePolicyChangePreview(
    @Serializable(with = LenientStringSerializer::class)
    val currentPolicyId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val newPolicyId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val newPolicyName: String? = null,
    @SerialName("oldLeaveSummary")
    @Serializable(with = LeaveSummaryListSerializer::class)
    val currentSummary: List<LeaveSummaryItem> = emptyList(),
    @SerialName("newLeaveSummary")
    @Serializable(with = LeaveSummaryListSerializer::class)
    val newSummary: List<LeaveSummaryItem> = emptyList(),
    @SerialName("newLeaveBalances")
    @Serializable(with = NewBalanceListSerializer::class)
    val newBalances: List<LeavePolicyNewBalance> = emptyList(),
)

internal fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }

internal object EmployeeTypeReferenceSerializer :
    LenientReferenceSerializer<EmployeeType>({ EmployeeType.serializer() }, { EmployeeType(id = it) })

internal object EmployeeSiteRecordSerializer : LenientObjectSerializer<SiteOption>({ SiteOption.serializer() })

internal object NationalityRecordSerializer : LenientObjectSerializer<Nationality>({ Nationality.serializer() })

internal object LeavePolicyRecordSerializer : LenientObjectSerializer<LeavePolicyOption>({ LeavePolicyOption.serializer() })

internal object SelfieDefaultsSerializer : LenientObjectSerializer<SelfieDefaultsJson>({ SelfieDefaultsJson.serializer() })

internal object SelfieOverrideListSerializer : LenientObjectListSerializer<SelfieOverrideJson>({ SelfieOverrideJson.serializer() })

internal object LeaveSummaryListSerializer : LenientObjectListSerializer<LeaveSummaryItem>({ LeaveSummaryItem.serializer() })

internal object NewBalanceListSerializer : LenientObjectListSerializer<LeavePolicyNewBalance>({ LeavePolicyNewBalance.serializer() })
