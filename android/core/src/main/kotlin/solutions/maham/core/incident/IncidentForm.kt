package solutions.maham.core.incident

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlin.time.Instant
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.model.Address
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SiteOption
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule
import solutions.maham.core.time.at
import solutions.maham.core.time.toJavaInstant

/*
 * The incident report forms: writing or changing a report, answering one, and assigning one.
 * The limits are those of the Flutter forms (`ExtraInput`): a stored value the user has not
 * touched is checked loosely, a typed one strictly; pressing the button checks strictly.
 */

/** The files of an incident report or an answer: documents and photos, five of at most 30 MB. */
val INCIDENT_FILE_RULES = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = 5)

/** A typed subject: at least two characters, at most 500, with a letter. */
val INCIDENT_SUBJECT_RULE = TaskTextRule(minLength = 2, maxLength = 500, needsLetter = true)

/** A typed description: at least ten characters, at most 500, with a letter. */
val INCIDENT_DESCRIPTION_RULE = TaskTextRule(minLength = 10, maxLength = 500, needsLetter = true)

/** A typed answer: at least two characters, at most 500. */
val INCIDENT_RESPONSE_RULE = TaskTextRule(minLength = 2, maxLength = 500, needsLetter = false)

/** An untouched value: at least two characters. */
val INCIDENT_UNTOUCHED_RULE = TaskTextRule(minLength = 2, maxLength = 10_000, needsLetter = false)

/** The text fields take at most this many characters. */
const val INCIDENT_TEXT_LIMIT = 500

/** The calendar of the report form reaches this many years back. */
const val INCIDENT_YEARS_BACK = 5L

/**
 * Where the report was written, as the form sends it: the address the phone named, and the
 * position as text.
 */
data class IncidentLocation(val address: IncidentAddressBody?, val latitude: String?, val longitude: String?) {
    val fullAddress: String?
        get() = address?.fullAddress?.takeIf { it.isNotBlank() }

    companion object {
        /** The place the phone found; an unnamed place keeps its position with an empty address. */
        fun of(place: DevicePlace): IncidentLocation {
            val named = place.address
            val coordinates = listOf(place.latitude, place.longitude)
            val address = if (named == null) {
                IncidentAddressBody(fullAddress = "", displayAddress = "", coordinates = coordinates)
            } else {
                IncidentAddressBody(
                    fullAddress = named.fullAddress,
                    country = named.country.ifEmpty { null },
                    state = named.state.ifEmpty { null },
                    city = named.city.ifEmpty { null },
                    street = named.street,
                    zipCode = named.postalCode.ifEmpty { null },
                    coordinates = coordinates,
                    displayAddress = named.fullAddress,
                )
            }
            return IncidentLocation(address, place.latitude.toString(), place.longitude.toString())
        }

        /** A stored report's address and position, sent again unchanged. */
        fun of(report: IncidentReport): IncidentLocation =
            IncidentLocation(report.address?.let(IncidentAddressBody::of), report.resolvedLatitude, report.resolvedLongitude)
    }
}

/** An address as the report requests send it (the Flutter `Address`); null members are left out. */
@Serializable
data class IncidentAddressBody(
    val fullAddress: String? = null,
    val country: String? = null,
    val state: String? = null,
    val city: String? = null,
    val street: String? = null,
    val zipCode: String? = null,
    val coordinates: List<Double>? = null,
    val displayAddress: String? = null,
) {
    companion object {
        fun of(address: Address) = IncidentAddressBody(
            fullAddress = address.fullAddress,
            country = address.country,
            state = address.state,
            city = address.city,
            street = address.street,
            zipCode = address.zipCode,
            displayAddress = address.displayAddress,
        )
    }
}

/** Why the moment of a report is refused before it is sent, as the web portal refuses it. */
enum class IncidentMomentError {
    /** The day or the time is missing ("Enter a valid date and time"). */
    INVALID,

    /** The moment lies after now ("Date and time cannot be in the future"). */
    FUTURE,
}

/**
 * What the report form holds.
 *
 * @property requiresSite a site supervisor names the site of the report.
 * @property incidentDay the day it happened and [incidentTime] the time, to the minute, both on
 *   the company's clock [zone], as the web portal's Date and Time fields hold them.
 * @property existingFiles the stored files; [removedFileIds] those taken out; [newFiles] the
 *   picked ones.
 */
