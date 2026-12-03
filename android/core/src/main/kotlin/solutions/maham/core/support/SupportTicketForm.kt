package solutions.maham.core.support

import kotlinx.serialization.Serializable
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule
import solutions.maham.core.task.extensionOf

/** The files a ticket and its messages take: PDFs, photos and videos of up to 30 MB. */
private val SUPPORT_FILE_EXTENSIONS = setOf("pdf", "jpeg", "jpg", "png", "webp", "mp4", "mov", "mkv")

/** A new ticket takes five files, as the Flutter form. */
val SUPPORT_TICKET_FILE_RULES = AttachmentRules(SUPPORT_FILE_EXTENSIONS, maxSizeMb = 30, maxCount = 5)

/** One message of a conversation takes six files in all. */
val SUPPORT_MESSAGE_FILE_RULES = AttachmentRules(SUPPORT_FILE_EXTENSIONS, maxSizeMb = 30, maxCount = 6)

/** The subject of a new ticket; the field takes at most [SUPPORT_SUBJECT_LIMIT] characters. */
val SUPPORT_SUBJECT_RULE = TaskTextRule(minLength = 5, maxLength = SUPPORT_SUBJECT_LIMIT, needsLetter = true)

const val SUPPORT_SUBJECT_LIMIT = 100

/**
 * The first message of a new ticket. The Flutter form allows 2,000 characters, but the server's
 * `createTicketValidator` refuses more than [SUPPORT_MESSAGE_LIMIT], so the field stops there.
 */
val SUPPORT_MESSAGE_RULE = TaskTextRule(minLength = 10, maxLength = SUPPORT_MESSAGE_LIMIT, needsLetter = true)

const val SUPPORT_MESSAGE_LIMIT = 500

/** What a message of a ticket holds: the server's `MessageType` as the support chat uses it. */
enum class SupportMessageType(val value: Int) {
    TEXT(1),
    IMAGE(2),
    VIDEO(3),
    PDF(4);

    companion object {
        private val IMAGES = setOf("jpg", "jpeg", "png", "gif", "webp")
        private val VIDEOS = setOf("mov", "mp4", "mkv")

        /** Photos only, videos only, or anything else, which the server files as a PDF. */
        fun of(files: List<LocalFile>): SupportMessageType = when {
            files.isEmpty() -> TEXT
            files.all { extensionOf(it.name) in IMAGES } -> IMAGE
            files.all { extensionOf(it.name) in VIDEOS } -> VIDEO
            else -> PDF
        }
    }
}

/**
 * The new ticket form.
 *
 * @property needsRole a guard and a site supervisor choose the company role the ticket goes
 *   to; the server refuses their tickets without one.
 * @property titleTouched the subject was changed, so its error shows; [messageTouched] likewise.
 */
data class SupportTicketDraft(
    val needsRole: Boolean,
    val title: String = "",
    val titleTouched: Boolean = false,
    val message: String = "",
    val messageTouched: Boolean = false,
    val roleName: String = "",
    val files: List<LocalFile> = emptyList(),
) {
    val titleError: TaskTextError?
        get() = if (titleTouched) SUPPORT_SUBJECT_RULE.check(title) else null

    val messageError: TaskTextError?
        get() = if (messageTouched) SUPPORT_MESSAGE_RULE.check(message) else null

    /** The submit button works once every field is right. */
    fun isValid(roles: List<AssignableRole>): Boolean =
        SUPPORT_SUBJECT_RULE.check(title) == null &&
            SUPPORT_MESSAGE_RULE.check(message) == null &&
            (!needsRole || roleIdIn(roles) != null)

    fun roleIdIn(roles: List<AssignableRole>): String? =
        roles.firstOrNull { it.roleName == roleName && roleName.isNotEmpty() }?.id?.takeIf { it.isNotEmpty() }

    /** The body of `POST support/create-ticket`, with the storage keys of the uploaded [files]. */
    fun request(roleId: String?, uploaded: List<String>) = CreateSupportTicketBody(
        subject = title.trim(),
        msgType = CreateSupportTicketBody.MESSAGE_TYPE,
        message = message.trim(),
        mediaMessage = uploaded,
        assignToRoleId = if (needsRole) roleId else null,
    )

    companion object {
        fun forAccount(type: AccountType?) = SupportTicketDraft(needsRole = type == AccountType.GUARD || type == AccountType.SITE_SUPERVISOR)
    }
}

