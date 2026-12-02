package solutions.maham.core.repository

import retrofit2.http.Body
import retrofit2.http.POST
import solutions.maham.core.feedback.FeedbackRequest
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall

/** "Give Feedback": what every account type can send about the app. Throws [ApiException]. */
fun interface FeedbackRepository {
    suspend fun send(request: FeedbackRequest)
}

internal interface FeedbackService {
    @POST("feedback/add-feedback")
    suspend fun send(@Body body: FeedbackRequest): ApiResult<Unit>
}

class DefaultFeedbackRepository(client: ApiClient) : FeedbackRepository {

    private val service: FeedbackService = client.create()

    override suspend fun send(request: FeedbackRequest) {
        apiCall { service.send(request) }
    }
}
