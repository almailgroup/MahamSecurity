package solutions.maham.core.sitesupervisor

import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.employee.EMPLOYEE_DOCUMENT_TYPE
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeDetailsRules
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeeFormValues
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.time.dayAt

/**
 * Everything the site supervisor form holds: the fields a supervisor shares with an employee,
 * in [person], and the sites they look after. Of [person], the employee type, the single site
 * and the asset return are not used; its employee number is the "Site Supervisor ID".
 */
data class SiteSupervisorFormValues(val person: EmployeeFormValues = EmployeeFormValues(), val siteIds: Set<String> = emptySet()) {

    /** Whether the field's rule fails. The supervisor ID may stay empty, also on a change: the server keeps or makes one. */
    fun failure(field: EmployeeFormField, isEditing: Boolean): EmployeeFieldError? = when (field) {
        EmployeeFormField.EMPLOYEE_NUMBER -> EmployeeRules.employeeNumberError(person.employeeNumber, isRequired = false)
        else -> person.failure(field, isEditing)
    }

    /**
     * The sites that are sent: those of [siteIds] the checklist offers
     * ([SiteSupervisorFormRules.offeredSites]), switched-off sites the supervisor keeps included.
     */
    fun chosenSites(offeredSiteIds: Set<String>): List<String> = siteIds.filter { it in offeredSiteIds }.sorted()

    /** The required choices not made yet; the sites count as one, [EmployeeChoice.SITE], until an offered one is ticked. */
    fun missingChoices(offeredSiteIds: Set<String>): Set<EmployeeChoice> = buildSet {
        if (chosenSites(offeredSiteIds).isEmpty()) add(EmployeeChoice.SITE)
        addAll(person.missingPersonChoices())
    }

    /**
     * Every rule passes and every required choice is made, at least one offered site among
     * them. A new supervisor is offered active sites only, so needs one of those.
     */
    fun isValid(isEditing: Boolean, offeredSiteIds: Set<String>): Boolean =
        EmployeeFormField.entries.all { failure(it, isEditing) == null } &&
            !person.needsMobileOrEmail && !person.needsCivilIdOrPassport &&
            person.gender != null && person.dateOfBirth != null && person.joinDate != null &&
            person.permanent.isComplete && person.nationalityId != null && person.leavePolicyId != null &&
            chosenSites(offeredSiteIds).isNotEmpty()

    /**
     * The request, with the files and the picture already stored. A country picked by name
     * only is found in [countries].
     *
     * @param photoPath the picture stored just now; null keeps the stored one.
     */
    fun draft(
        isEditing: Boolean,
        offeredSiteIds: Set<String>,
        countries: List<Nationality>,
        documents: List<FileBody>,
        photoPath: String?,
        removedDocumentIds: List<String>,
    ): SiteSupervisorDraft {
        val values = person
        val permanent = values.permanent
        val present = values.presentAddress
        val permanentStateId = permanent.resolvedStateId
        val permanentCityId = permanent.resolvedCityId
        return SiteSupervisorDraft(
            name = values.name.trim(),
            email = values.email.trim(),
            mobile = values.mobile.formatted,
            password = if (isEditing) null else values.password,
            supervisorNumber = values.employeeNumber.trim(),
            gender = values.gender ?: Gender.MALE,
            dateOfBirth = values.dateOfBirth,
            height = values.height.trim(),
            weight = values.weight.trim(),
            joinDate = values.joinDate,
            address = permanent.line.trim(),
            country = permanent.countryName.trim(),
            state = if (permanentStateId == null) "" else permanent.stateName.trim(),
            city = if (permanentCityId == null) "" else permanent.cityName.trim(),
            countryId = permanent.countryId ?: countryIdOf(permanent.countryName, countries).orEmpty(),
            stateId = permanentStateId.orEmpty(),
            cityId = permanentCityId.orEmpty(),
            notes = values.notes.trim(),
            profileImage = photoPath,
            nationalityId = values.nationalityId.orEmpty(),
            civilId = values.civilId.trim(),
            civilIdExpiry = values.civilIdExpiry,
            passportNumber = values.passportNumber.trim(),
            passportExpiry = values.passportExpiry,
            drivingLicence = values.drivingLicence.trim(),
            drivingLicenceExpiry = values.drivingLicenceExpiry,
            presentLine = present.line.trim(),
            presentCountry = present.countryName.trim(),
            presentState = present.stateName.trim(),
            presentCity = present.cityName.trim(),
            presentCountryId = present.countryId ?: countryIdOf(present.countryName, countries),
            presentStateId = present.resolvedStateId,
            presentCityId = present.resolvedCityId,
            sameAsPermanent = values.sameAsPermanent,
            qualification = values.qualification.trim(),
            experience = values.experience.trim().toIntOrNull(),
            siteIds = chosenSites(offeredSiteIds),
            leavePolicyId = values.leavePolicyId.orEmpty(),
            weekOffDays = values.weekOffDays.sorted(),
            newDocuments = documents,
            removedDocumentIds = removedDocumentIds,
        )
    }

