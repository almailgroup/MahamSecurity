package solutions.maham.core.complaint

import kotlinx.serialization.Serializable
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.RoleMember
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule

/*
 * The three complaint forms: writing or changing a complaint, replying to one, and approving
 * or assigning one. The limits are those of the Flutter forms (`ExtraInput`): a stored value
 * the user has not touched is checked loosely, a typed one strictly.
 */

/** The files a complaint form takes: documents and photos, six of at most 30 MB. */
val COMPLAINT_FILE_RULES = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = 6)

/** A typed title or reply: at least two characters, at most 500, with a letter. */
val COMPLAINT_TEXT_RULE = TaskTextRule(minLength = 2, maxLength = 500, needsLetter = true)

/** A typed description: at least five characters, at most 500, with a letter. */
val COMPLAINT_DESCRIPTION_RULE = TaskTextRule(minLength = 5, maxLength = 500, needsLetter = true)

/** An untouched value: at least two characters. */
val COMPLAINT_UNTOUCHED_RULE = TaskTextRule(minLength = 2, maxLength = 10_000, needsLetter = false)

/** An untouched description: at least five characters. */
val COMPLAINT_UNTOUCHED_DESCRIPTION_RULE = TaskTextRule(minLength = 5, maxLength = 10_000, needsLetter = false)

/** The fields take at most this many characters. */
const val COMPLAINT_TEXT_LIMIT = 500

/**
 * What the complaint form holds: a new complaint, or a change of one that is still waiting for
 * review.
 *
 * @property roleName the role the complaint goes to, picked by its name as in the Flutter form.
 * @property existingFiles the stored files; [removedFileIds] those taken out; [newFiles] the
 *   picked ones.
 */
data class ComplaintDraft(
    val complaintId: String? = null,
    val title: String = "",
    val titleTouched: Boolean = false,
    val description: String = "",
    val descriptionTouched: Boolean = false,
    val roleName: String = "",
    val priority: ComplaintPriority = ComplaintPriority.MEDIUM,
    val existingFiles: List<AttachedFile> = emptyList(),
    val removedFileIds: List<String> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val isEdit: Boolean
        get() = complaintId != null

    val titleRule: TaskTextRule
        get() = if (titleTouched) COMPLAINT_TEXT_RULE else COMPLAINT_UNTOUCHED_RULE

    val descriptionRule: TaskTextRule
        get() = if (descriptionTouched) COMPLAINT_DESCRIPTION_RULE else COMPLAINT_UNTOUCHED_DESCRIPTION_RULE

    val titleError: TaskTextError?
        get() = titleRule.check(title)

    val descriptionError: TaskTextError?
        get() = descriptionRule.check(description)

    val fileCount: Int
        get() = existingFiles.size + newFiles.size

    /** Every field filled in and fine; the role must also be one of [roles]. */
    fun isValid(roles: List<AssignableRole>): Boolean =
        titleError == null && descriptionError == null && roleIdIn(roles) != null

    /** The id of the picked role among [roles], found by its name. */
    fun roleIdIn(roles: List<AssignableRole>): String? =
        roles.firstOrNull { it.roleName == roleName && roleName.isNotEmpty() }?.id?.takeIf { it.isNotEmpty() }

    fun withoutExistingFile(file: AttachedFile): ComplaintDraft = copy(
        existingFiles = existingFiles - file,
        removedFileIds = removedFileIds + listOfNotNull(file.id),
    )

    /** Whether anything differs from [original]; an edit without a change reads as saved. */
    fun differsFrom(original: Complaint, originalRoleName: String?): Boolean =
        original.subject != title ||
            original.description != description ||
            newFiles.isNotEmpty() || existingFiles.size != original.documents.size ||
            originalRoleName != roleName ||
            ComplaintPriority.of(original.priority) != priority

    /** The body of `POST complain/add-complain`, or of `PUT complain/update-complain` when editing. */
    fun request(roleId: String, uploads: List<FileBody>): ComplaintBody = ComplaintBody(
        complainId = complaintId,
        subject = title.trim(),
        description = description.trim(),
        complainDocument = uploads,
        removecomplainDocument = if (isEdit) removedFileIds else null,
        assignToRoleId = roleId,
        priority = priority.value,
    )

    companion object {
        fun add() = ComplaintDraft()

        fun edit(complaint: Complaint): ComplaintDraft = ComplaintDraft(
            complaintId = complaint.id,
            title = complaint.subject.orEmpty(),
            description = complaint.description.orEmpty(),
            roleName = complaint.assignToRoleData?.roleName ?: complaint.assignToRoleData?.name.orEmpty(),
            priority = ComplaintPriority.of(complaint.priority),
            existingFiles = complaint.documents,
        )

        /** The role a stored complaint was made for: its name, else the role of its id among [roles]. */
        fun originalRoleName(complaint: Complaint, roles: List<AssignableRole>): String? {
            val name = complaint.assignToRoleData?.roleName ?: complaint.assignToRoleData?.name
            if (!name.isNullOrEmpty()) return name
            val id = complaint.assignToRoleId?.takeIf { it.isNotEmpty() } ?: return null
            return roles.firstOrNull { it.id == id }?.roleName
        }
    }
}

