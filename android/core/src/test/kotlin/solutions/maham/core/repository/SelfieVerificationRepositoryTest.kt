package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import solutions.maham.core.attendance.SelfieVerificationRequest
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** What the selfie a notification asks for sends, to each of the two endpoints. */
class SelfieVerificationRepositoryTest {

    private val server = MockWebServer()
    private lateinit var attendance: AttendanceRepository

    private val here = DevicePosition(latitude = 29.376, longitude = 47.9775)

    @Before
    fun setUp() {
        server.start()
        attendance = DefaultAttendanceRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok() = encryptedResponse("""{"message":"ok","data":{"attendanceId":"attendance-1"}}""")

    @Test
    fun aVisit_sendsTheCheckInTheSelfieAndWhereThePhoneIs() = runBlocking {
        server.enqueue(ok())

        attendance.verifySelfie(SelfieVerificationRequest.Visit("attendance-1", "attendance-selfie/1_abc.jpg", here))

        val request = server.takeRequest()
        request.assertCall("POST", "/api/attendance/selfie-verification")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        request.assertBody(
            """{"attendanceId":"attendance-1","selfieImage":"attendance-selfie/1_abc.jpg","latitude":29.376,"longitude":47.9775}""",
        )
    }

    @Test
    fun aReminderAnsweredWithASelfie_sendsTheCoordinatesLongitudeFirst() = runBlocking {
        server.enqueue(ok())

        attendance.verifySelfie(SelfieVerificationRequest.Reminder("reminder-1", "attendance-selfie/1_abc.jpg", here))

        val request = server.takeRequest()
        request.assertCall("POST", "/api/selfie-reminders/upload")
        request.assertBody(
            """{"selfieReminderId":"reminder-1","selfieImage":"attendance-selfie/1_abc.jpg","coordinates":[47.9775,29.376]}""",
        )
    }

    @Test
    fun aWarningAnsweredWithASelfie_sendsTheTrimmedReasonToo() = runBlocking {
        server.enqueue(ok())

        attendance.verifySelfie(
            SelfieVerificationRequest.Reminder("reminder-1", "attendance-selfie/1_abc.jpg", here, reason = "  On patrol at gate 3  "),
        )

        server.takeRequest().assertBody(
            """{"selfieReminderId":"reminder-1","selfieImage":"attendance-selfie/1_abc.jpg","coordinates":[47.9775,29.376],
               "reason":"On patrol at gate 3"}""",
        )
    }

    @Test
    fun aReminderAnsweredWithAReasonAlone_leavesOutTheSelfieAndThePosition() = runBlocking {
        server.enqueue(ok())

        attendance.verifySelfie(SelfieVerificationRequest.Reminder("reminder-1", reason = "Phone camera is broken"))

        server.takeRequest().assertBody("""{"selfieReminderId":"reminder-1","reason":"Phone camera is broken"}""")
    }

    @Test
    fun aBlankSelfieOrReason_isLeftOut() = runBlocking {
        server.enqueue(ok())

        attendance.verifySelfie(SelfieVerificationRequest.Reminder("reminder-1", selfieKey = " ", reason = "   "))

        server.takeRequest().assertBody("""{"selfieReminderId":"reminder-1"}""")
    }

    @Test
    fun aReminderWhoseTimeIsOver_carriesTheServersText() {
        server.enqueue(jsonResponse(400, """{"error":"The time to upload the selfie is over."}"""))

        val refusal = failureOf<ApiException.Http> {
            attendance.verifySelfie(SelfieVerificationRequest.Reminder("reminder-1", "attendance-selfie/1_abc.jpg", here))
        }

        assertEquals(400, refusal.status)
        assertEquals("The time to upload the selfie is over.", refusal.serverMessage)
    }

    @Test
    fun aVisitThatIsNoLongerOpen_carriesTheServersText() {
        server.enqueue(jsonResponse(404, """{"error":"No active check-in found."}"""))

        val refusal = failureOf<ApiException.Http> {
            attendance.verifySelfie(SelfieVerificationRequest.Visit("attendance-1", "attendance-selfie/1_abc.jpg", here))
        }

        assertEquals(404, refusal.status)
        assertEquals("No active check-in found.", refusal.serverMessage)
    }
}
