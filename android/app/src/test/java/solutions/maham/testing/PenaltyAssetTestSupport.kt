package solutions.maham.testing

import kotlinx.serialization.json.JsonObject
import solutions.maham.core.asset.AssetAssignBody
import solutions.maham.core.asset.AssetHandoverBody
import solutions.maham.core.asset.AssetListQuery
import solutions.maham.core.asset.AssetPerson
import solutions.maham.core.asset.AssetReturnBody
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.location.PlaceNamer
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.Page
import solutions.maham.core.penalty.PenaltyCreateBody
import solutions.maham.core.penalty.PenaltyListQuery
import solutions.maham.core.penalty.PenaltyPerson
import solutions.maham.core.penalty.PenaltyReviewBody
import solutions.maham.core.penalty.PenaltyRevokeBody
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.task.TaskWorkforce

/** A penalty server that answers as the test sets it and remembers what it was asked. */
class ScriptedPenaltyRepository : PenaltyRepository {

    var rows: List<Penalty> = emptyList()
    var counts: Map<TaskWorkforce, Int> = emptyMap()
    var details: Map<String, Penalty> = emptyMap()
    var options: List<PenaltyOption> = emptyList()
    var sites: List<SiteOption> = emptyList()
    var people: List<PenaltyPerson> = emptyList()
    var failure: Exception? = null

    /** The total a list answers with; none by default, as the list ends on a short page. */
    var total: (PenaltyListQuery) -> Int? = { null }

    val queries = mutableListOf<PenaltyListQuery>()
    val countCalls = mutableListOf<TaskWorkforce>()
    val exports = mutableListOf<Pair<PenaltyListQuery, ExportFormat>>()
    val created = mutableListOf<PenaltyCreateBody>()
    val reviews = mutableListOf<Pair<String, PenaltyReviewBody>>()
    val revokes = mutableListOf<Pair<String, PenaltyRevokeBody>>()
    val optionQueries = mutableListOf<Pair<String?, Int?>>()
    val savedOptions = mutableListOf<Triple<String?, Map<String, String>, Double?>>()
    val toggledOptions = mutableListOf<String>()
    val peopleCalls = mutableListOf<Triple<TaskWorkforce, String?, Boolean>>()
    val siteSearches = mutableListOf<String?>()
    val peopleSearches = mutableListOf<String?>()

    private fun fail() = failure?.let { throw it }

    override suspend fun penalties(page: Int, pageSize: Int, query: PenaltyListQuery): Page<Penalty> {
        queries += query
        fail()
        return Page(if (page == 1) rows else emptyList(), total(query))
    }

    override suspend fun pendingCount(workforce: TaskWorkforce): Int {
        countCalls += workforce
        return counts[workforce] ?: 0
    }

    override suspend fun exportPenalties(query: PenaltyListQuery, format: ExportFormat): ByteArray {
        exports += query to format
        return byteArrayOf(1)
    }

    override suspend fun penalty(penaltyId: String): Penalty {
        fail()
        return details[penaltyId] ?: rows.first { it.id == penaltyId }
    }

    override suspend fun create(body: PenaltyCreateBody) {
        fail()
        created += body
    }

    override suspend fun review(penaltyId: String, body: PenaltyReviewBody) {
        fail()
        reviews += penaltyId to body
    }

    override suspend fun revoke(penaltyId: String, body: PenaltyRevokeBody) {
        fail()
        revokes += penaltyId to body
    }

    override suspend fun options(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<PenaltyOption> {
        optionQueries += search to isActive
        return Page(if (page == 1) options else emptyList())
    }

    override suspend fun activeOptions(): List<PenaltyOption> = options

    override suspend fun saveOption(optionId: String?, title: Map<String, String>, amount: Double?) {
        fail()
        savedOptions += Triple(optionId, title, amount)
    }

    override suspend fun toggleOption(optionId: String) {
        fail()
        toggledOptions += optionId
    }

    override suspend fun sites(search: String?): List<SiteOption> {
        siteSearches += search
        return sites
    }

    override suspend fun people(workforce: TaskWorkforce, siteId: String?, forNewPenalty: Boolean, search: String?): List<PenaltyPerson> {
        peopleCalls += Triple(workforce, siteId, forNewPenalty)
        peopleSearches += search
        return people
    }
}

/** An asset server that answers as the test sets it and remembers what it was asked. */
class ScriptedAssetRepository : AssetRepository {