/** The body of `POST support/create-ticket`. */
@Serializable
data class CreateSupportTicketBody(
    val subject: String,
    val msgType: Int,
    val message: String,
    val mediaMessage: List<String>,
    val assignToRoleId: String? = null,
) {
    companion object {
        /** The Flutter form files every new ticket as type 2, whatever it carries; the server keeps it. */
        const val MESSAGE_TYPE = 2
    }
}

/** The body of `POST support/send-message`. A message with files may have no text. */
@Serializable
data class SupportMessageBody(
    val ticketId: String,
    val msgType: Int,
    val message: String? = null,
    val mediaMessage: List<String> = emptyList(),
)

/** Who a ticket is handed to: the server's `SupportTicketAssignType`. */
enum class SupportAssignType(val value: Int) {
    ROLE(AccountType.COMPANY_ROLE.value),
    SITE_MANAGEMENT(AccountType.SITE_MANAGEMENT.value),
    SITE_SUPERVISOR(AccountType.SITE_SUPERVISOR.value),
}

/** Why the approve form cannot be sent yet. */
enum class SupportAssignmentError { ROLE_MISSING, SITE_SUPERVISOR_MISSING, SITE_MANAGEMENT_MISSING }

/**
 * The approve form of a ticket, or the assign form of an escalated one (`_ApproveTicketDialog`).
 * The role the ticket was opened for is chosen first; an employee's ticket can go to a site
 * supervisor or a site management instead, and a site supervisor's to a site management.
 *
 * @property members the staff members of [role]; [memberIds] those picked. None picked means
 *   every member of the role.
 */