data class IncidentReportDraft(
    val reportId: String? = null,
    val requiresSite: Boolean = false,
    val incidentTypeId: String = "",
    val siteId: String = "",
    val siteTouched: Boolean = false,
    val subject: String = "",
    val subjectTouched: Boolean = false,
    val description: String = "",
    val descriptionTouched: Boolean = false,
    val incidentDay: LocalDate?,
    val incidentTime: LocalTime?,
    val zone: ZoneId,
    val location: IncidentLocation? = null,
    val existingFiles: List<AttachedFile> = emptyList(),
    val removedFileIds: List<String> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val isEdit: Boolean
        get() = reportId != null

    val subjectRule: TaskTextRule
        get() = if (subjectTouched) INCIDENT_SUBJECT_RULE else INCIDENT_UNTOUCHED_RULE

    val descriptionRule: TaskTextRule
        get() = if (descriptionTouched) INCIDENT_DESCRIPTION_RULE else INCIDENT_UNTOUCHED_RULE

    val subjectError: TaskTextError?
        get() = subjectRule.check(subject)

    val descriptionError: TaskTextError?
        get() = descriptionRule.check(description)

    val siteMissing: Boolean
        get() = requiresSite && siteId.isBlank()

    val fileCount: Int
        get() = existingFiles.size + newFiles.size

    /** The button is enabled once every field is filled in and fine. */
    val isValid: Boolean
        get() = incidentTypeId.isNotBlank() && subjectError == null && descriptionError == null && !siteMissing

    /** Pressing the button checks the description strictly and shows what is missing. */
    fun checked(): IncidentReportDraft = copy(descriptionTouched = true, siteTouched = true)

    fun withoutExistingFile(file: AttachedFile): IncidentReportDraft = copy(
        existingFiles = existingFiles - file,
        removedFileIds = removedFileIds + listOfNotNull(file.id),
    )

    fun withDay(day: LocalDate): IncidentReportDraft = copy(incidentDay = day)

    fun withTime(time: LocalTime): IncidentReportDraft = copy(incidentTime = toMinute(time))

    /** The wall-clock moment on the company's clock; null while the day or the time is missing. */
    val incidentMoment: Instant?
        get() {
            val day = incidentDay ?: return null
            val time = incidentTime ?: return null
            val moment = LocalDateTime.of(day, time).atZone(zone).toInstant()
            return Instant.fromEpochSeconds(moment.epochSecond, moment.nano)
        }

    /** What keeps the moment from being sent as of [now]; null when it may be sent. */
    fun momentError(now: Instant): IncidentMomentError? {
        val moment = incidentMoment ?: return IncidentMomentError.INVALID
        return if (moment > now) IncidentMomentError.FUTURE else null
    }

    /**
     * The body of `POST incident-report/add-incident-report`, or of `PUT update-incident-report`
     * when editing, for a draft whose moment passed [momentError]. A change lists the kept files
     * with the new ones: the server keeps exactly the files listed.
     */
    fun request(uploads: List<FileBody>): IncidentReportBody = IncidentReportBody(
        incidentReportId = reportId,
        subject = subject.trim(),
        description = description.trim(),
        incidentTypeId = incidentTypeId.trim(),
        incidentDate = isoText(checkNotNull(incidentMoment) { "The day or the time of the report is missing" }),
        document = if (isEdit) existingFiles.mapNotNull(FileBody::kept) + uploads else uploads,
        removeDocument = if (isEdit) removedFileIds else null,
        address = location?.address,
        latitude = location?.latitude,
        longitude = location?.longitude,
        siteId = siteId.trim().takeIf { requiresSite && it.isNotEmpty() },
    )

    companion object {
        /** A new report starts at now on the company's clock. */
        fun add(requiresSite: Boolean, now: Instant, zone: ZoneId): IncidentReportDraft {
            val start = now.at(zone)
            return IncidentReportDraft(
                requiresSite = requiresSite,
                incidentDay = start.toLocalDate(),
                incidentTime = toMinute(start.toLocalTime()),
                zone = zone,
            )
        }

        /**
         * A stored report starts at the moment it happened; an older report without one at the
         * moment it was written, as the web portal's form starts.
         */
        fun edit(report: IncidentReport, requiresSite: Boolean, now: Instant, zone: ZoneId): IncidentReportDraft {
            val start = (report.occurredAt ?: now).at(zone)
            return IncidentReportDraft(
                reportId = report.id,
                requiresSite = requiresSite,
                incidentTypeId = report.incidentType?.id.orEmpty(),
                siteId = report.siteId?.id.orEmpty(),
                subject = report.subject.orEmpty(),
                description = report.description.orEmpty(),
                incidentDay = start.toLocalDate(),
                incidentTime = toMinute(start.toLocalTime()),
                zone = zone,
                location = IncidentLocation.of(report),
                existingFiles = report.document,
            )
        }

        // The portal's Time field holds hours and minutes only.
        private fun toMinute(time: LocalTime): LocalTime = LocalTime.of(time.hour, time.minute)

        private val ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'")

        /** An instant in UTC with milliseconds, as Dart's `toIso8601String` writes it. */
        fun isoText(instant: Instant): String = instant.toJavaInstant().atOffset(ZoneOffset.UTC).format(ISO)
    }
}

