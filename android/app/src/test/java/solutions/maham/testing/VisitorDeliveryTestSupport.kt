package solutions.maham.testing

import kotlin.time.Instant
import solutions.maham.core.delivery.DeliveryListQuery
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryDocument
import solutions.maham.core.model.DeliveryPerson
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorHistory
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.DeliveryRepository
import solutions.maham.core.repository.VisitorRepository
import solutions.maham.core.visitor.VisitorListQuery
import solutions.maham.core.visitor.VisitorRequest
import solutions.maham.feature.visitors.PlateTextReader

private fun <T> paged(all: List<T>, page: Int, pageSize: Int) = Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)

/** A visitor service over what the test keeps; it remembers every call and body. */
class ScriptedVisitorRepository : VisitorRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<VisitorListQuery>()
    val added = mutableListOf<VisitorRequest>()
    val updated = mutableListOf<VisitorRequest>()
    val scans = mutableListOf<Pair<String, String>>()

    var rows: List<Visitor> = emptyList()
    var history: suspend (String) -> VisitorHistory = { VisitorHistory(visitor = null, scans = emptyList()) }
    var scanAnswer: suspend (String) -> VisitorHistory = { code -> VisitorHistory(Visitor(id = "v-$code"), emptyList()) }

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun visitors(page: Int, pageSize: Int, query: VisitorListQuery): Page<Visitor> {
        calls += "visitors($page)"
        queries += query
        return paged(rows, page, pageSize)
    }

    override suspend fun exportVisitors(query: VisitorListQuery, format: ExportFormat): ByteArray {
        calls += "export($format)"
        queries += query
        return byteArrayOf(7)
    }

    override suspend fun history(visitorId: String): VisitorHistory {
        calls += "history($visitorId)"
        return history.invoke(visitorId)
    }

    override suspend fun add(request: VisitorRequest) {
        change("add")
        added += request
    }

    override suspend fun update(request: VisitorRequest) {
        change("update")
        updated += request
    }

    override suspend fun delete(visitorId: String) {
        change("delete($visitorId)")
    }

    override suspend fun scan(visitorId: String, location: String): VisitorHistory {
        change("scan($visitorId)")
        scans += visitorId to location
        return scanAnswer.invoke(visitorId)
    }
}

/** A plate reader that "reads" what the test tells it to and remembers the photos. */
class FakePlateTextReader(var answer: String? = null) : PlateTextReader {
    val read = mutableListOf<String>()

    override suspend fun read(path: String): String? {
        read += path
        return answer
    }
}

/** A delivery service over what the test keeps; it remembers every call and what it was given. */
class ScriptedDeliveryRepository : DeliveryRepository {

    data class Created(val typeId: String, val comment: String, val expectedAt: Instant?, val documents: List<DeliveryDocument>)

    val calls = mutableListOf<String>()
    val queries = mutableListOf<DeliveryListQuery>()
    val created = mutableListOf<Created>()
    val savedTypes = mutableListOf<Pair<String?, Map<String, String>>>()

    var rows: List<Delivery> = emptyList()
    var details: suspend (String) -> Delivery = { id -> rows.first { it.id == id } }
    var types: List<DeliveryType> = emptyList()
    var guards: List<DeliveryPerson> = emptyList()

    /** What every step answers with; the delivery as it is after the step. */
    var afterStep: (String) -> Delivery = { Delivery(id = "d-1") }

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String): Delivery {
        calls += call
        changeFailure?.let { throw it }
        return afterStep(call)
    }

    override suspend fun deliveries(page: Int, pageSize: Int, query: DeliveryListQuery): Page<Delivery> {
        calls += "deliveries($page)"
        queries += query
        return paged(rows, page, pageSize)
    }

    override suspend fun delivery(deliveryId: String): Delivery {
        calls += "delivery($deliveryId)"
        return details.invoke(deliveryId)
    }

    override suspend fun create(deliveryTypeId: String, comment: String, expectedAt: Instant?, documents: List<DeliveryDocument>): Delivery {
        val delivery = change("create")
        created += Created(deliveryTypeId, comment, expectedAt, documents)
        return delivery
    }

    override suspend fun accept(deliveryId: String, comment: String): Delivery = change("accept($deliveryId, $comment)")

    override suspend fun markReceived(deliveryId: String, comment: String, documents: List<DeliveryDocument>): Delivery =
        change("received($deliveryId, $comment, ${documents.size})")

    override suspend fun approve(deliveryId: String, comment: String): Delivery = change("approve($deliveryId, $comment)")

    override suspend fun complete(deliveryId: String, comment: String): Delivery = change("complete($deliveryId)")

    override suspend fun assignableGuards(deliveryId: String): List<DeliveryPerson> {
        calls += "guards($deliveryId)"
        return guards
    }

    override suspend fun assign(deliveryId: String, toGuardId: String, comment: String): Delivery = change("assign($deliveryId, $toGuardId, $comment)")

    override suspend fun types(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<DeliveryType> {
        calls += "types($page, $search, $isActive)"
        return paged(types.filter { isActive == null || it.isActive == isActive }, page, pageSize)
    }

    override suspend fun activeTypes(): List<DeliveryType> {
        calls += "activeTypes"
        return types.filter { it.isActiveType }
    }

    override suspend fun saveType(typeId: String?, title: Map<String, String>) {
        change("saveType")
        savedTypes += typeId to title
    }

    override suspend fun toggleType(typeId: String) {
        change("toggle($typeId)")
    }
}
