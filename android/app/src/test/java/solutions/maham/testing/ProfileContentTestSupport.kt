package solutions.maham.testing

import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.bulletin.BulletinListQuery
import solutions.maham.core.bulletin.BulletinRequest
import solutions.maham.core.feedback.FeedbackRequest
import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.Note
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.model.SiteOption
import solutions.maham.core.note.NoteQuery
import solutions.maham.core.note.NoteRequest
import solutions.maham.core.paging.Page
import solutions.maham.core.profile.AccountProfileBody
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileChangeRequestBody
import solutions.maham.core.profileupdate.ProfileUpdateQuery
import solutions.maham.core.repository.AccountDeleteRequestRepository
import solutions.maham.core.repository.BulletinRepository
import solutions.maham.core.repository.FeedbackRepository
import solutions.maham.core.repository.NoteRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.ProfileUpdateRequestRepository
import solutions.maham.feature.editprofile.FaceDetector

/** A news and announcement server that answers as the test sets it and remembers what it was asked. */
class ScriptedBulletinRepository : BulletinRepository {

    var rows: List<Bulletin> = emptyList()
    var roles: List<RoleTemplate> = emptyList()
    var failure: Exception? = null

    val queries = mutableListOf<Pair<BulletinKind, BulletinListQuery>>()
    val saved = mutableListOf<Pair<BulletinKind, BulletinRequest>>()
    val deleted = mutableListOf<Pair<BulletinKind, String>>()
    val toggled = mutableListOf<Pair<BulletinKind, String>>()
    var roleCalls = 0

    private fun fail() = failure?.let { throw it }

    override suspend fun bulletins(kind: BulletinKind, page: Int, pageSize: Int, query: BulletinListQuery): Page<Bulletin> {
        queries += kind to query
        return Page(if (page == 1) rows else emptyList())
    }

    override suspend fun roles(): List<RoleTemplate> {
        roleCalls++
        return roles
    }

    override suspend fun save(kind: BulletinKind, request: BulletinRequest) {
        fail()
        saved += kind to request
    }

    override suspend fun delete(kind: BulletinKind, id: String) {
        fail()
        deleted += kind to id
    }

    override suspend fun toggleStatus(kind: BulletinKind, id: String) {
        fail()
        toggled += kind to id
    }
}

class ScriptedFeedbackRepository : FeedbackRepository {
    val sent = mutableListOf<FeedbackRequest>()
    var failure: Exception? = null

    override suspend fun send(request: FeedbackRequest) {
        failure?.let { throw it }
        sent += request
    }
}

class ScriptedAccountDeleteRequestRepository : AccountDeleteRequestRepository {

    data class Query(val search: String?, val requesterUserType: Int?)

    var rows: List<AccountDeleteRequest> = emptyList()
    var failure: Exception? = null
    val queries = mutableListOf<Query>()
    val approved = mutableListOf<String>()
    val rejected = mutableListOf<Pair<String, String>>()

    override suspend fun requests(page: Int, pageSize: Int, search: String?, requesterUserType: Int?): Page<AccountDeleteRequest> {
        queries += Query(search, requesterUserType)
        return Page(if (page == 1) rows else emptyList())
    }

    override suspend fun approve(requestId: String) {
        failure?.let { throw it }
        approved += requestId
    }

    override suspend fun reject(requestId: String, reason: String) {
        failure?.let { throw it }
        rejected += requestId to reason
    }
}

class ScriptedProfileUpdateRequestRepository : ProfileUpdateRequestRepository {

    var rows: List<ProfileUpdateRequest> = emptyList()
    var details: Map<String, ProfileUpdateRequest> = emptyMap()
    var sites: List<SiteOption> = emptyList()
    var failure: Exception? = null
    val queries = mutableListOf<ProfileUpdateQuery>()
    val requested = mutableListOf<String>()
    val approved = mutableListOf<String>()
    val rejected = mutableListOf<Pair<String, String>>()
    var siteCalls = 0

    override suspend fun requests(page: Int, pageSize: Int, query: ProfileUpdateQuery): Page<ProfileUpdateRequest> {
        queries += query
        return Page(if (page == 1) rows else emptyList())
    }

    override suspend fun request(requestId: String): ProfileUpdateRequest {
        requested += requestId
        failure?.let { throw it }
        return details.getValue(requestId)
    }

    override suspend fun approve(requestId: String) {
        failure?.let { throw it }
        approved += requestId
    }

    override suspend fun reject(requestId: String, reason: String) {
        failure?.let { throw it }
        rejected += requestId to reason
    }

    override suspend fun sites(): List<SiteOption> {
        siteCalls++
        return sites
    }
}

class ScriptedNoteRepository : NoteRepository {

    var rows: List<Note> = emptyList()
    var failure: Exception? = null
    val queries = mutableListOf<NoteQuery>()
    val saved = mutableListOf<NoteRequest>()
    val deleted = mutableListOf<String>()

    override suspend fun notes(page: Int, pageSize: Int, query: NoteQuery): Page<Note> {
        queries += query
        return Page(if (page == 1) rows else emptyList())
    }

    override suspend fun save(request: NoteRequest) {
        failure?.let { throw it }
        saved += request
    }

    override suspend fun delete(noteId: String) {
        failure?.let { throw it }
        deleted += noteId
    }
}

class ScriptedProfileRepository : ProfileRepository {

    var nationalities: List<Nationality> = emptyList()
    var failure: Exception? = null
    var currentToken = "t-current"
    var newToken = "t-new"

    val updates = mutableListOf<AccountProfileBody>()
    val changeRequests = mutableListOf<ProfileChangeRequestBody>()
    val currentCodes = mutableListOf<CredentialKind>()
    val newCodes = mutableListOf<Triple<CredentialKind, String, String>>()

    override suspend fun updateProfile(body: AccountProfileBody) {
        failure?.let { throw it }
        updates += body
    }

    override suspend fun requestChanges(body: ProfileChangeRequestBody) {
        failure?.let { throw it }
        changeRequests += body
    }

    override suspend fun sendCodeToCurrent(kind: CredentialKind): String {
        currentCodes += kind
        failure?.let { throw it }
        return currentToken
    }

    override suspend fun sendCodeToNew(kind: CredentialKind, verifiedToken: String, value: String): String {
        newCodes += Triple(kind, verifiedToken, value)
        failure?.let { throw it }
        return newToken
    }

    override suspend fun nationalities(): List<Nationality> = nationalities
}

/** Finds a face in every photo until told otherwise. */
class FakeFaceDetector(var hasFace: Boolean = true) : FaceDetector {
    val checked = mutableListOf<String>()

    override suspend fun hasFace(path: String): Boolean {
        checked += path
        return hasFace
    }
}