/** The body of adding or changing a report; a member that is null is left out. */
@Serializable
data class IncidentReportBody(
    val incidentReportId: String? = null,
    val subject: String,
    val description: String,
    val incidentTypeId: String,
    val incidentDate: String,
    val document: List<FileBody>,
    val removeDocument: List<String>? = null,
    val address: IncidentAddressBody? = null,
    val latitude: String? = null,
    val longitude: String? = null,
    val siteId: String? = null,
    // The Flutter request always carries both answers, empty.
    val siteResponse: JsonObject = JsonObject(emptyMap()),
    val companyResponse: JsonObject = JsonObject(emptyMap()),
)

/**
 * What the answer form holds: the state of the viewer's side, the answer and its files.
 *
 * @property forSite the site side answers; else the company side.
 * @property isEdit the side has answered before with a state past "pending"; the form then
 *   offers only "under investigation" and "close".
 * @property keptFiles the files of the latest answer that are kept; [newFiles] the picked ones.
 */
data class IncidentResponseDraft(
    val reportId: String,
    val forSite: Boolean,
    val isEdit: Boolean,
    val action: IncidentAction,
    val response: String,
    val responseTouched: Boolean = false,
    val keptFiles: List<AttachedFile> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val actions: List<IncidentAction>
        get() = actionsFor(isEdit)

    val responseRule: TaskTextRule
        get() = if (responseTouched) INCIDENT_RESPONSE_RULE else INCIDENT_UNTOUCHED_RULE

    val responseError: TaskTextError?
        get() = responseRule.check(response)

    val isValid: Boolean
        get() = responseError == null

    val fileCount: Int
        get() = keptFiles.size + newFiles.size

    /** The body of `POST incident-report/add-company-incident-response` or `add-site-incident-response`. */
    fun request(uploads: List<FileBody>): IncidentResponseBody = IncidentResponseBody(
        incidentReportId = reportId,
        action = action.value,
        response = response.trim(),
        document = (keptFiles.mapNotNull(FileBody::kept) + uploads).takeIf { it.isNotEmpty() },
    )

    companion object {
        fun actionsFor(isEdit: Boolean): List<IncidentAction> =
            if (isEdit) {
                listOf(IncidentAction.UNDER_INVESTIGATION, IncidentAction.CLOSE)
            } else {
                IncidentAction.entries
            }

        /**
         * The form for the side of the viewer, filled in with that side's latest answer. A state the
         * form does not offer becomes its first one, which is what it shows.
         */
        fun of(report: IncidentReport, forSite: Boolean): IncidentResponseDraft {
            val isEdit = if (forSite) report.isSiteResponseEdit else report.isCompanyResponseEdit
            val latest = (if (forSite) report.visibleSiteResponses else report.visibleCompanyResponses).firstOrNull()
            val stored = IncidentAction.of(latest?.action ?: if (forSite) report.siteStatus else report.companyStatus)
                ?: IncidentAction.PENDING
            val offered = actionsFor(isEdit)
            return IncidentResponseDraft(
                reportId = report.id.orEmpty(),
                forSite = forSite,
                isEdit = isEdit,
                action = stored.takeIf { it in offered } ?: offered.first(),
                response = latest?.response.orEmpty(),
                keptFiles = latest?.document.orEmpty(),
            )
        }
    }
}

