package solutions.maham.testing

import java.io.IOException
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.export.PictureFileStore
import solutions.maham.core.location.FoundPlace
import solutions.maham.core.location.PlaceFinder
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.SiteRepository
import solutions.maham.core.repository.SiteSupervisorRepository
import solutions.maham.core.site.RegeneratedSiteQr
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteDraft
import solutions.maham.core.site.SiteQuery
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorDraft
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery

/** A site server over lists the test keeps. It remembers every call as a short text, and every query and body. */
class ScriptedSiteRepository : SiteRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<SiteQuery>()
    val created = mutableListOf<SiteDraft>()
    val updated = mutableListOf<Pair<String, SiteDraft>>()

    var rows: (SiteQuery) -> List<Site> = { emptyList() }
    var details: suspend (String) -> Site = { id -> Site(id = id) }
    var regenerated: suspend (String) -> RegeneratedSiteQr = { id -> RegeneratedSiteQr(qrKey = "$id.new", siteId = id) }

    /** Thrown by every change (save, delete, switch) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun sites(page: Int, pageSize: Int, query: SiteQuery): Page<Site> {
        calls += "sites($page)"
        queries += query
        val all = rows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun site(siteId: String): Site {
        calls += "site($siteId)"
        return details(siteId)
    }

    override suspend fun create(draft: SiteDraft) {
        change("create")
        created += draft
    }

    override suspend fun update(siteId: String, draft: SiteDraft) {
        change("update($siteId)")
        updated += siteId to draft
    }

    override suspend fun delete(siteId: String) = change("delete($siteId)")

    override suspend fun toggleStatus(siteId: String) = change("toggleStatus($siteId)")

    override suspend fun regenerateQr(siteId: String): RegeneratedSiteQr {
        calls += "regenerateQr($siteId)"
        return regenerated(siteId)
    }
}

/** A site supervisor server over lists the test keeps. It remembers every call as a short text, and every query and body. */
class ScriptedSiteSupervisorRepository : SiteSupervisorRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<SiteSupervisorQuery>()
    val created = mutableListOf<SiteSupervisorDraft>()
    val updated = mutableListOf<Pair<String, SiteSupervisorDraft>>()

    var rows: (SiteSupervisorQuery) -> List<SiteSupervisor> = { emptyList() }
    var details: suspend (String) -> SiteSupervisor = { id -> SiteSupervisor(id = id) }
    var policies: suspend () -> List<LeavePolicyOption> = { emptyList() }

    /** Thrown by every change (save, delete, switch) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun supervisors(page: Int, pageSize: Int, query: SiteSupervisorQuery): Page<SiteSupervisor> {
        calls += "supervisors($page)"
        queries += query
        val all = rows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun supervisor(supervisorId: String): SiteSupervisor {
        calls += "supervisor($supervisorId)"
        return details(supervisorId)
    }

    override suspend fun create(draft: SiteSupervisorDraft) {
        change("create")
        created += draft
    }

    override suspend fun update(supervisorId: String, draft: SiteSupervisorDraft) {
        change("update($supervisorId)")
        updated += supervisorId to draft
    }

    override suspend fun delete(supervisorId: String) = change("delete($supervisorId)")

    override suspend fun toggleStatus(supervisorId: String) = change("toggleStatus($supervisorId)")

    override suspend fun leavePolicies(): List<LeavePolicyOption> {
        calls += "leavePolicies"
        return policies()
    }
}

/** Finds the places the test lists for each query, and remembers what it was asked. */
class FakePlaceFinder(var places: (String) -> List<FoundPlace> = { emptyList() }) : PlaceFinder {
    val asked = mutableListOf<Pair<String, Int>>()

    override suspend fun search(query: String, limit: Int): List<FoundPlace> {
        asked += query to limit
        return places(query).take(limit)
    }
}

/** Keeps the pictures it is asked to save; [opens] tells whether the phone could show them. */
class FakePictureFileStore(var opens: Boolean = true, var failure: IOException? = null) : PictureFileStore {
    val saved = mutableListOf<Pair<String, Int>>()

    override suspend fun savePng(bytes: ByteArray, fileName: String): Boolean {
        failure?.let { throw it }
        saved += fileName to bytes.size
        return opens
    }
}
