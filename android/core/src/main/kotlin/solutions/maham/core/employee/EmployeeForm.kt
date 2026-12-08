package solutions.maham.core.employee

import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.abs
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.profile.ProfileRules
import solutions.maham.core.time.dayAt

/** The fields of the employee form that can show a message. */
enum class EmployeeFormField {
    NAME, EMAIL, MOBILE, PASSWORD, HEIGHT, WEIGHT, ADDRESS, EMPLOYEE_NUMBER,
    PASSPORT_NUMBER, PASSPORT_EXPIRY, CIVIL_ID, CIVIL_ID_EXPIRY, DRIVING_LICENCE,
    QUALIFICATION, EXPERIENCE, NOTES,
}

enum class EmployeeAddressKind { PERMANENT, PRESENT }

/**
 * A required choice of the employee and site supervisor forms, made in a picker rather than
 * typed, so it has no rule of its own: it is only missing.
 */
enum class EmployeeChoice { EMPLOYEE_TYPE, GENDER, BIRTH_DATE, JOIN_DATE, NATIONALITY, SITE, LEAVE_POLICY, COUNTRY, STATE, CITY }

/**
 * One address of the employee form: the line, and the country, state and city chosen from the
 * server's lists. The names are what the record and the request carry; the ids are resolved
 * against the lists.
 *
 * @property states the chosen country's states; null until they were read.
 * @property cities the chosen state's cities; null until they were read.
 */
data class EmployeeAddress(
    val line: String = "",
    val countryId: String? = null,
    val countryName: String = "",
    val stateId: String? = null,
    val stateName: String = "",
    val cityId: String? = null,
    val cityName: String = "",
    val states: List<PlaceOption>? = null,
    val cities: List<PlaceOption>? = null,
) {
    /** The chosen country has no states, so it has no cities either. */
    val hasNoStates: Boolean
        get() = states?.isEmpty() == true

    val hasNoCities: Boolean
        get() = hasNoStates || cities?.isEmpty() == true

    val hasCountry: Boolean
        get() = countryId != null || countryName.isNotEmpty()

    /** The country is chosen, and so are a state and a city wherever the lists have any. */
    val isComplete: Boolean
        get() = hasCountry && (stateName.isNotEmpty() || hasNoStates) && (cityName.isNotEmpty() || hasNoCities)

    /**
     * What keeps the address from being [isComplete]: the country, else the state, else the
     * city. A state or city is asked for only once the list above it was chosen, as only then
     * can it be picked.
     */
    val missingPlace: EmployeeChoice?
        get() = when {
            !hasCountry -> EmployeeChoice.COUNTRY
            stateName.isEmpty() && !hasNoStates -> EmployeeChoice.STATE
            cityName.isEmpty() && !hasNoCities -> EmployeeChoice.CITY
            else -> null
        }

    /** The state may be picked once the country's states are known and there are some. */
    val canChooseState: Boolean
        get() = countryId != null && !states.isNullOrEmpty()

    val canChooseCity: Boolean
        get() = stateName.isNotEmpty() && !cities.isNullOrEmpty()

    /** The state's id when the state is one of the country's. */
    val resolvedStateId: String?
        get() = resolve(stateId, stateName, states)

    val resolvedCityId: String?
        get() = resolve(cityId, cityName, cities)

    /** A new country: its states are read again, and the state and city are cleared. */
    fun withCountry(id: String, name: String) = EmployeeAddress(line = line, countryId = id, countryName = name)

    fun withState(id: String, name: String) = copy(stateId = id, stateName = name, cityId = null, cityName = "", cities = null)

    fun withCity(id: String, name: String) = copy(cityId = id, cityName = name)

    /** The same address, as the "Same as permanent address" switch compares them. */
    fun isSameAddress(other: EmployeeAddress): Boolean {
        val trimmed = line.trim()
        return trimmed.isNotEmpty() && names() == other.names()
    }

    /** What the user sees of the address, to tell whether it changed. */
    internal fun names(): List<String> = listOf(line, countryName, stateName, cityName).map(String::trim)

    companion object {
        /**
         * The id a name stands for: the stored id while the list is not read, else the list's
         * entry with that id or, failing that, with that name.
         */
        fun resolve(id: String?, name: String, list: List<PlaceOption>?): String? {
            if (list == null) return id
            if (id != null && list.any { it.id == id }) return id
            val wanted = name.trim().lowercase()
            if (wanted.isEmpty()) return null
            return list.firstOrNull { it.name?.trim()?.lowercase() == wanted }?.id
        }
    }
}

