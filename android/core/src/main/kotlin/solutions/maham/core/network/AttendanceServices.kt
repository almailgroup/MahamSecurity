package solutions.maham.core.network

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.model.SiteOption

internal interface AttendanceService {

    /** For a guard and a site supervisor. Refusals come as HTTP 400, 404, 409 or 422 with a translated text. */
    @POST("attendance/check-in")
    suspend fun checkIn(@Body body: PunchBody): ApiResult<Unit>

    @POST("attendance/check-out")
    suspend fun checkOut(@Body body: PunchBody): ApiResult<Unit>

    /** From a guard and a site supervisor, for the check-in that is still open. */
    @POST("attendance/selfie-verification")
    suspend fun verifySelfie(@Body body: SelfieVerificationBody): ApiResult<Unit>

    /** From a guard only. Refused once the reminder's time is over, with a translated text. */
    @POST("selfie-reminders/upload")
    suspend fun answerSelfieReminder(@Body body: SelfieReminderAnswerBody): ApiResult<Unit>
}

/** The body of `attendance/selfie-verification`; the server needs every member. */
@Serializable
internal data class SelfieVerificationBody(
    val attendanceId: String,
    val selfieImage: String,
    val latitude: Double,
    val longitude: Double,
)

/**
 * The body of `selfie-reminders/upload`. Members that are null are left out: the server counts
 * an empty selfie or reason as given.
 *
 * @property coordinates longitude first, then latitude.
 */
@Serializable
internal data class SelfieReminderAnswerBody(
    val selfieReminderId: String,
    val selfieImage: String? = null,
    val coordinates: List<Double>? = null,
    val reason: String? = null,
)

/**
 * The body of both punches. A check-in carries [schedulingId] and [checkInImage], a check-out
 * [attendanceId] and [checkOutImage]. Members that are null are left out.
 *
 * @property coordinates longitude first, then latitude.
 */
@Serializable
internal data class PunchBody(
    val schedulingId: String? = null,
    val attendanceId: String? = null,
    val deviceInfo: String? = null,
    val address: String? = null,
    val city: String? = null,
    val state: String? = null,
    val country: String? = null,
    val street: String? = null,
    val zipcode: String? = null,
    val checkInImage: String? = null,
    val checkOutImage: String? = null,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val coordinates: List<Double>,
    val qrKey: String? = null,
)

internal interface UploadService {

    /** Answers one entry per requested file, in the same order. */
    @POST("upload/get-upload-signed-url")
    suspend fun signedUrls(@Body body: SignedUrlRequest): ApiResult<List<SignedUpload>>

    /** Answers `{ "thumbnail": { "s3Key": key } }`. */
    @POST("upload/generate-s3-thumbnail")
    suspend fun generateThumbnail(@Body body: ThumbnailRequest): ApiResult<JsonElement>

    @POST("upload/delete-s3-file")
    suspend fun delete(@Body body: DeleteFilesRequest): ApiResult<Unit>
}

@Serializable
internal data class DeleteFilesRequest(val fileKey: List<String>)

@Serializable
internal data class SignedUrlRequest(val files: List<UploadFileRequest>)

@Serializable
internal data class UploadFileRequest(val fileName: String, val fileType: String, val folderName: String)

/**
 * @property fileKey the storage key the file will have; this is what other requests refer to.
 * @property url where to PUT the bytes. It stops working a minute after it was issued.
 */
@Serializable
internal data class SignedUpload(
    @Serializable(with = LenientStringSerializer::class) val fileKey: String? = null,
    @Serializable(with = LenientStringSerializer::class) val url: String? = null,
)

@Serializable
internal data class ThumbnailRequest(val s3Key: String)

internal interface AttendanceDayService {

    /**
     * The days of the employees and site supervisors, newest first, with `meta.total`. Without
     * dates the server answers the last thirty days. A company role needs `attendance_list`.
     */
    @GET("attendance/daily-attendance/list")
    suspend fun days(@QueryMap query: Map<String, String>): ApiResult<List<DailyAttendance>>

    @GET("attendance/daily-attendance/get-one")
    suspend fun day(@Query("attendanceId") attendanceId: String): ApiResult<DailyAttendance>

    /** The same days as [days], every page of them, as an Excel or PDF file. Not encrypted. */
    @Streaming
    @GET("attendance/daily-attendance/export-list")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    /**
     * Removes one check-in of a day. For a site supervisor the server files a request to
     * remove it instead, which the company answers. A company role needs `attendance_list`,
     * `attendance_upsert_manual` or `attendance_delete`.
     */
    @DELETE("attendance/delete_attendance")
    suspend fun deleteRecord(@Query("_id") recordId: String): ApiResult<Unit>
}

internal interface LookupService {

    // `isPermission` lets an account read the list as the content of a picker without holding
    // the permission to manage sites or employees.
    @GET("site/site-list?isPermission=true")
    suspend fun sites(): ApiResult<List<SiteOption>>

    /** The path is spelled as the server spells it. */
    @GET("gaurd/guard-list?isPermission=true")
    suspend fun employees(): ApiResult<List<EmployeeOption>>
}
