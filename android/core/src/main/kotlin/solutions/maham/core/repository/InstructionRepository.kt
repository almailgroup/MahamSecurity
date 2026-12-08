package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionDraft
import solutions.maham.core.instruction.InstructionQuery
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * The standing instructions of the company's sites. Every call throws [ApiException]; a refusal
 * carries the server's translated text, such as a title the site already has.
 */
interface InstructionRepository {

    suspend fun instructions(page: Int, pageSize: Int, query: InstructionQuery): Page<Instruction>

    /** Every instruction of [siteId], as the schedule form offers them. */
    suspend fun siteInstructions(siteId: String): List<Instruction>

    suspend fun create(draft: InstructionDraft)

    suspend fun update(instructionId: String, draft: InstructionDraft)

    suspend fun delete(instructionId: String)
}

internal interface InstructionService {

    @GET("instruction/get-instruction?isPermission=true")
    suspend fun instructions(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("instruction/create-instruction")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("instruction/update-instruction")
    suspend fun update(@Body body: JsonObject): ApiResult<Unit>

    @DELETE("instruction/delete-instruction")
    suspend fun delete(@Query("instructionId") instructionId: String): ApiResult<Unit>
}

class DefaultInstructionRepository(client: ApiClient) : InstructionRepository {

    private val service: InstructionService = client.create()

    override suspend fun instructions(page: Int, pageSize: Int, query: InstructionQuery): Page<Instruction> {
        val result = apiCall {
            service.instructions(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("siteId", query.siteId?.takeIf { it.isNotEmpty() })
                },
            )
        }
        return Page(decodeEach(result.data, Instruction.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    // No page and no limit: the server answers every instruction, where Flutter read the first ten.
    override suspend fun siteInstructions(siteId: String): List<Instruction> {
        val result = apiCall { service.instructions(queryParams { put("siteId", siteId) }) }
        return decodeEach(result.data, Instruction.serializer()).filter { !it.id.isNullOrEmpty() }
    }

    override suspend fun create(draft: InstructionDraft) {
        apiCall { service.create(draft.body(instructionId = null)) }
    }

    override suspend fun update(instructionId: String, draft: InstructionDraft) {
        apiCall { service.update(draft.body(instructionId)) }
    }

    override suspend fun delete(instructionId: String) {
        apiCall { service.delete(instructionId) }
    }
}