    private fun countryIdOf(name: String, countries: List<Nationality>): String? {
        val wanted = name.trim().lowercase()
        if (wanted.isEmpty()) return null
        return countries.firstOrNull { it.name?.trim()?.lowercase() == wanted }?.id
    }
}

/**
 * The form of a supervisor being changed, as it opens.
 *
 * @property assignedSiteIds the sites the supervisor has, switched-off ones included; all of
 *   them start ticked.
 */
data class SiteSupervisorFormRecord(
    val values: SiteSupervisorFormValues,
    val assignedSiteIds: Set<String>,
    val documents: List<AttachedFile>,
    val photoPath: String?,
    val leavePolicy: LeavePolicyOption?,
)

object SiteSupervisorFormRules {

    /**
     * The form of [supervisor]. A site switched off after it was given to the supervisor stays
     * ticked: the server takes it back on a change (`areAssignableCompanySites`).
     */
    fun record(supervisor: SiteSupervisor, zone: ZoneId): SiteSupervisorFormRecord {
        val profile = supervisor.profile
        val permanent = EmployeeAddress(
            line = supervisor.address?.fullAddress.orEmpty(),
            countryId = supervisor.countryId.filled(),
            countryName = supervisor.address?.country.filled() ?: supervisor.permanentLocation?.country.orEmpty(),
            stateId = supervisor.stateId.filled(),
            stateName = supervisor.address?.state.filled() ?: supervisor.permanentLocation?.state.orEmpty(),
            cityId = supervisor.cityId.filled(),
            cityName = supervisor.address?.city.filled() ?: supervisor.permanentLocation?.city.orEmpty(),
        )
        val storedPresent = profile?.presentAddress
        val present = EmployeeAddress(
            line = storedPresent?.fullAddress.orEmpty(),
            countryId = profile?.presentAddressCountryId.filled(),
            countryName = storedPresent?.country.filled() ?: supervisor.presentLocation?.country.orEmpty(),
            stateId = profile?.presentAddressStateId.filled(),
            stateName = storedPresent?.state.filled() ?: supervisor.presentLocation?.state.orEmpty(),
            cityId = profile?.presentAddressCityId.filled(),
            cityName = storedPresent?.city.filled() ?: supervisor.presentLocation?.city.orEmpty(),
        )
        val person = EmployeeFormValues(
            name = supervisor.name.orEmpty(),
            email = supervisor.email.orEmpty(),
            mobile = ProfilePhone.parse(supervisor.mobile),
            gender = Gender.of(profile?.gender),
            dateOfBirth = profile?.dateOfBirth?.dayAt(zone),
            height = profile?.height.orEmpty(),
            weight = profile?.weight.orEmpty(),
            joinDate = (profile?.joinDate ?: supervisor.joinDate)?.dayAt(zone),
            employeeNumber = supervisor.number.orEmpty(),
            permanent = permanent,
            present = present,
            sameAsPermanent = profile?.isPresentSameAsPermanent ?: permanent.isSameAddress(present),
            nationalityId = profile?.nationality.filled(),
            civilId = profile?.civilId.orEmpty(),
            civilIdExpiry = profile?.civilIdExpiryDate?.dayAt(zone),
            passportNumber = profile?.passportNumber.orEmpty().uppercase(),
            passportExpiry = profile?.passportExpiryDate?.dayAt(zone),
            drivingLicence = profile?.drivingLicence.orEmpty().uppercase(),
            drivingLicenceExpiry = profile?.drivingLicenceExpiryDate?.dayAt(zone),
            qualification = profile?.qualification.orEmpty(),
            experience = profile?.experience?.toString().orEmpty(),
            leavePolicyId = supervisor.leavePolicyId,
            weekOffDays = EmployeeDetailsRules.weekOffDays(profile?.weekOffDays.orEmpty()).toSet(),
            notes = profile?.notes.orEmpty(),
        )
        val assigned = supervisor.sites.mapNotNull { it.id.filled() }.toSet()
        return SiteSupervisorFormRecord(
            values = SiteSupervisorFormValues(person = person, siteIds = assigned),
            assignedSiteIds = assigned,
            documents = supervisor.documents,
            photoPath = supervisor.profileImage.filled(),
            leavePolicy = supervisor.leavePolicy?.takeIf { it.id.filled() != null },
        )
    }

