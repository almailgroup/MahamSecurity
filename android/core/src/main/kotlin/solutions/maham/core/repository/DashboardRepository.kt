package solutions.maham.core.repository

import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.DashboardService
import solutions.maham.core.network.apiCall

interface DashboardRepository {

    /**
     * Today's attendance numbers and the counts of what waits for the caller. A guard has
     * nothing to approve and never asks.
     *
     * @throws ApiException on failure.
     */
    suspend fun summary(): DashboardSummary
}

class DefaultDashboardRepository(client: ApiClient) : DashboardRepository {

    private val service: DashboardService = client.create()

    override suspend fun summary(): DashboardSummary = apiCall { service.todaySummary() }.data
}
