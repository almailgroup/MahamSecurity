package solutions.maham.core.repository

import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.attendance.Punch
import solutions.maham.core.attendance.SelfieVerificationRequest
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.AttendanceDayService
import solutions.maham.core.network.AttendanceService
import solutions.maham.core.network.LookupService
import solutions.maham.core.network.PunchBody
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.SelfieReminderAnswerBody
import solutions.maham.core.network.SelfieVerificationBody
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage

/**
 * Check-in and check-out of a guard and a site supervisor. Both throw [ApiException]; a
 * refusal (wrong or foreign QR code, outside the site's radius, face not matching, outside
 * the shift's hours, already checked in, a second request while one is running) is an
 * [ApiException.Http] whose text is the server's, already translated.
 */
interface AttendanceRepository {

    /** @param schedulingId the running schedule. */
    suspend fun checkIn(schedulingId: String, punch: Punch)

    /** @param attendanceId the check-in that is still open. */
    suspend fun checkOut(attendanceId: String, punch: Punch)

    /**
     * Sends the selfie a notification asked for during a shift: for the open check-in, or in
     * answer to a selfie reminder. A refusal (outside the site's radius, face not matching, the
     * reminder's time over, no open check-in) is an [ApiException.Http] with the server's text.
     */
    suspend fun verifySelfie(request: SelfieVerificationRequest)

    /**
     * One page of the days of the employees or site supervisors, newest day first. Without
     * dates in [filter] the server answers the last thirty days.
     *
     * @param workforce whose days. A site supervisor asks for employees and receives those of
     *   the sites the supervisor is assigned to.
     */
    suspend fun days(page: Int, pageSize: Int, filter: AttendanceFilter, workforce: AttendanceWorkforce): Page<DailyAttendance>

    /** One day with everything the list sends for it. */
    suspend fun day(attendanceId: String): DailyAttendance

    /** The days [days] would list for [filter] and [workforce], all of them, as the bytes of a file. */
    suspend fun export(filter: AttendanceFilter, workforce: AttendanceWorkforce, format: ExportFormat): ByteArray

    /**
     * Removes one check-in of a day ([solutions.maham.core.model.AttendancePunch.id]). The
     * server answers a site supervisor's removal with a request for the company to approve.
     */
    suspend fun deleteRecord(recordId: String)
}

class DefaultAttendanceRepository(client: ApiClient) : AttendanceRepository {

    private val service: AttendanceService = client.create()
    private val dayService: AttendanceDayService = client.create()

    override suspend fun days(
        page: Int,
        pageSize: Int,
        filter: AttendanceFilter,
        workforce: AttendanceWorkforce,
    ): Page<DailyAttendance> = apiCall {
        dayService.days(
            queryParams {
                page(page, pageSize)
                putChoices(filter, workforce)
            },
        )
    }.toPage()

    override suspend fun day(attendanceId: String): DailyAttendance = apiCall { dayService.day(attendanceId) }.data

    override suspend fun export(filter: AttendanceFilter, workforce: AttendanceWorkforce, format: ExportFormat): ByteArray =
        apiCall {
            // Read inside the call, so that a connection lost halfway reads as no connection.
            dayService.export(
                queryParams {
                    putChoices(filter, workforce)
                    put("exportType", format.value)
                },
            ).use { it.bytes() }
        }

    override suspend fun deleteRecord(recordId: String) {
        apiCall { dayService.deleteRecord(recordId) }
    }

    // The list and its export are narrowed the same way.
    private fun QueryParams.putChoices(filter: AttendanceFilter, workforce: AttendanceWorkforce) {
        put("siteId", filter.site?.id)
        put("fromDate", filter.fromDate?.toString())
        put("toDate", filter.toDate?.toString())
        put("guardId", filter.employee?.id)
        put("status", filter.status.status)
        put("checkInTiming", filter.status.checkInTiming)
        put("assigneeUserType", workforce.accountType.value)
    }

    override suspend fun checkIn(schedulingId: String, punch: Punch) {
        apiCall { service.checkIn(punch.body().copy(schedulingId = schedulingId.sendable(), checkInImage = punch.selfieKey.sendable())) }
    }

    override suspend fun checkOut(attendanceId: String, punch: Punch) {
        apiCall { service.checkOut(punch.body().copy(attendanceId = attendanceId.sendable(), checkOutImage = punch.selfieKey.sendable())) }
    }

    override suspend fun verifySelfie(request: SelfieVerificationRequest) {
        when (request) {
            is SelfieVerificationRequest.Visit -> apiCall {
                service.verifySelfie(
                    SelfieVerificationBody(
                        attendanceId = request.attendanceId,
                        selfieImage = request.selfieKey,
                        latitude = request.position.latitude,
                        longitude = request.position.longitude,
                    ),
                )
            }
            is SelfieVerificationRequest.Reminder -> apiCall {
                service.answerSelfieReminder(
                    SelfieReminderAnswerBody(
                        selfieReminderId = request.reminderId,
                        selfieImage = request.selfieKey.sendable(),
                        coordinates = request.position?.let { listOf(it.longitude, it.latitude) },
                        reason = request.reason?.trim().sendable(),
                    ),
                )
            }
        }
    }

    private fun Punch.body() = PunchBody(
        deviceInfo = deviceInfo.sendable(),
        address = address?.fullAddress.sendable(),
        city = address?.city.sendable(),
        state = address?.state.sendable(),
        country = address?.country.sendable(),
        street = address?.street.sendable(),
        zipcode = address?.postalCode.sendable(),
        latitude = reportedPosition?.latitude,
        longitude = reportedPosition?.longitude,
        coordinates = listOf(position.longitude, position.latitude),
        qrKey = qrKey.sendable(),
    )

    // The Flutter app leaves blank texts out of the body; the server's validators refuse them.
    private fun String?.sendable(): String? = this?.takeIf { it.isNotBlank() }
}

/**
 * The lists that pickers and filters offer. Each call answers the whole list, not a page, and
 * throws [ApiException] on failure.
 */
interface LookupRepository {

    /** The sites the caller may see. */
    suspend fun sites(): List<SiteOption>

    /** The employees the caller may see. */
    suspend fun employees(): List<EmployeeOption>
}

class DefaultLookupRepository(client: ApiClient) : LookupRepository {

    private val service: LookupService = client.create()

    override suspend fun sites(): List<SiteOption> = apiCall { service.sites() }.data

    override suspend fun employees(): List<EmployeeOption> = apiCall { service.employees() }.data
}