    /**
     * The site checklist: every active site of [sites], and the switched-off ones the
     * supervisor already has ([assignedSiteIds]). The server never takes a switched-off site as
     * a new one, so a new supervisor is offered active sites only. [sites] holds every site the
     * company has not deleted, so an assigned site missing from it is not offered.
     */
    fun offeredSites(sites: List<EmployeeSite>, assignedSiteIds: Set<String>): List<EmployeeSite> =
        sites.filter { site -> site.id.filled()?.let { id -> site.isActiveSite || id in assignedSiteIds } == true }

    /**
     * Whether a tap may tick or clear [site]. A switched-off site can only be let go: once
     * cleared, the server would take it as a new site, so it cannot be ticked again while off.
     */
    fun canToggleSite(site: EmployeeSite, isChosen: Boolean, assignedSiteIds: Set<String>): Boolean {
        val id = site.id.filled() ?: return false
        return site.isActiveSite || (isChosen && id in assignedSiteIds)
    }

    /** The site leave policies, with the supervisor's own one added when the list lacks it. */
    fun policyChoices(policies: List<LeavePolicyOption>, assigned: LeavePolicyOption?): List<LeavePolicyOption> {
        if (assigned == null) return policies
        val id = assigned.id.filled() ?: return policies
        return if (policies.any { it.id == id }) policies else listOf(assigned) + policies
    }

    /** The banner asks for a site leave policy only, once the policies were read. */
    fun missingPrerequisites(policies: List<LeavePolicyOption>): List<EmployeePrerequisite> =
        if (policies.isEmpty()) listOf(EmployeePrerequisite.ADD_LEAVE_POLICY) else emptyList()
}

/**
 * The add and edit request of a site supervisor (`POST site-supervisor/add`,
 * `PUT site-supervisor/update`), in the Flutter form's members.
 *
 * @property password sent for a new supervisor only.
 * @property supervisorNumber sent when filled; without one the server makes one, or keeps the old.
 * @property profileImage the picture stored just now; left out otherwise, which keeps the stored one.
 */
