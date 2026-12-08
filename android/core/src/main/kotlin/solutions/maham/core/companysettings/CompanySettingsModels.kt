package solutions.maham.core.companysettings

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import solutions.maham.core.model.Address
import solutions.maham.core.model.AddressSerializer
import solutions.maham.core.model.LenientBooleanSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer

/**
 * The company's name, address, time zone and logo (`GET company/get-company-settings`). A
 * company that never saved them comes back with every member null.
 *
 * @property attendanceTimezone an IANA zone name, for example `Asia/Kuwait`.
 * @property logo the stored logo's key or address.
 */
@Serializable
data class CompanySettings(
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
    val attendanceTimezone: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val logo: String? = null,
) {
    /** Whether a record was saved before, which makes its fields show their messages at once. */
    val isRecord: Boolean
        get() = companyName != null || address != null
}

/**
 * What "Update" posts to `company/create-company-settings` (Flutter `AddCompanyProfileRequest`,
 * which leaves out what is null).
 *
 * @property logo the logo to keep or the one stored just now; empty when there is none.
 */
data class CompanySettingsDraft(
    val companyName: String,
    val address: String,
    val country: String,
    val countryId: String,
    val state: String? = null,
    val stateId: String? = null,
    val city: String? = null,
    val cityId: String? = null,
    val zipCode: String,
    val attendanceTimezone: String? = null,
    val logo: String = "",
) {
    internal fun body(): JsonObject = buildJsonObject {
        put("companyName", companyName)
        put("address", address)
        put("country", country)
        put("countryId", countryId)
        state?.let { put("state", it) }
        stateId?.let { put("stateId", it) }
        city?.let { put("city", it) }
        cityId?.let { put("cityId", it) }
        put("zipcode", zipCode)
        attendanceTimezone?.let { put("attendanceTimezone", it) }
        put("logo", logo)
    }
}

/**
 * The company's common settings (`GET setting/v2/get-setting`): allowances, thresholds and
 * reminder intervals in minutes, and two switches for employees.
 */
@Serializable
data class CommonSettings(
    @Serializable(with = LenientIntSerializer::class) val days: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val lateCheckInTime: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val earlyCheckInTime: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val earlyCheckOutTime: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val profileUpdateThreshold: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val accountDeleteThreshold: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val leaveEscalationThreshold: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val attendanceApprovalEscalationThreshold: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val supportTicketReminderInterval: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val supportTicketEscalationInterval: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val complaintReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val complaintEscalationMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val leavePendingReminderIntervalMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val incidentReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val incidentAutoUnassignMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val guardOneTimeTaskReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val guardDailyTaskReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val guardWeeklyTaskReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val siteOneTimeTaskReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val siteDailyTaskReminderMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val siteWeeklyTaskReminderMinutes: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class) val guardAssetReturnEnabled: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class) val guardLeavePolicyVisible: Boolean? = null,
)

/**
 * What "Save" posts to `setting/add-update-setting` (Flutter `UpdateAttendanceSettingRequest`):
 * every number, a zero where the form holds none.
 *
 * @property minutes the minute values by their request key.
 * @property applyTo 1 applies a changed asset return switch to every employee, 0 to new ones only.
 */
data class CommonSettingsDraft(
    val minutes: Map<String, Int>,
    val days: Int,
    val applyTo: Int,
    val guardAssetReturnEnabled: Boolean,
    val guardLeavePolicyVisible: Boolean,
) {
    internal fun body(): JsonObject = buildJsonObject {
        put("type", 1)
        put("days", days)
        put("applyTo", applyTo)
        put("guardAssetReturnEnabled", guardAssetReturnEnabled)
        put("guardLeavePolicyVisible", guardLeavePolicyVisible)
        minutes.forEach { (key, value) -> put(key, value) }
    }
}