/** The body of adding or changing a complaint; a member that is null is left out. */
@Serializable
data class ComplaintBody(
    val complainId: String? = null,
    val subject: String,
    val description: String,
    val complainDocument: List<FileBody>,
    val removecomplainDocument: List<String>? = null,
    val assignToRoleId: String,
    val priority: Int,
)

/** The states a reply can set; "closed" is the server's alone. */
val COMPLAINT_REPLY_STATUSES = listOf(ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED)

/**
 * What the reply form holds: the complaint's new state, the reply and its files.
 *
 * @property existingFiles the reply's stored files; [removedFileIds] those taken out.
 */
data class ComplaintReplyDraft(
    val complaintId: String,
    val status: ComplaintStatus,
    val reply: String,
    val replyTouched: Boolean = false,
    val existingFiles: List<AttachedFile> = emptyList(),
    val removedFileIds: List<String> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val replyRule: TaskTextRule
        get() = if (replyTouched) COMPLAINT_TEXT_RULE else COMPLAINT_UNTOUCHED_RULE

    val replyError: TaskTextError?
        get() = replyRule.check(reply)

    val isValid: Boolean
        get() = replyError == null

    val fileCount: Int
        get() = existingFiles.size + newFiles.size

    fun withoutExistingFile(file: AttachedFile): ComplaintReplyDraft = copy(
        existingFiles = existingFiles - file,
        removedFileIds = removedFileIds + listOfNotNull(file.id),
    )

    /** Whether anything differs from [original]; a reply without a change reads as saved. */
    fun differsFrom(original: Complaint): Boolean =
        original.status != status ||
            original.reply?.lowercase() != reply.lowercase() ||
            newFiles.isNotEmpty() || existingFiles.size != original.replyDocuments.size

    /** The body of `PUT complain/update-complain-status`. */
    fun request(uploads: List<FileBody>): ComplaintReplyBody = ComplaintReplyBody(
        complainId = complaintId,
        status = status.value,
        reply = reply.trim(),
        replyDocument = uploads,
        removereplyDocument = removedFileIds,
    )

    companion object {
        fun of(complaint: Complaint): ComplaintReplyDraft = ComplaintReplyDraft(
            complaintId = complaint.id.orEmpty(),
            status = complaint.status ?: ComplaintStatus.PENDING,
            reply = complaint.reply.orEmpty(),
            existingFiles = complaint.replyDocuments,
        )
    }
}

@Serializable
data class ComplaintReplyBody(
    val complainId: String,
    val status: Int,
    val reply: String,
    val replyDocument: List<FileBody>,
    val removereplyDocument: List<String>,
)

/** Why the approve form cannot be sent yet. */
enum class ComplaintAssignmentError { ROLE_MISSING, SITE_SUPERVISOR_MISSING, SITE_MANAGEMENT_MISSING }

/**
 * What the approve (or assign again) form holds. The role of a complaint is first the one it
 * was made for; a site supervisor or a site management can be chosen instead where the
 * complaint's writer allows it.
 *
 * @property originalRoleLacksPermission the role the complaint was made for may not handle
 *   complaints, or no longer exists; [originalRoleName] names it.
 * @property members the staff members of [role]; [memberIds] those picked. None picked means
 *   every member of the role.
 */