/** What the company must add or fix before the form can be saved (Flutter `_missingPrerequisiteItems`). */
enum class EmployeePrerequisite { ADD_EMPLOYEE_TYPE, ADD_LEAVE_POLICY, ADD_SITE, INACTIVE_SITE }

/**
 * Everything the employee form holds. The screen keeps the typed values in its text fields and
 * the chosen ones here; dates are calendar days in the company's time zone.
 *
 * @property present the present address as typed; [presentAddress] reads it with the switch.
 * @property sameAsPermanent "Same as permanent address".
 */
data class EmployeeFormValues(
    val name: String = "",
    val email: String = "",
    val mobile: ProfilePhone = ProfilePhone(),
    val password: String = "",
    val gender: Gender? = null,
    val dateOfBirth: LocalDate? = null,
    val height: String = "",
    val weight: String = "",
    val employeeTypeId: String? = null,
    val joinDate: LocalDate? = null,
    val employeeNumber: String = "",
    val permanent: EmployeeAddress = EmployeeAddress(),
    val present: EmployeeAddress = EmployeeAddress(),
    val sameAsPermanent: Boolean = false,
    val nationalityId: String? = null,
    val civilId: String = "",
    val civilIdExpiry: LocalDate? = null,
    val passportNumber: String = "",
    val passportExpiry: LocalDate? = null,
    val drivingLicence: String = "",
    val drivingLicenceExpiry: LocalDate? = null,
    val qualification: String = "",
    val experience: String = "",
    val siteId: String? = null,
    val leavePolicyId: String? = null,
    val weekOffDays: Set<Int> = emptySet(),
    val assetReturnEnabled: Boolean = false,
    val notes: String = "",
) {
    /** The present address; the permanent one while "Same as permanent address" is on. */
    val presentAddress: EmployeeAddress
        get() = if (sameAsPermanent) permanent else present

    /** Whether the field's rule fails, whether or not its message shows yet. */
    fun failure(field: EmployeeFormField, isEditing: Boolean): EmployeeFieldError? = when (field) {
        EmployeeFormField.NAME -> EmployeeRules.nameError(name)
        EmployeeFormField.EMAIL -> EmployeeRules.emailError(email)
        EmployeeFormField.MOBILE -> EmployeeRules.mobileError(mobile)
        EmployeeFormField.PASSWORD -> if (isEditing) null else EmployeeRules.passwordError(password)?.let(EmployeeFieldError::Password)
        EmployeeFormField.HEIGHT -> profile(ProfileRules.heightError(height))
        EmployeeFormField.WEIGHT -> profile(ProfileRules.weightError(weight))
        EmployeeFormField.ADDRESS -> EmployeeRules.addressError(permanent.line)
        EmployeeFormField.EMPLOYEE_NUMBER -> EmployeeRules.employeeNumberError(employeeNumber, isRequired = isEditing)
        EmployeeFormField.PASSPORT_NUMBER -> profile(ProfileRules.passportError(passportNumber))
        EmployeeFormField.PASSPORT_EXPIRY ->
            EmployeeRules.expiryRequired(passportNumber, passportExpiry, ProfileFieldError.PASSPORT_EXPIRY_REQUIRED)
        EmployeeFormField.CIVIL_ID -> profile(ProfileRules.civilIdError(civilId))
        EmployeeFormField.CIVIL_ID_EXPIRY ->
            EmployeeRules.expiryRequired(civilId, civilIdExpiry, ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED)
        EmployeeFormField.DRIVING_LICENCE -> profile(ProfileRules.drivingLicenceError(drivingLicence))
        EmployeeFormField.QUALIFICATION -> profile(ProfileRules.qualificationError(qualification))
        EmployeeFormField.EXPERIENCE -> profile(ProfileRules.experienceError(experience))
        EmployeeFormField.NOTES -> EmployeeRules.notesError(notes)
    }

    /** "Please enter either a mobile number or an email address." */
    val needsMobileOrEmail: Boolean
        get() = email.isBlank() && mobile.number.isEmpty()

    /** "Please enter either a Civil ID or a Passport Number." */
    val needsCivilIdOrPassport: Boolean
        get() {
            val civilIdValid = civilId.isNotEmpty() && ProfileRules.civilIdError(civilId) == null
            val passportValid = passportNumber.isNotEmpty() && ProfileRules.passportError(passportNumber) == null
            return !(civilIdValid || passportValid)
        }

    /** The required choices of an employee not made yet, the address's first missing place among them. */
    fun missingChoices(): Set<EmployeeChoice> = buildSet {
        if (employeeTypeId == null) add(EmployeeChoice.EMPLOYEE_TYPE)
        if (siteId.isNullOrEmpty()) add(EmployeeChoice.SITE)
        addAll(missingPersonChoices())
    }

    /** The required choices an employee shares with a site supervisor, not made yet. */
    fun missingPersonChoices(): Set<EmployeeChoice> = buildSet {
        if (gender == null) add(EmployeeChoice.GENDER)
        if (dateOfBirth == null) add(EmployeeChoice.BIRTH_DATE)
        if (joinDate == null) add(EmployeeChoice.JOIN_DATE)
        if (nationalityId == null) add(EmployeeChoice.NATIONALITY)
        if (leavePolicyId == null) add(EmployeeChoice.LEAVE_POLICY)
        permanent.missingPlace?.let(::add)
    }

    /** Every rule passes and every required choice is made. */
    fun isValid(isEditing: Boolean): Boolean =
        EmployeeFormField.entries.all { failure(it, isEditing) == null } &&
            !needsMobileOrEmail && !needsCivilIdOrPassport &&
            employeeTypeId != null && gender != null && dateOfBirth != null && joinDate != null &&
            permanent.isComplete && nationalityId != null && leavePolicyId != null && !siteId.isNullOrEmpty()

    /**
     * What the user can change, trimmed as it is sent, to tell whether a change changes anything
     * (Flutter `isGuardDataEdited`). Unlike the iOS app, the site counts: an employee without a
     * site may be given one.
     */
    fun comparable(): List<Any?> = listOf(
        name.trim(), email.trim(), mobile.formatted, employeeTypeId, gender, dateOfBirth, height, weight, joinDate,
        employeeNumber.trim(), notes.trim(), permanent.names(), presentAddress.names(), nationalityId,
        civilId, civilIdExpiry, passportNumber, passportExpiry, drivingLicence.trim(), drivingLicenceExpiry,
        qualification.trim(), experience, siteId, leavePolicyId, weekOffDays, assetReturnEnabled,
    )

    /**
     * The request, with the files and the picture already stored. A country or a present
     * country picked by name only is found in [countries]; a state or city goes by name only
     * when it is one of the lists'.
     */
    fun draft(
        isEditing: Boolean,
        countries: List<Nationality>,
        documents: List<FileBody>,
        photoPath: String?,
        removedDocumentIds: List<String>,
    ): EmployeeDraft {
        val present = presentAddress
        val permanentStateId = permanent.resolvedStateId
        val permanentCityId = permanent.resolvedCityId
        val number = employeeNumber.trim()
        val licence = drivingLicence.trim()
        return EmployeeDraft(
            name = name.trim(),
            email = email.trim(),
            mobile = mobile.formatted,
            password = if (isEditing) null else password,
            gender = gender ?: Gender.MALE,
            dateOfBirth = dateOfBirth,
            height = height,
            weight = weight,
            employeeTypeId = employeeTypeId.orEmpty(),
            joinDate = joinDate,
            employeeNumber = number.ifEmpty { null },
            address = permanent.line.trim(),
            country = permanent.countryName,
            state = if (permanentStateId == null) null else permanent.stateName,
            city = if (permanentCityId == null) null else permanent.cityName,
            countryId = permanent.countryId ?: countryIdOf(permanent.countryName, countries).orEmpty(),
            stateId = permanentStateId,
            cityId = permanentCityId,
            presentAddress = EmployeePresentAddress(
                fullAddress = present.line.trim(),
                country = present.countryName.trim(),
                state = present.stateName.trim(),
                city = present.cityName.trim(),
                countryId = present.countryId ?: countryIdOf(present.countryName, countries).orEmpty(),
                stateId = present.resolvedStateId,
                cityId = present.resolvedCityId,
            ),
            nationalityId = nationalityId.orEmpty(),
            civilId = civilId.ifEmpty { null },
            civilIdExpiry = if (civilId.isEmpty()) null else civilIdExpiry,
            passportNumber = passportNumber.ifEmpty { null },
            passportExpiry = if (passportNumber.isEmpty()) null else passportExpiry,
            drivingLicence = licence.ifEmpty { null },
            drivingLicenceExpiry = if (licence.isEmpty()) null else drivingLicenceExpiry,
            qualification = qualification.trim().ifEmpty { null },
            experience = experience.toIntOrNull(),
            siteId = siteId.orEmpty(),
            leavePolicyId = leavePolicyId.orEmpty(),
            weekOffDays = weekOffDays.sorted(),
            assetReturnEnabled = assetReturnEnabled,
            notes = notes.trim(),
            profileImage = photoPath,
            newDocuments = documents,
            removedDocumentIds = removedDocumentIds,
        )
    }

    private fun profile(error: ProfileFieldError?): EmployeeFieldError? = error?.let(EmployeeFieldError::Profile)

    private fun countryIdOf(name: String, countries: List<Nationality>): String? {
        val wanted = name.trim().lowercase()
        if (wanted.isEmpty()) return null
        return countries.firstOrNull { it.name?.trim()?.lowercase() == wanted }?.id
    }
}