data class SiteSupervisorDraft(
    val name: String = "",
    val email: String = "",
    val mobile: String = "",
    val password: String? = null,
    val supervisorNumber: String = "",
    val gender: Gender = Gender.MALE,
    val dateOfBirth: LocalDate? = null,
    val height: String = "",
    val weight: String = "",
    val joinDate: LocalDate? = null,
    val address: String = "",
    val country: String = "",
    val state: String = "",
    val city: String = "",
    val countryId: String = "",
    val stateId: String = "",
    val cityId: String = "",
    val notes: String = "",
    val profileImage: String? = null,
    val nationalityId: String = "",
    val civilId: String = "",
    val civilIdExpiry: LocalDate? = null,
    val passportNumber: String = "",
    val passportExpiry: LocalDate? = null,
    val drivingLicence: String = "",
    val drivingLicenceExpiry: LocalDate? = null,
    val presentLine: String = "",
    val presentCountry: String = "",
    val presentState: String = "",
    val presentCity: String = "",
    val presentCountryId: String? = null,
    val presentStateId: String? = null,
    val presentCityId: String? = null,
    val sameAsPermanent: Boolean = false,
    val qualification: String = "",
    val experience: Int? = null,
    val siteIds: List<String> = emptyList(),
    val leavePolicyId: String = "",
    val weekOffDays: List<Int> = emptyList(),
    val newDocuments: List<FileBody> = emptyList(),
    val removedDocumentIds: List<String> = emptyList(),
) {
    /** The body of the request; [supervisorId] makes it a change. An identity left empty goes as null, which clears it. */
    fun body(supervisorId: String?): JsonObject = buildJsonObject {
        if (supervisorId != null) put("siteSupervisorId", supervisorId)
        put("name", name)
        put("email", email)
        put("mobile", mobile)
        if (supervisorId == null && password != null) put("password", password)
        if (supervisorNumber.isNotEmpty()) put("supervisorNumber", supervisorNumber)
        put("gender", gender.value)
        put("dateOfBirth", dateOfBirth?.toString().orEmpty())
        if (height.isNotEmpty()) put("height", height)
        if (weight.isNotEmpty()) put("weight", weight)
        put("joinDate", joinDate?.toString().orEmpty())
        put("address", address)
        put("city", city)
        put("state", state)
        put("country", country)
        put("countryId", countryId)
        put("stateId", stateId)
        put("cityId", cityId)
        if (notes.isNotEmpty()) put("notes", notes)
        profileImage?.let { put("profileImage", it) }
        put("nationality", nationalityId)
        putIdentity("civilId", civilId, "civilIdExpiryDate", civilIdExpiry)
        putIdentity("passportNumber", passportNumber, "passportExpiryDate", passportExpiry)
        putIdentity("drivingLicence", drivingLicence, "drivingLicenceExpiryDate", drivingLicenceExpiry)
        put(
            "presentAddress",
            buildJsonObject {
                put("fullAddress", presentLine)
                put("country", presentCountry)
                put("state", presentState)
                put("city", presentCity)
            },
        )
        put("presentAddressCountryId", presentCountryId?.ifEmpty { null })
        put("presentAddressStateId", presentStateId?.ifEmpty { null })
        put("presentAddressCityId", presentCityId?.ifEmpty { null })
        put("isPresentSameAsPermanent", sameAsPermanent)
        put("qualification", qualification.ifEmpty { null })
        put("experience", experience)
        put("siteManagementIds", JsonArray(siteIds.map(::JsonPrimitive)))
        put("leavePolicyId", leavePolicyId)
        put("weekOffDays", JsonArray(weekOffDays.map(::JsonPrimitive)))
        put(
            "siteSupervisorDocument",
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
        if (supervisorId != null) put("removeDocument", JsonArray(removedDocumentIds.map(::JsonPrimitive)))
    }

    private fun JsonObjectBuilder.putIdentity(numberKey: String, number: String, expiryKey: String, expiry: LocalDate?) {
        if (number.isEmpty()) {
            put(numberKey, JsonNull)
            put(expiryKey, JsonNull)
        } else {
            put(numberKey, number)
            put(expiryKey, expiry?.toString())
        }
    }
}
