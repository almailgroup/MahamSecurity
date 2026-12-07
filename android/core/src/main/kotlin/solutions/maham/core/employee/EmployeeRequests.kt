package solutions.maham.core.employee

import java.time.LocalDate
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.model.FileBody
import solutions.maham.core.profile.Gender

/**
 * The file type of employee documents, as the Flutter form names them. They are stored in the
 * same `document` folder as task files.
 */
const val EMPLOYEE_DOCUMENT_TYPE = "document"

/** The storage folder of employee pictures. */
const val EMPLOYEE_PHOTO_FOLDER = "profile"

/**
 * What the employee list is asked for.
 *
 * @property isActive 1 active only, 2 inactive only, null both.
 * @property expiredOnly only employees with an expired document.
 */
data class EmployeeQuery(
    val search: String? = null,
    val isActive: Int? = null,
    val siteId: String? = null,
    val employeeTypeId: String? = null,
    val expiredOnly: Boolean = false,
)

/**
 * The present address of the form; ids are null when the place was not picked from a list.
 */
data class EmployeePresentAddress(
    val fullAddress: String = "",
    val country: String = "",
    val state: String = "",
    val city: String = "",
    val countryId: String = "",
    val stateId: String? = null,
    val cityId: String? = null,
)

/**
 * The add and edit request of an employee (`POST gaurd/add-guard`, `PUT gaurd/update-guard`).
 *
 * @property password sent for a new employee only.
 * @property employeeNumber sent when filled; the Flutter form never sent one for a new employee.
 * @property newDocuments the files stored just now; [removedDocumentIds] the stored files taken out.
 */
data class EmployeeDraft(
    val name: String = "",
    val email: String = "",
    val mobile: String = "",
    val password: String? = null,
    val gender: Gender = Gender.MALE,
    val dateOfBirth: LocalDate? = null,
    val height: String = "",
    val weight: String = "",
    val employeeTypeId: String = "",
    val joinDate: LocalDate? = null,
    val employeeNumber: String? = null,
    val address: String = "",
    val country: String = "",
    val state: String? = null,
    val city: String? = null,
    val countryId: String = "",
    val stateId: String? = null,
    val cityId: String? = null,
    val presentAddress: EmployeePresentAddress = EmployeePresentAddress(),
    val nationalityId: String = "",
    val civilId: String? = null,
    val civilIdExpiry: LocalDate? = null,
    val passportNumber: String? = null,
    val passportExpiry: LocalDate? = null,
    val drivingLicence: String? = null,
    val drivingLicenceExpiry: LocalDate? = null,
    val qualification: String? = null,
    val experience: Int? = null,
    val siteId: String = "",
    val leavePolicyId: String = "",
    val weekOffDays: List<Int> = emptyList(),
    val assetReturnEnabled: Boolean = false,
    val notes: String = "",
    val profileImage: String? = null,
    val newDocuments: List<FileBody> = emptyList(),
    val removedDocumentIds: List<String> = emptyList(),
) {

    /**
     * The body of the request; [employeeId] makes it a change. A change sends null for a civil
     * ID, a passport or a driving licence that was cleared, so that the server forgets it.
     */
    fun body(employeeId: String?): JsonObject = buildJsonObject {
        val isUpdate = employeeId != null
        put("name", name)
        put("email", email)
        put("mobile", mobile)
        put("gender", gender.value)
        put("dateOfBirth", dateOfBirth?.toString().orEmpty())
        put("height", height)
        put("weight", weight)
        put("guardType", employeeTypeId)
        put("joinDate", joinDate?.toString().orEmpty())
        put("address", address)
        put("country", country)
        put("countryId", countryId)
        put("nationality", nationalityId)
        put("siteManagementId", siteId)
        put("leavePolicyId", leavePolicyId)
        put("weekOffDays", JsonArray(weekOffDays.map(::JsonPrimitive)))
        put("assetReturnEnabled", assetReturnEnabled)
        put("notes", notes)
        put(
            "presentAddress",
            buildJsonObject {
                put("fullAddress", presentAddress.fullAddress)
                put("country", presentAddress.country)
                put("state", presentAddress.state)
                put("city", presentAddress.city)
            },
        )
        put("presentAddressCountryId", presentAddress.countryId)
        if (employeeId != null) {
            put("guardId", employeeId)
        } else if (password != null) {
            put("password", password)
        }
        putFilled("guardNumber", employeeNumber)
        putFilled("state", state)
        putFilled("city", city)
        putFilled("stateId", stateId)
        putFilled("cityId", cityId)
        putFilled("presentAddressStateId", presentAddress.stateId)
        putFilled("presentAddressCityId", presentAddress.cityId)
        putFilled("qualification", qualification)
        experience?.let { put("experience", it) }
        putFilled("profileImage", profileImage)
        putIdentity("civilId", civilId, "civilIdExpiryDate", civilIdExpiry, isUpdate)
        putIdentity("passportNumber", passportNumber, "passportExpiryDate", passportExpiry, isUpdate)
        putIdentity("drivingLicence", drivingLicence, "drivingLicenceExpiryDate", drivingLicenceExpiry, isUpdate)
        if (newDocuments.isNotEmpty()) {
            put(
                "guardDocument",
                JsonArray(
                    newDocuments.map { file ->
                        buildJsonObject {
                            put("path", file.path)
                            put("fileUrl", file.fileUrl)
                            put("name", file.name)
                            put("size", file.size)
                            put("type", file.type ?: EMPLOYEE_DOCUMENT_TYPE)
                        }
                    },
                ),
            )
        }
        if (isUpdate && removedDocumentIds.isNotEmpty()) {
            put("removeDocument", JsonArray(removedDocumentIds.map(::JsonPrimitive)))
        }
    }

    private fun JsonObjectBuilder.putFilled(key: String, value: String?) {
        if (!value.isNullOrEmpty()) put(key, value)
    }

    private fun JsonObjectBuilder.putIdentity(numberKey: String, number: String?, expiryKey: String, expiry: LocalDate?, clears: Boolean) {
        if (!number.isNullOrEmpty()) {
            put(numberKey, number)
            expiry?.let { put(expiryKey, it.toString()) }
        } else if (clears) {
            put(numberKey, JsonNull)
            put(expiryKey, JsonNull)
        }
    }
}

/** A balance of the new leave policy as the company set it before confirming the change. */
data class LeaveBalanceOverride(val leaveCode: String, val allocatedDays: Double) {

    // Whole days go as integers, as the iOS app sends them.
    fun toJson(): JsonObject = buildJsonObject {
        put("leaveCode", leaveCode)
        if (allocatedDays % 1.0 == 0.0) put("allocatedDays", allocatedDays.toLong()) else put("allocatedDays", allocatedDays)
    }
}
