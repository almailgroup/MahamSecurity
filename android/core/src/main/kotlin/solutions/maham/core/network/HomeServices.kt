package solutions.maham.core.network

import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.RunningSchedule

internal interface HomeService {

    @GET("dashboard/get-dashboard")
    suspend fun dashboard(): ApiResult<DashboardData>

    /** Answers `data: null` with a message when no schedule is running. */
    @GET("scheduling/running-schedule")
    suspend fun runningSchedule(): ApiResult<RunningSchedule>

    @GET("scheduling/assigned-schedules")
    suspend fun assignedShifts(@QueryMap query: Map<String, String>): ApiResult<List<AssignedShift>>

    @GET("attendance/daily-attendance/user-list")
    suspend fun attendance(@QueryMap query: Map<String, String>): ApiResult<List<DailyAttendance>>

    @GET("scheduling/employee-availability")
    suspend fun employeeAvailability(@QueryMap query: Map<String, String>): ApiResult<List<EmployeeAvailability>>
}

internal interface NotificationService {

    @GET("notification/list")
    suspend fun list(@QueryMap query: Map<String, String>): ApiResult<List<AppNotification>>

    @PUT("notification/read")
    suspend fun read(@Query("notificationId") notificationId: String): ApiResult<Unit>

    @PUT("notification/read-all")
    suspend fun readAll(): ApiResult<Unit>

    @DELETE("notification/delete")
    suspend fun delete(@Query("notificationId") notificationId: String): ApiResult<Unit>

    @DELETE("notification/delete-all")
    suspend fun deleteAll(): ApiResult<Unit>

    /** An empty token would switch the device's notifications off on the server; the app never sends one. */
    @POST("notification/push-token")
    suspend fun addPushToken(@Body body: PushTokenBody): ApiResult<Unit>
}

@Serializable
internal data class PushTokenBody(val pushToken: String, val deviceId: String)