data class ComplaintAssignmentDraft(
    val complaintId: String,
    val complainType: ComplaintType?,
    val kind: ComplaintAssignType = ComplaintAssignType.ROLE,
    val roles: List<AssignableRole> = emptyList(),
    val rolesLoading: Boolean = false,
    val role: AssignableRole? = null,
    val originalRoleLacksPermission: Boolean = false,
    val originalRoleName: String = "",
    val members: List<RoleMember> = emptyList(),
    val membersLoading: Boolean = false,
    val memberIds: List<String> = emptyList(),
    val sites: List<ComplaintAssigneeOption> = emptyList(),
    val supervisors: List<ComplaintAssigneeOption> = emptyList(),
    val sitesLoading: Boolean = false,
    val siteId: String = "",
    val supervisorId: String = "",
    val notes: String = "",
    val error: ComplaintAssignmentError? = null,
) {
    /** A member, and for an employee's complaint a site supervisor, and for an employee's or a site supervisor's a site management. */
    val kinds: List<ComplaintAssignType>
        get() = buildList {
            add(ComplaintAssignType.ROLE)
            if (complainType == ComplaintType.EMPLOYEE) add(ComplaintAssignType.SITE_SUPERVISOR)
            if (complainType == ComplaintType.EMPLOYEE || complainType == ComplaintType.SITE_SUPERVISOR) {
                add(ComplaintAssignType.SITE_MANAGEMENT)
            }
        }

    val roleLacksPermission: Boolean
        get() = role != null && !role.canHandleComplaints

    /** A role that can handle complaints but has no members cannot take the complaint. */
    val roleHasNoMembers: Boolean
        get() = role != null && role.canHandleComplaints && !membersLoading && members.isEmpty()

    /** The button is off while the chosen role cannot take the complaint. */
    val canSubmit: Boolean
        get() = !(kind == ComplaintAssignType.ROLE && (roleLacksPermission || roleHasNoMembers))

    /** What is missing, checked when the button is pressed; null when the form can be sent. */
    fun missing(): ComplaintAssignmentError? = when (kind) {
        ComplaintAssignType.ROLE -> ComplaintAssignmentError.ROLE_MISSING.takeIf { role == null }
        ComplaintAssignType.SITE_SUPERVISOR ->
            ComplaintAssignmentError.SITE_SUPERVISOR_MISSING.takeIf { supervisorId.isEmpty() || sitesLoading }
        // An employee's complaint goes to the site management of the employee's site when none is picked.
        ComplaintAssignType.SITE_MANAGEMENT -> ComplaintAssignmentError.SITE_MANAGEMENT_MISSING.takeIf {
            siteId.isEmpty() && complainType == ComplaintType.SITE_SUPERVISOR && sites.size != 1
        }
    }

    /** A new kind of assignee: everything picked for the former one is cleared. */
    fun withKind(kind: ComplaintAssignType): ComplaintAssignmentDraft = copy(
        kind = kind,
        error = null,
        originalRoleLacksPermission = false,
        role = null,
        members = emptyList(),
        memberIds = emptyList(),
        siteId = "",
        supervisorId = "",
        sites = if (kind == ComplaintAssignType.ROLE) sites else emptyList(),
        supervisors = if (kind == ComplaintAssignType.ROLE) supervisors else emptyList(),
    )

    fun withRole(role: AssignableRole?): ComplaintAssignmentDraft = copy(
        role = role,
        error = null,
        originalRoleLacksPermission = false,
        members = emptyList(),
        memberIds = emptyList(),
        membersLoading = false,
    )

    /** The sites and supervisors the server offers; an only one is chosen at once. */
    fun withDefaultSites(sites: List<ComplaintAssigneeOption>, supervisors: List<ComplaintAssigneeOption>) = copy(
        sites = sites,
        supervisors = supervisors,
        siteId = sites.singleOrNull()?.id.orEmpty(),
        supervisorId = supervisors.singleOrNull()?.id.orEmpty(),
        sitesLoading = false,
    )

    fun toggleMember(memberId: String): ComplaintAssignmentDraft {
        if (memberId.isEmpty()) return this
        return copy(memberIds = if (memberId in memberIds) memberIds - memberId else memberIds + memberId)
    }

    /** The id of the assignee of the chosen kind. */
    val assignTo: String
        get() = when (kind) {
            ComplaintAssignType.ROLE -> role?.id.orEmpty()
            ComplaintAssignType.SITE_SUPERVISOR -> supervisorId
            ComplaintAssignType.SITE_MANAGEMENT -> siteId
        }

    /** The body of `PUT complain/approve-complain` and `complain/reassign-complain`. */
    fun request(): ComplaintAssignmentBody = ComplaintAssignmentBody(
        complainId = complaintId,
        assignType = kind.value,
        assignTo = assignTo.takeIf { it.isNotEmpty() },
        assignmentNotes = notes.trim().takeIf { it.isNotEmpty() },
        assignToUserIds = memberIds.takeIf { kind == ComplaintAssignType.ROLE && it.isNotEmpty() },
    )

    /**
     * Picks the role the complaint was made for once [roles] are known: by its name, else by its
     * id. A role that may not handle complaints, or is gone, is not picked and is named instead.
     */
    fun withOriginalRole(complaint: Complaint, roles: List<AssignableRole>): ComplaintAssignmentDraft {
        val loaded = copy(roles = roles, rolesLoading = false)
        val name = complaint.assignToRoleData?.roleName.orEmpty()
        val id = complaint.assignToRoleId.orEmpty()
        val role = when {
            name.isNotEmpty() -> roles.firstOrNull { it.roleName == name }
            id.isNotEmpty() -> roles.firstOrNull { it.id == id }
            else -> return loaded
        }
        if (role == null || !role.canHandleComplaints) {
            return loaded.copy(originalRoleLacksPermission = true, originalRoleName = name.ifEmpty { role?.roleName.orEmpty() })
        }
        return loaded.withRole(role)
    }

    companion object {
        fun of(complaint: Complaint) = ComplaintAssignmentDraft(
            complaintId = complaint.id.orEmpty(),
            complainType = ComplaintType.of(complaint.complainType),
            notes = complaint.assignmentNotes?.trim().orEmpty(),
        )

        /** The notes take at most this many characters. */
        const val NOTES_LIMIT = 500
    }
}

@Serializable
data class ComplaintAssignmentBody(
    val complainId: String,
    val assignType: Int,
    val assignTo: String? = null,
    val assignmentNotes: String? = null,
    val assignToUserIds: List<String>? = null,
)