/** The selfie reminder numbers of the company, or of one site that overrides them. */
@Serializable
data class SelfieReminderValues(
    @SerialName("selfieReminderEnabled")
    @Serializable(with = LenientBooleanSerializer::class)
    val enabled: Boolean? = null,
    @SerialName("selfieReminderCount")
    @Serializable(with = LenientIntSerializer::class)
    val reminderCount: Int? = null,
    @SerialName("selfieActionTimeoutMinutes")
    @Serializable(with = LenientIntSerializer::class)
    val actionTimeoutMinutes: Int? = null,
    @SerialName("selfieWarningUploadMinutes")
    @Serializable(with = LenientIntSerializer::class)
    val warningUploadMinutes: Int? = null,
    @SerialName("selfieReminderResendCooldownMinutes")
    @Serializable(with = LenientIntSerializer::class)
    val resendCooldownMinutes: Int? = null,
) {
    val isEnabled: Boolean
        get() = enabled == true

    /** The members as the request names them; a number the form does not hold is left out. */
    internal fun putInto(body: JsonObjectBuilder) {
        body.put("selfieReminderEnabled", isEnabled)
        reminderCount?.let { body.put("selfieReminderCount", it) }
        actionTimeoutMinutes?.let { body.put("selfieActionTimeoutMinutes", it) }
        warningUploadMinutes?.let { body.put("selfieWarningUploadMinutes", it) }
        resendCooldownMinutes?.let { body.put("selfieReminderResendCooldownMinutes", it) }
    }
}

/** One site's own selfie reminder numbers, flat beside its `siteId` as the server sends them. */
@Serializable
data class SelfieReminderSiteOverride(
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    @SerialName("selfieReminderEnabled")
    @Serializable(with = LenientBooleanSerializer::class)
    val enabled: Boolean? = null,
    @SerialName("selfieReminderCount")
    @Serializable(with = LenientIntSerializer::class)
    val reminderCount: Int? = null,
    @SerialName("selfieActionTimeoutMinutes")
    @Serializable(with = LenientIntSerializer::class)
    val actionTimeoutMinutes: Int? = null,
    @SerialName("selfieWarningUploadMinutes")
    @Serializable(with = LenientIntSerializer::class)
    val warningUploadMinutes: Int? = null,
    @SerialName("selfieReminderResendCooldownMinutes")
    @Serializable(with = LenientIntSerializer::class)
    val resendCooldownMinutes: Int? = null,
) {
    val values: SelfieReminderValues
        get() = SelfieReminderValues(enabled, reminderCount, actionTimeoutMinutes, warningUploadMinutes, resendCooldownMinutes)

    companion object {
        fun of(siteId: String, values: SelfieReminderValues) = SelfieReminderSiteOverride(
            siteId = siteId,
            enabled = values.isEnabled,
            reminderCount = values.reminderCount,
            actionTimeoutMinutes = values.actionTimeoutMinutes,
            warningUploadMinutes = values.warningUploadMinutes,
            resendCooldownMinutes = values.resendCooldownMinutes,
        )
    }
}

/**
 * The company's selfie reminder settings and the sites that override them
 * (`GET setting/selfie-reminder`).
 */
@Serializable
data class SelfieReminderConfiguration(
    @SerialName("companyDefaults")
    @Serializable(with = SelfieValuesSerializer::class)
    val company: SelfieReminderValues? = null,
    @Serializable(with = SiteOverrideListSerializer::class)
    val siteOverrides: List<SelfieReminderSiteOverride> = emptyList(),
) {
    val companyValues: SelfieReminderValues
        get() = company ?: SelfieReminderValues()

    /** The overrides with a site, which are the only ones the screen can show. */
    val sites: List<SelfieReminderSiteOverride>
        get() = siteOverrides.filter { !it.siteId.isNullOrEmpty() }

    /**
     * What "Save" puts to `setting/selfie-reminder`: the company's numbers at the top level and
     * the overrides beside them, left out when there are none.
     */
    internal fun body(): JsonObject = buildJsonObject {
        companyValues.putInto(this)
        if (sites.isNotEmpty()) {
            putJsonArray("siteOverrides") {
                sites.forEach { site ->
                    addJsonObject {
                        put("siteId", site.siteId)
                        site.values.putInto(this)
                    }
                }
            }
        }
    }
}

internal object SelfieValuesSerializer : LenientObjectSerializer<SelfieReminderValues>({ SelfieReminderValues.serializer() })

internal object SiteOverrideListSerializer : LenientObjectListSerializer<SelfieReminderSiteOverride>({ SelfieReminderSiteOverride.serializer() })