/** The form of an employee being changed, as it opens (Flutter `setData`). */
data class EmployeeFormRecord(
    val values: EmployeeFormValues,
    val typeTitle: String?,
    val documents: List<AttachedFile>,
    val photoPath: String?,
    /** Whether the employee has a site; one without may be given one. */
    val hadSite: Boolean,
)

object EmployeeFormRules {

    /** The genders to choose from, in the Flutter order. */
    val genders: List<Gender> = listOf(Gender.MALE, Gender.FEMALE, Gender.OTHER)

    fun record(employee: Employee, zone: ZoneId): EmployeeFormRecord {
        val details = employee.details
        val permanent = EmployeeAddress(
            line = employee.address?.fullAddress.orEmpty(),
            countryId = employee.countryId.filled(),
            countryName = employee.address?.country.orEmpty(),
            stateId = employee.stateId.filled(),
            stateName = employee.address?.state.orEmpty(),
            cityId = employee.cityId.filled(),
            cityName = employee.address?.city.orEmpty(),
        )
        val storedPresent = details?.presentAddress
        val present = EmployeeAddress(
            line = storedPresent?.fullAddress.orEmpty(),
            countryId = details?.presentAddressCountryId.filled(),
            countryName = storedPresent?.country.orEmpty(),
            stateId = details?.presentAddressStateId.filled(),
            stateName = storedPresent?.state.orEmpty(),
            cityId = details?.presentAddressCityId.filled(),
            cityName = storedPresent?.city.orEmpty(),
        )
        val values = EmployeeFormValues(
            name = employee.name.orEmpty(),
            email = employee.email.orEmpty(),
            mobile = ProfilePhone.parse(employee.mobile),
            gender = Gender.of(details?.gender),
            dateOfBirth = details?.dateOfBirth?.dayAt(zone),
            height = details?.height.orEmpty(),
            weight = details?.weight.orEmpty(),
            employeeTypeId = employee.employeeType?.id.filled() ?: details?.guardType.filled(),
            joinDate = details?.joinDate?.dayAt(zone),
            employeeNumber = details?.guardNumber.orEmpty(),
            permanent = permanent,
            present = present,
            sameAsPermanent = permanent.isSameAddress(present),
            nationalityId = details?.nationality.filled(),
            civilId = details?.civilId.orEmpty(),
            civilIdExpiry = details?.civilIdExpiryDate?.dayAt(zone),
            passportNumber = details?.passportNumber.orEmpty().uppercase(),
            passportExpiry = details?.passportExpiryDate?.dayAt(zone),
            drivingLicence = details?.drivingLicence.orEmpty().uppercase(),
            drivingLicenceExpiry = details?.drivingLicenceExpiryDate?.dayAt(zone),
            qualification = details?.qualification.orEmpty(),
            experience = details?.experience?.toString().orEmpty(),
            siteId = employee.siteId,
            leavePolicyId = employee.leavePolicyId,
            weekOffDays = EmployeeDetailsRules.weekOffDays(details?.weekOffDays.orEmpty()).toSet(),
            assetReturnEnabled = details?.assetReturnEnabled ?: false,
            notes = details?.notes.orEmpty(),
        )
        return EmployeeFormRecord(
            values = values,
            typeTitle = employee.employeeType?.title.filled(),
            documents = employee.documents,
            photoPath = employee.profileImage.filled(),
            hadSite = employee.siteId != null,
        )
    }