    var rows: List<Asset> = emptyList()
    var mine: List<Asset> = emptyList()
    var details: Map<String, Asset> = emptyMap()
    var categories: List<AssetCategory> = emptyList()
    var assignable: List<Asset> = emptyList()
    var sites: List<SiteOption> = emptyList()
    var supervisors: List<AssetPerson> = emptyList()
    var employees: List<AssetPerson> = emptyList()
    var colleagues: List<AssetPerson> = emptyList()
    var failure: Exception? = null

    val calls = mutableListOf<String>()
    val queries = mutableListOf<AssetListQuery>()
    val categoryQueries = mutableListOf<Pair<String?, Int?>>()
    val savedCategories = mutableListOf<Pair<String?, String>>()
    val saved = mutableListOf<Pair<String?, JsonObject>>()
    val assigned = mutableListOf<AssetAssignBody>()
    val returned = mutableListOf<Pair<String, AssetReturnBody>>()
    val handedOver = mutableListOf<Pair<String, AssetHandoverBody>>()
    val activeChanges = mutableListOf<Pair<String, Int>>()
    val deleted = mutableListOf<String>()
    val assignableStatuses = mutableListOf<AssetStatus?>()
    val employeeSites = mutableListOf<String?>()
    val supervisorSites = mutableListOf<String>()

    private fun fail() = failure?.let { throw it }

    override suspend fun categories(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<AssetCategory> {
        categoryQueries += search to isActive
        return Page(if (page == 1) categories else emptyList())
    }

    override suspend fun activeCategories(): List<AssetCategory> {
        calls += "activeCategories"
        return categories.filter { it.isActive == 1 }
    }

    override suspend fun saveCategory(categoryId: String?, title: String) {
        fail()
        savedCategories += categoryId to title
    }

    override suspend fun toggleCategory(categoryId: String) {
        fail()
        calls += "toggleCategory($categoryId)"
    }

    override suspend fun assets(page: Int, pageSize: Int, query: AssetListQuery): Page<Asset> {
        calls += "assets"
        queries += query
        return Page(if (page == 1) rows else emptyList())
    }

    override suspend fun myAssets(page: Int, pageSize: Int, search: String?): Page<Asset> {
        calls += "myAssets"
        return Page(if (page == 1) mine else emptyList())
    }

    override suspend fun assignableAssets(status: AssetStatus?): List<Asset> {
        assignableStatuses += status
        return assignable
    }

    override suspend fun asset(assetId: String): Asset {
        calls += "asset($assetId)"
        fail()
        return details[assetId] ?: (rows + mine).first { it.id == assetId }
    }

    override suspend fun save(assetId: String?, body: JsonObject) {
        fail()
        saved += assetId to body
    }

    override suspend fun setActive(assetId: String, isActive: Int) {
        fail()
        activeChanges += assetId to isActive
    }

    override suspend fun delete(assetId: String) {
        fail()
        deleted += assetId
    }

    override suspend fun assign(body: AssetAssignBody) {
        fail()
        assigned += body
    }

    override suspend fun returnAsset(assetId: String, body: AssetReturnBody) {
        fail()
        returned += assetId to body
    }

    override suspend fun handOver(assetId: String, body: AssetHandoverBody) {
        fail()
        handedOver += assetId to body
    }

    override suspend fun handoverColleagues(): List<AssetPerson> = colleagues

    override suspend fun sites(): List<SiteOption> {
        calls += "sites"
        return sites
    }

    override suspend fun siteSupervisors(siteId: String): List<AssetPerson> {
        supervisorSites += siteId
        return supervisors
    }

    override suspend fun employees(siteId: String?): List<AssetPerson> {
        employeeSites += siteId
        return employees
    }
}

/** Names every place as the test says. */
class FakePlaceNamer(var address: String? = null, var countryCode: String = "") : PlaceNamer {
    val asked = mutableListOf<DevicePosition>()

    override suspend fun addressOf(position: DevicePosition): PlaceAddress? {
        asked += position
        return address?.let { PlaceAddress(fullAddress = it, street = "", city = "", state = "", country = "", postalCode = "", countryCode = countryCode) }
    }
}