@Serializable
data class IncidentResponseBody(
    val incidentReportId: String,
    val action: String,
    val response: String,
    val document: List<FileBody>? = null,
)

/** Whom the company hands a report to: members of a company role, or the report's Site Management. */
enum class IncidentAssignTarget(val value: Int) {
    ROLE(4),
    SITE_MANAGEMENT(6),
}

/**
 * What the assign form holds.
 *
 * @property knownSiteId the site of the report, which a Site Management assignment goes to;
 *   without it a site is picked from [sites].
 * @property memberIds the members of [role] picked; at least one is needed.
 */
data class IncidentAssignmentDraft(
    val reportId: String,
    val knownSiteId: String,
    val knownSiteName: String,
    val target: IncidentAssignTarget,
    val roles: List<AssignableRole> = emptyList(),
    val rolesLoading: Boolean = false,
    val role: AssignableRole? = null,
    val members: List<RoleMember> = emptyList(),
    val membersLoading: Boolean = false,
    val memberIds: List<String> = emptyList(),
    val sites: List<SiteOption> = emptyList(),
    val sitesLoading: Boolean = false,
    val siteId: String = "",
    val notes: String = "",
) {
    val hasKnownSite: Boolean
        get() = knownSiteId.isNotEmpty()

    val canSubmit: Boolean
        get() = when (target) {
            IncidentAssignTarget.SITE_MANAGEMENT -> (hasKnownSite || siteId.isNotEmpty()) && !sitesLoading
            IncidentAssignTarget.ROLE -> role != null && memberIds.isNotEmpty() && !membersLoading && !rolesLoading
        }

    /** A new target: the role, its members and the site picked for the former one are cleared. */
    fun withTarget(target: IncidentAssignTarget): IncidentAssignmentDraft =
        if (target == this.target) this else copy(target = target, role = null, members = emptyList(), memberIds = emptyList(), siteId = "")

    fun withRole(role: AssignableRole): IncidentAssignmentDraft =
        copy(role = role, members = emptyList(), memberIds = emptyList(), membersLoading = true)

    fun toggleMember(memberId: String): IncidentAssignmentDraft {
        if (memberId.isEmpty()) return this
        return copy(memberIds = if (memberId in memberIds) memberIds - memberId else memberIds + memberId)
    }

    /** The body of `POST incident-report/assign-incident-report`; null while it cannot be sent. */
    fun request(): IncidentAssignmentBody? {
        if (!canSubmit) return null
        val notes = notes.trim().takeIf { it.isNotEmpty() }
        return when (target) {
            IncidentAssignTarget.SITE_MANAGEMENT -> IncidentAssignmentBody(
                incidentReportId = reportId,
                assignType = target.value,
                assignToSiteManagementId = knownSiteId.ifEmpty { siteId }.takeIf { it.isNotEmpty() },
                assignmentNotes = notes,
            )
            IncidentAssignTarget.ROLE -> {
                val role = role ?: return null
                val code = role.roleCode?.takeIf { it.isNotEmpty() } ?: role.roleName ?: return null
                IncidentAssignmentBody(
                    incidentReportId = reportId,
                    assignType = target.value,
                    roleCode = code.takeIf { it.isNotEmpty() },
                    assignToRoleId = role.id?.takeIf { it.isNotEmpty() },
                    assignToUserIds = memberIds,
                    assignmentNotes = notes,
                )
            }
        }
    }

    companion object {
        fun of(report: IncidentReport) = IncidentAssignmentDraft(
            reportId = report.id.orEmpty(),
            knownSiteId = report.siteId?.id?.trim().orEmpty(),
            knownSiteName = report.siteId?.name?.trim().orEmpty(),
            target = if (report.isAssignedToSiteManagement) IncidentAssignTarget.SITE_MANAGEMENT else IncidentAssignTarget.ROLE,
        )
    }
}

@Serializable
data class IncidentAssignmentBody(
    val incidentReportId: String,
    val assignType: Int,
    val roleCode: String? = null,
    val assignToRoleId: String? = null,
    val assignToUserIds: List<String>? = null,
    val assignToSiteManagementId: String? = null,
    val assignmentNotes: String? = null,
)