    /** Empty until the lists were read; a change does not ask for a type or a policy. */
    fun missingPrerequisites(
        isEditing: Boolean,
        types: List<EmployeeType>,
        policies: List<LeavePolicyOption>,
        sites: List<EmployeeSite>,
        siteId: String?,
    ): List<EmployeePrerequisite> = buildList {
        if (!isEditing) {
            if (types.isEmpty()) add(EmployeePrerequisite.ADD_EMPLOYEE_TYPE)
            if (policies.isEmpty()) add(EmployeePrerequisite.ADD_LEAVE_POLICY)
        }
        val hasInactiveSite = isEditing && !siteId.isNullOrEmpty() && sites.firstOrNull { it.id == siteId }?.isActiveSite != true
        when {
            sites.none { it.isActiveSite } -> add(EmployeePrerequisite.ADD_SITE)
            hasInactiveSite -> add(EmployeePrerequisite.INACTIVE_SITE)
        }
    }

    /** The countries an address is chosen from. */
    fun countryChoices(countries: List<Nationality>): List<Nationality> = countries.filter { it.name.filled() != null && it.id.filled() != null }
}

/** A leave type in the "Current balances" or "Removed from new policy" list. */
data class LeavePolicyBalanceRow(val name: String, val code: String, val taken: Double, val remaining: Double, val allocated: Double)

