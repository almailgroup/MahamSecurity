package solutions.maham.core.repository

import solutions.maham.core.model.AppNotification
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.NotificationService
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams

/** The notifications of the signed-in user. Every call throws [ApiException] on failure. */
interface NotificationRepository {

    /** One page, newest first. Pages are counted from 1. */
    suspend fun list(page: Int, pageSize: Int): List<AppNotification>

    suspend fun markRead(notificationId: String)

    suspend fun markAllRead()

    suspend fun delete(notificationId: String)

    suspend fun deleteAll()
}

class DefaultNotificationRepository(client: ApiClient) : NotificationRepository {

    private val service: NotificationService = client.create()

    override suspend fun list(page: Int, pageSize: Int): List<AppNotification> =
        apiCall { service.list(queryParams { page(page, pageSize) }) }.data

    override suspend fun markRead(notificationId: String) {
        apiCall { service.read(notificationId) }
    }

    override suspend fun markAllRead() {
        apiCall { service.readAll() }
    }

    override suspend fun delete(notificationId: String) {
        apiCall { service.delete(notificationId) }
    }

    override suspend fun deleteAll() {
        apiCall { service.deleteAll() }
    }
}
