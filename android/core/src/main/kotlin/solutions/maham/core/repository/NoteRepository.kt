package solutions.maham.core.repository

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.model.Note
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.note.NoteQuery
import solutions.maham.core.note.NoteRequest
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage

/** Notes: the ones the viewer may read, and the viewer's own to write, change and delete. Throws [ApiException]. */
interface NoteRepository {

    /** One page of notes, newest first. */
    suspend fun notes(page: Int, pageSize: Int, query: NoteQuery): Page<Note>

    /** Writes a note, or changes the one [NoteRequest.noteId] names. */
    suspend fun save(request: NoteRequest)

    suspend fun delete(noteId: String)
}

internal interface NoteService {

    @GET("note/get-notes")
    suspend fun notes(@QueryMap query: Map<String, String>): ApiResult<List<Note>>

    @POST("note/note-add-update")
    suspend fun save(@Body body: NoteRequest): ApiResult<Unit>

    @DELETE("note/delete-note")
    suspend fun delete(@Query("noteId") noteId: String): ApiResult<Unit>
}

class DefaultNoteRepository(client: ApiClient) : NoteRepository {

    private val service: NoteService = client.create()

    override suspend fun notes(page: Int, pageSize: Int, query: NoteQuery): Page<Note> = apiCall {
        service.notes(
            queryParams {
                page(page, pageSize)
                put("search", query.search?.takeIf { it.isNotEmpty() })
                put("userType", query.userType)
                put("siteId", query.siteId?.takeIf { it.isNotEmpty() })
            },
        )
    }.toPage()

    override suspend fun save(request: NoteRequest) {
        apiCall { service.save(request) }
    }

    override suspend fun delete(noteId: String) {
        apiCall { service.delete(noteId) }
    }
}