/** A leave type of the new policy, with the days that can be changed before confirming. */
data class LeavePolicyAllocation(val code: String, val name: String, val isPaid: Boolean?, val days: String)

/**
 * "Change Leave Policy" (Flutter `ChangeLeavePolicyDialog`): the employee's balances now, the
 * days each type of the new policy gives, which can be changed, and the types the new policy
 * drops.
 */
data class LeavePolicyChange(
    val policy: LeavePolicyOption,
    val currentRows: List<LeavePolicyBalanceRow>,
    val allocations: List<LeavePolicyAllocation>,
    val removedRows: List<LeavePolicyBalanceRow>,
) {
    fun withDays(code: String, text: String): LeavePolicyChange =
        copy(allocations = allocations.map { if (it.code == code) it.copy(days = EmployeeRules.daysInput(text)) else it })

    /** The server takes 0 to 365 days. */
    fun exceedsYear(code: String): Boolean {
        val value = allocations.firstOrNull { it.code == code }?.days?.toDoubleOrNull() ?: return false
        return value > EmployeeRules.MAX_ALLOCATED_DAYS
    }

    val isValid: Boolean
        get() = allocations.none { exceedsYear(it.code) }

    /** Each type of the new policy with its days; an empty field is 0, as in the Flutter dialog. */
    fun overrides(): List<LeaveBalanceOverride> = allocations.map { LeaveBalanceOverride(it.code, it.days.toDoubleOrNull() ?: 0.0) }

    companion object {
        fun of(policy: LeavePolicyOption, preview: LeavePolicyChangePreview): LeavePolicyChange {
            val allocations = preview.newBalances
                .mapNotNull { balance -> balance.leaveCode.filled()?.let { code -> code to balance } }
                .distinctBy { it.first }
                .map { (code, balance) ->
                    LeavePolicyAllocation(
                        code = code,
                        name = balance.leaveName.orEmpty(),
                        isPaid = balance.leaveType?.let { it == 1 },
                        days = wholeOrDecimal(balance.allocatedDays ?: 0.0),
                    )
                }
            val newCodes = allocations.map { it.code }.toSet()
            return LeavePolicyChange(
                policy = policy,
                currentRows = preview.currentSummary.map(::balanceRow),
                allocations = allocations,
                removedRows = preview.currentSummary.filter { item -> item.leaveCode.filled()?.let { it !in newCodes } == true }.map(::balanceRow),
            )
        }

        private fun balanceRow(item: LeaveSummaryItem): LeavePolicyBalanceRow {
            val allocated = item.allocated ?: 0.0
            val taken = item.taken ?: 0.0
            return LeavePolicyBalanceRow(
                name = item.leaveName.orEmpty(),
                code = item.leaveCode.orEmpty(),
                taken = taken,
                remaining = item.remaining ?: (allocated - taken).coerceAtLeast(0.0),
                allocated = allocated,
            )
        }

        private fun wholeOrDecimal(value: Double): String =
            if (value % 1.0 == 0.0 && abs(value) < 1e15) value.toLong().toString() else value.toString()
    }
}
