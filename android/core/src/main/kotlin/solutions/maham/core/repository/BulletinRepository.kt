package solutions.maham.core.repository

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.QueryMap
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.bulletin.BulletinListQuery
import solutions.maham.core.bulletin.BulletinRequest
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage

/**
 * The company's news and announcements, and those addressed to the caller. Every call throws
 * [ApiException]; a company role without the permission is refused with HTTP 406.
 */
interface BulletinRepository {

    /** One page of [kind], newest first. */
    suspend fun bulletins(kind: BulletinKind, page: Int, pageSize: Int, query: BulletinListQuery): Page<Bulletin>

    /** The roles a company item can be addressed to. */
    suspend fun roles(): List<RoleTemplate>

    /** Creates an item, or changes the one [BulletinRequest.id] names. */
    suspend fun save(kind: BulletinKind, request: BulletinRequest)

    suspend fun delete(kind: BulletinKind, id: String)

    /** Switches the item between active and inactive. */
    suspend fun toggleStatus(kind: BulletinKind, id: String)
}

internal interface BulletinService {

    @GET("{path}")
    suspend fun list(@Path("path", encoded = true) path: String, @QueryMap query: Map<String, String>): ApiResult<List<Bulletin>>

    @GET("role/role-templates")
    suspend fun roles(): ApiResult<List<RoleTemplate>>

    @POST("{path}")
    suspend fun save(@Path("path", encoded = true) path: String, @Body body: BulletinRequest): ApiResult<Unit>

    @DELETE("{path}")
    suspend fun delete(@Path("path", encoded = true) path: String, @QueryMap query: Map<String, String>): ApiResult<Unit>

    @PATCH("{path}")
    suspend fun toggleStatus(@Path("path", encoded = true) path: String, @QueryMap query: Map<String, String>): ApiResult<Unit>
}

class DefaultBulletinRepository(client: ApiClient) : BulletinRepository {

    private val service: BulletinService = client.create()

    override suspend fun bulletins(kind: BulletinKind, page: Int, pageSize: Int, query: BulletinListQuery): Page<Bulletin> = apiCall {
        val audience = query.filter.audience?.targetType
        service.list(
            kind.listPath,
            queryParams {
                page(page, pageSize)
                put("type", query.type.query)
                put("status", query.filter.status.query)
                // The Flutter app names the audience `userType`, which the server does not
                // read; `visibleTo` is what narrows the list there.
                put("userType", audience)
                put("visibleTo", audience)
                put("search", query.search)
            },
        )
    }.toPage()

    override suspend fun roles(): List<RoleTemplate> = apiCall { service.roles() }.data

    override suspend fun save(kind: BulletinKind, request: BulletinRequest) {
        apiCall { service.save(kind.savePath, request) }
    }

    override suspend fun delete(kind: BulletinKind, id: String) {
        apiCall { service.delete(kind.deletePath, mapOf(kind.idParameter to id)) }
    }

    override suspend fun toggleStatus(kind: BulletinKind, id: String) {
        apiCall { service.toggleStatus(kind.statusPath, mapOf(kind.idParameter to id)) }
    }

    private val BulletinKind.listPath: String
        get() = when (this) {
            BulletinKind.NEWS -> "news/get-news"
            BulletinKind.ANNOUNCEMENT -> "announcements/get-announcements"
        }

    private val BulletinKind.savePath: String
        get() = when (this) {
            BulletinKind.NEWS -> "news/add-update-news"
            BulletinKind.ANNOUNCEMENT -> "announcements/add-update-announcement"
        }

    private val BulletinKind.deletePath: String
        get() = when (this) {
            BulletinKind.NEWS -> "news/delete-news"
            BulletinKind.ANNOUNCEMENT -> "announcements/delete-announcement"
        }

    private val BulletinKind.statusPath: String
        get() = when (this) {
            BulletinKind.NEWS -> "news/news-status"
            BulletinKind.ANNOUNCEMENT -> "announcements/announcement-status"
        }
}