data class SupportAssignmentDraft(
    val ticketId: String,
    val writerType: Int?,
    val escalated: Boolean,
    val kind: SupportAssignType = SupportAssignType.ROLE,
    val roles: List<AssignableRole> = emptyList(),
    val rolesLoading: Boolean = false,
    val role: AssignableRole? = null,
    val members: List<RoleMember> = emptyList(),
    val membersLoading: Boolean = false,
    val memberIds: List<String> = emptyList(),
    val sites: List<ComplaintAssigneeOption> = emptyList(),
    val supervisors: List<ComplaintAssigneeOption> = emptyList(),
    val sitesLoading: Boolean = false,
    val sitesFailed: Boolean = false,
    val siteId: String = "",
    val supervisorId: String = "",
    val error: SupportAssignmentError? = null,
) {
    private val isEmployeeTicket: Boolean
        get() = writerType == AccountType.GUARD.value

    private val isSiteSupervisorTicket: Boolean
        get() = writerType == AccountType.SITE_SUPERVISOR.value

    /** A ticket of an employee or a site account offers the kind of assignee. */
    val showsKind: Boolean
        get() = isEmployeeTicket || isSiteSupervisorTicket || writerType == AccountType.SITE_MANAGEMENT.value

    val kinds: List<SupportAssignType>
        get() = buildList {
            add(SupportAssignType.ROLE)
            if (isEmployeeTicket) add(SupportAssignType.SITE_SUPERVISOR)
            if (isEmployeeTicket || isSiteSupervisorTicket) add(SupportAssignType.SITE_MANAGEMENT)
        }

    val roleLacksPermission: Boolean
        get() = role != null && !role.id.isNullOrEmpty() && !role.canHandleSupportTickets

    /** A role that may handle tickets but has no members cannot take the ticket. */
    val roleHasNoMembers: Boolean
        get() = role != null && !role.id.isNullOrEmpty() && role.canHandleSupportTickets && !membersLoading && members.isEmpty()

    /** A site supervisor's ticket with several sites asks which site management takes it. */
    val picksSite: Boolean
        get() = isSiteSupervisorTicket && sites.size > 1

    /** The button is off while the chosen role cannot take the ticket. */
    val canSubmit: Boolean
        get() = !(kind == SupportAssignType.ROLE && (roleLacksPermission || roleHasNoMembers))

    /** What is missing, checked when the button is pressed; null when the form can be sent. */
    fun missing(): SupportAssignmentError? = when (kind) {
        SupportAssignType.ROLE -> SupportAssignmentError.ROLE_MISSING.takeIf { role?.id.isNullOrEmpty() }
        SupportAssignType.SITE_SUPERVISOR -> SupportAssignmentError.SITE_SUPERVISOR_MISSING.takeIf { supervisorId.isEmpty() || sitesLoading }
        // Otherwise the server hands an employee's ticket to the site management of the employee's site.
        SupportAssignType.SITE_MANAGEMENT -> SupportAssignmentError.SITE_MANAGEMENT_MISSING.takeIf {
            siteId.isEmpty() && (escalated || picksSite)
        }
    }

    /** A new kind of assignee: everything picked for the former one is cleared. */
    fun withKind(kind: SupportAssignType): SupportAssignmentDraft = copy(
        kind = kind,
        error = null,
        role = null,
        members = emptyList(),
        memberIds = emptyList(),
        membersLoading = false,
        siteId = "",
        supervisorId = "",
        sites = emptyList(),
        supervisors = emptyList(),
        sitesFailed = false,
        sitesLoading = kind != SupportAssignType.ROLE,
    )

    fun withRole(role: AssignableRole?): SupportAssignmentDraft = copy(
        role = role,
        error = null,
        members = emptyList(),
        memberIds = emptyList(),
        membersLoading = role != null && !role.id.isNullOrEmpty() && role.canHandleSupportTickets,
    )

    /** The sites and supervisors the server offers; an only one is chosen at once. */
    fun withDefaultSites(sites: List<ComplaintAssigneeOption>, supervisors: List<ComplaintAssigneeOption>) = copy(
        sites = sites,
        supervisors = supervisors,
        siteId = sites.singleOrNull()?.id.orEmpty(),
        supervisorId = supervisors.singleOrNull()?.id.orEmpty(),
        sitesLoading = false,
        sitesFailed = false,
    )

    fun toggleMember(memberId: String): SupportAssignmentDraft {
        if (memberId.isEmpty()) return this
        return copy(memberIds = if (memberId in memberIds) memberIds - memberId else memberIds + memberId)
    }

    /** The id of the assignee of the chosen kind. */
    val assignTo: String
        get() = when (kind) {
            SupportAssignType.ROLE -> role?.id.orEmpty()
            SupportAssignType.SITE_SUPERVISOR -> supervisorId
            SupportAssignType.SITE_MANAGEMENT -> siteId
        }

    /** The body of `POST support/approve-ticket` and `support/assign-ticket`. */
    fun request(notes: String) = SupportAssignmentBody(
        ticketId = ticketId,
        assignType = kind.value,
        assignmentNotes = notes.trim(),
        assignTo = assignTo.takeIf { it.isNotEmpty() },
        assignToUserIds = memberIds.takeIf { kind == SupportAssignType.ROLE && it.isNotEmpty() },
    )

    /**
     * Chooses the role the ticket was opened for once [roles] are known: by its name, else by
     * its id. A role the list does not have is still chosen by what the ticket says of it.
     */
    fun withOriginalRole(ticket: SupportTicket, roles: List<AssignableRole>): SupportAssignmentDraft {
        val loaded = copy(roles = roles, rolesLoading = false)
        val name = ticket.assignToRoleData?.roleName ?: ticket.assignToRoleData?.name.orEmpty()
        val id = ticket.assignToRoleId.orEmpty()
        val role = when {
            name.isNotEmpty() -> roles.firstOrNull { it.roleName == name } ?: AssignableRole(id = id, roleName = name)
            id.isNotEmpty() -> roles.firstOrNull { it.id == id } ?: AssignableRole(id = id)
            else -> return loaded
        }
        return loaded.withRole(role)
    }

    companion object {
        fun of(ticket: SupportTicket) = SupportAssignmentDraft(
            ticketId = ticket.ticketId.orEmpty(),
            writerType = ticket.userType,
            escalated = ticket.reviewStatus == SupportTicketReviewStatus.ESCALATED.value,
        )

        /** The notes take at most this many characters. */
        const val NOTES_LIMIT = 500
    }
}

/** The body of `POST support/approve-ticket` and `support/assign-ticket`. */
@Serializable
data class SupportAssignmentBody(
    val ticketId: String,
    val assignType: Int,
    val assignmentNotes: String,
    val assignTo: String? = null,
    val assignToUserIds: List<String>? = null,
)
