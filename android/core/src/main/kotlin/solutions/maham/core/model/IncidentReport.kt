package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * A kind of incident (`GET incident-types/active`). A report that was not populated sends only
 * the id, which leaves [title] empty.
 */
@Serializable
data class IncidentType(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val title: LocalizedText = LocalizedText(),
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
) {
    /** The title in [language]; the id when the type has no title at all, as the Flutter picker shows it. */
    fun name(language: String): String = title.resolve(language).ifEmpty { id.orEmpty() }
}

internal object IncidentTypeReferenceSerializer :
    LenientReferenceSerializer<IncidentType>({ IncidentType.serializer() }, { IncidentType(id = it) })

/** A user an incident report names: the employee, the site management, the company. */
@Serializable
data class IncidentParty(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
)

internal object IncidentPartyReferenceSerializer :
    LenientReferenceSerializer<IncidentParty>({ IncidentParty.serializer() }, { IncidentParty(id = it) })

internal object IncidentPartyListSerializer : LenientObjectListSerializer<IncidentParty>({ IncidentParty.serializer() })

/** The role a report is assigned to, as the server joins it in: `{_id, roleName}`. */
@Serializable
data class IncidentRoleRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleName: String? = null,
)

internal object IncidentRoleRefSerializer : LenientObjectSerializer<IncidentRoleRef>({ IncidentRoleRef.serializer() })

/**
 * One answer of the company side or of the site side. A later answer is added after the
 * earlier ones, which stay as the history.
 *
 * @property action `pending`, `underInvestigation` or `close`.
 */
@Serializable
data class IncidentResponseEntry(
    @Serializable(with = LenientStringSerializer::class)
    val action: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val response: String? = null,
    @Serializable(with = AttachedFileListSerializer::class)
    val document: List<AttachedFile> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val updatedAt: Instant? = null,
) {
    /** An answer with nothing in it is not shown. */
    val hasVisibleContent: Boolean
        get() = !action.isNullOrBlank() || !response.isNullOrBlank() || document.isNotEmpty()
}

internal object IncidentResponseListSerializer : LenientObjectListSerializer<IncidentResponseEntry>({ IncidentResponseEntry.serializer() })

/**
 * An incident report (`GET incident-report/list-incident-reports`, `get-incident-report-details`).
 *
 * @property status the company side's state; [siteStatus] the site side's. Both are
 *   `pending`, `underInvestigation` or `close`.
 * @property siteId the site management of the report (the server's alias of `siteManagementId`).
 * @property siteSupervisorId the site supervisor who wrote the report, or whose site it is.
 * @property siteSupervisors the site supervisors of the report, when the server lists them.
 * @property assignType 4 a company role, 6 a site management; null until the company assigns it.
 * @property createdByType the account type of the writer: 5 an employee, 6 a site management,
 *   8 a site supervisor.
 * @property assignedTo the ids of the assigned staff members.
 * @property incidentDate when it happened, when the server sends it.
 */
@Serializable
data class IncidentReport(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @SerialName("incidentTypeId")
    @Serializable(with = IncidentTypeReferenceSerializer::class)
    val incidentType: IncidentType? = null,
    @Serializable(with = LenientStringSerializer::class)
    val subject: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val incidentDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val status: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteStatus: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyStatus: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val updatedAt: Instant? = null,
    @Serializable(with = AttachedFileListSerializer::class)
    val document: List<AttachedFile> = emptyList(),
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
    @Serializable(with = LenientStringSerializer::class)
    val latitude: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val longitude: String? = null,
    @Serializable(with = IncidentPartyReferenceSerializer::class)
    val siteId: IncidentParty? = null,
    @Serializable(with = IncidentPartyReferenceSerializer::class)
    val companyId: IncidentParty? = null,
    @Serializable(with = IncidentPartyReferenceSerializer::class)
    val guardId: IncidentParty? = null,
    @Serializable(with = IncidentPartyReferenceSerializer::class)
    val siteSupervisorId: IncidentParty? = null,
    @Serializable(with = IncidentPartyListSerializer::class)
    val siteSupervisors: List<IncidentParty> = emptyList(),
    @Serializable(with = IncidentResponseListSerializer::class)
    val siteResponse: List<IncidentResponseEntry> = emptyList(),
    @Serializable(with = IncidentResponseListSerializer::class)
    val companyResponse: List<IncidentResponseEntry> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val assignType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val createdByType: Int? = null,
    @Serializable(with = IncidentRoleRefSerializer::class)
    val assignedToRoleData: IncidentRoleRef? = null,
    @Serializable(with = IncidentPartyListSerializer::class)
    val assignedToUsers: List<IncidentParty> = emptyList(),
    @Serializable(with = LenientIdListSerializer::class)
    val assignedTo: List<String> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val assignedToRoleId: String? = null,
)

/**
 * One step of a report's assignment history (`GET incident-report/incident-assignment-history`).
 *
 * @property action `ASSIGNED` or `REASSIGNED`, as the server writes it.
 * @property roleCode the role's code, when sent; [assignedToRoleName] the role's name.
 */
@Serializable
data class IncidentAssignmentRecord(
    @Serializable(with = LenientStringSerializer::class)
    val roleCode: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignedToRoleName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val action: String? = null,
    @Serializable(with = IncidentAssigneeListSerializer::class)
    val assignedTo: List<IncidentAssignee> = emptyList(),
    @Serializable(with = IncidentAssigneeSerializer::class)
    val assignedBy: IncidentAssignee? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignmentNotes: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

/** A person of an assignment step: `{user, name, userType}`. */
@Serializable
data class IncidentAssignee(
    @Serializable(with = LenientStringSerializer::class)
    val user: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

internal object IncidentAssigneeSerializer : LenientObjectSerializer<IncidentAssignee>({ IncidentAssignee.serializer() })

internal object IncidentAssigneeListSerializer : LenientObjectListSerializer<IncidentAssignee>({ IncidentAssignee.serializer() })
