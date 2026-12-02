package solutions.maham.core.note

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Note
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile

/** The files a note takes: documents and photos, five of at most 30 MB, picked from the phone's files. */
val NOTE_FILE_RULES = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = 5)

/**
 * The notes screen of one viewer: which tabs it shows, what each tab asks for and what may be
 * done there, as the Flutter screen decides it.
 *
 * @property userId the signed-in user, whose own notes may be changed and deleted.
 * @property siteId the site the screen was opened for from the site's details; null otherwise.
 */
class NoteRules(private val access: Access, private val userId: String?, private val siteId: String? = null) {

    private val accountType: AccountType?
        get() = access.accountType

    /** A company role needs `employee_list_notes`; the screen is refused without it. */
    val canView: Boolean
        get() = access.allows(Permission.EMPLOYEE_LIST_NOTES)

    /** The tabs, by the account type of who wrote the notes. One tab draws no tab bar. */
    val tabs: List<AccountType>
        get() = when {
            siteId != null -> listOf(AccountType.SITE_MANAGEMENT, AccountType.SITE_SUPERVISOR, AccountType.GUARD)
            accountType == AccountType.COMPANY -> COMPANY_TABS
            accountType == AccountType.SITE_SUPERVISOR -> listOf(AccountType.SITE_SUPERVISOR, AccountType.GUARD)
            accountType == AccountType.COMPANY_ROLE -> if (canView) COMPANY_TABS else listOf(AccountType.COMPANY)
            else -> listOf(AccountType.GUARD)
        }

    /** What the list of [tab] asks for. */
    fun query(tab: AccountType, search: String?): NoteQuery = NoteQuery(userType = tab.value, siteId = siteId, search = search)

    /**
     * Who may write a note on [tab]: the company on its own tab, a site supervisor on theirs,
     * and an employee. A company role never writes one here.
     */
    fun canAdd(tab: AccountType): Boolean = when (accountType) {
        AccountType.COMPANY -> tab == AccountType.COMPANY
        AccountType.SITE_SUPERVISOR -> tab == AccountType.SITE_SUPERVISOR
        AccountType.GUARD -> true
        else -> false
    }

    /** Only the writer changes or deletes a note. */
    fun canChange(note: Note): Boolean = !userId.isNullOrEmpty() && note.creatorId == userId

    /** The empty list of the viewer's own tab invites them to write the first note. */
    fun invitesToAdd(tab: AccountType): Boolean =
        (accountType == AccountType.COMPANY && tab == AccountType.COMPANY) ||
            (accountType == AccountType.SITE_SUPERVISOR && tab == AccountType.SITE_SUPERVISOR)

    /** The site of a note is shown on the site tabs, except to a site supervisor, unless it is the writer's name. */
    fun showsSite(note: Note, tab: AccountType): Boolean {
        val site = note.siteName?.takeIf { it.isNotEmpty() } ?: return false
        return (tab == AccountType.SITE_MANAGEMENT || tab == AccountType.SITE_SUPERVISOR) &&
            accountType != AccountType.SITE_SUPERVISOR &&
            site != note.creatorName
    }

    /** The employee of a note is shown on the employee tab, except to the employee, unless it is the writer's name. */
    fun showsEmployee(note: Note, tab: AccountType): Boolean {
        val employee = note.employeeName?.takeIf { it.isNotEmpty() } ?: return false
        return tab == AccountType.GUARD && accountType != AccountType.GUARD && employee != note.creatorName
    }

    private companion object {
        val COMPANY_TABS = listOf(AccountType.COMPANY, AccountType.SITE_MANAGEMENT, AccountType.SITE_SUPERVISOR, AccountType.GUARD)
    }
}

/**
 * What a list of notes asks for.
 *
 * @property userType the account type of who wrote the notes.
 * @property search matched by the server against the title and the description.
 */
data class NoteQuery(val userType: Int, val siteId: String? = null, val search: String? = null)

/**
 * The add and edit form of a note. A title and a description are required.
 *
 * @property noteId null for a new note.
 * @property date the day of the note being edited, kept as it is; a new note is dated when it is saved.
 * @property storedFiles the files of the note being edited that are kept; [newFiles] the picked ones.
 */
data class NoteDraft(
    val noteId: String? = null,
    val title: String = "",
    val description: String = "",
    val date: Instant? = null,
    val storedFiles: List<AttachedFile> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val isEditing: Boolean
        get() = noteId != null

    val titleMissing: Boolean
        get() = title.isBlank()

    val descriptionMissing: Boolean
        get() = description.isBlank()

    val isValid: Boolean
        get() = !titleMissing && !descriptionMissing

    val fileCount: Int
        get() = storedFiles.size + newFiles.size

    /**
     * The body of `POST note/note-add-update`.
     *
     * @param now the moment a new note is dated with.
     * @param uploaded the stored paths of [newFiles], in the same order.
     */
    fun request(now: Instant, uploaded: List<NoteFileBody>): NoteRequest = NoteRequest(
        noteId = noteId,
        title = title.trim(),
        description = description.trim(),
        date = (date ?: now).toString(),
        documents = storedFiles.mapNotNull(NoteFileBody::kept) + uploaded,
    )

    companion object {
        fun of(note: Note): NoteDraft = NoteDraft(
            noteId = note.id,
            title = note.title.orEmpty(),
            description = note.description.orEmpty(),
            date = note.date,
            storedFiles = note.documents.filter { !it.fileUrl.isNullOrBlank() },
        )
    }
}

/**
 * A file of a note's save request, as the Flutter `UploadFileResponse` writes it: the stored path
 * under both names the server reads.
 */
@Serializable
data class NoteFileBody(
    val path: String,
    val fileUrl: String,
    val name: String,
    val size: Long,
    val type: String? = null,
    val thumbnail: String? = null,
) {
    companion object {
        /** What the Flutter form calls a file it has just uploaded. */
        const val UPLOADED_TYPE = "document"

        fun uploaded(path: String, file: LocalFile) = NoteFileBody(path, path, file.name, file.size, UPLOADED_TYPE)

        /** A stored file that is kept, sent again with what the server knows of it; null without a path. */
        fun kept(file: AttachedFile): NoteFileBody? {
            val path = file.fileUrl?.takeIf { it.isNotBlank() } ?: return null
            val name = file.name?.takeIf { it.isNotBlank() } ?: ""
            return NoteFileBody(path, path, name, (file.bytes ?: 0).toLong(), file.mediaType, file.thumbnail)
        }
    }
}

/**
 * @property noteId null for a new note.
 * @property date an ISO instant; the server keeps the day it falls on in the company's zone.
 */
@Serializable
data class NoteRequest(
    val noteId: String? = null,
    val title: String,
    val description: String,
    val date: String,
    @SerialName("document") val documents: List<NoteFileBody>,
)
