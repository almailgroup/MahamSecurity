package solutions.maham.core.repository

import java.io.File
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import solutions.maham.core.attendance.Punch
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.decryptedBody
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

class AttendanceRepositoriesTest {

    @get:Rule
    val files = TemporaryFolder()

    private val server = MockWebServer()
    private lateinit var attendance: AttendanceRepository
    private lateinit var uploads: UploadRepository

    private val address = PlaceAddress(
        fullAddress = "Tower 4, Block 2, Sharq, Kuwait City, Al Asimah, 15000, Kuwait",
        street = "Block 2",
        city = "Kuwait City",
        state = "Al Asimah",
        country = "Kuwait",
        postalCode = "15000",
    )

    private val punch = Punch(
        deviceInfo = "samsungSM-A546E",
        position = DevicePosition(latitude = 29.3759, longitude = 47.9774),
        address = address,
        reportedPosition = DevicePosition(latitude = 29.376, longitude = 47.9775),
        qrKey = "NjRhMWIy.a3f9c2e1",
        selfieKey = "attendance-selfie/1_abc.jpg",
    )

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        attendance = DefaultAttendanceRepository(client)
        uploads = DefaultUploadRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String = "null") = encryptedResponse("""{"message":"ok","data":$data}""")

    private fun sentBody(): JsonObject = Json.parseToJsonElement(server.takeRequest().decryptedBody()).jsonObject

    @Test
    fun checkIn_sendsTheScheduleThePlaceThePhoneTheCodeAndTheSelfie() = runBlocking {
        server.enqueue(ok("""{"_id":"attendance-1"}"""))

        attendance.checkIn("schedule-1", punch)

        val request = server.takeRequest()
        request.assertCall("POST", "/api/attendance/check-in")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals(
            Json.parseToJsonElement(
                """
                {"schedulingId":"schedule-1","deviceInfo":"samsungSM-A546E",
                 "address":"Tower 4, Block 2, Sharq, Kuwait City, Al Asimah, 15000, Kuwait",
                 "city":"Kuwait City","state":"Al Asimah","country":"Kuwait","street":"Block 2","zipcode":"15000",
                 "checkInImage":"attendance-selfie/1_abc.jpg","latitude":29.376,"longitude":47.9775,
                 "coordinates":[47.9774,29.3759],"qrKey":"NjRhMWIy.a3f9c2e1"}
                """,
            ),
            Json.parseToJsonElement(request.decryptedBody()),
        )
    }

    @Test
    fun checkOut_namesTheOpenCheckInAndCarriesTheSelfieAsCheckOutImage() = runBlocking {
        server.enqueue(ok())

        attendance.checkOut("attendance-1", punch)

        val request = server.takeRequest()
        request.assertCall("POST", "/api/attendance/check-out")
        val body = Json.parseToJsonElement(request.decryptedBody()).jsonObject
        assertEquals("\"attendance-1\"", body["attendanceId"].toString())
        assertEquals("\"attendance-selfie/1_abc.jpg\"", body["checkOutImage"].toString())
        assertEquals("[47.9774,29.3759]", body["coordinates"].toString())
        assertNull(body["schedulingId"])
        assertNull(body["checkInImage"])
    }

    @Test
    fun aPunch_leavesOutWhatIsUnknownOrBlank() = runBlocking {
        server.enqueue(ok())
        val bare = Punch(
            deviceInfo = " ",
            position = DevicePosition(latitude = 29.0, longitude = 48.0),
            address = address.copy(street = "", postalCode = "", city = " "),
            reportedPosition = null,
            qrKey = "site-code",
            selfieKey = null,
        )

        attendance.checkIn("schedule-1", bare)

        assertEquals(
            setOf("schedulingId", "address", "state", "country", "coordinates", "qrKey"),
            sentBody().keys,
        )
    }

    @Test
    fun aPunch_withoutAnAddressStillSendsThePosition() = runBlocking {
        server.enqueue(ok())

        attendance.checkOut("attendance-1", punch.copy(address = null, selfieKey = null))

        assertEquals(
            setOf("attendanceId", "deviceInfo", "latitude", "longitude", "coordinates", "qrKey"),
            sentBody().keys,
        )
    }

    @Test
    fun aRefusal_carriesTheServersText() {
        server.enqueue(jsonResponse(400, """{"error":"You are not within the site location."}"""))

        val refusal = failureOf<ApiException.Http> { attendance.checkIn("schedule-1", punch) }

        assertEquals(400, refusal.status)
        assertEquals("You are not within the site location.", refusal.serverMessage)
    }

    @Test
    fun aSecondRequestWhileOneRuns_isAConflictWithTheServersText() {
        server.enqueue(jsonResponse(409, """{"error":"A request is already in progress."}"""))

        val refusal = failureOf<ApiException.Http> { attendance.checkOut("attendance-1", punch) }

        assertEquals(409, refusal.status)
        assertEquals("A request is already in progress.", refusal.serverMessage)
    }

    @Test
    fun aValidationFailure_carriesTheFieldTexts() {
        server.enqueue(jsonResponse(422, """{"error":{"street":"Street must be at most 50 characters"}}"""))

        val refusal = failureOf<ApiException.Http> { attendance.checkIn("schedule-1", punch) }

        assertEquals(mapOf("street" to "Street must be at most 50 characters"), refusal.fieldErrors)
    }

    private fun selfie(): File = files.newFile("selfie_1.jpg").apply { writeBytes(byteArrayOf(1, 2, 3, 4)) }

    @Test
    fun uploadImage_asksForAnAddressPutsTheBytesThereAndOrdersTheThumbnail() = runBlocking {
        val uploadUrl = server.url("/bucket/attendance-selfie/1_abc.jpg?signature=s").toString()
        server.enqueue(ok("""[{"fileKey":"attendance-selfie/1_abc.jpg","url":"$uploadUrl"}]"""))
        server.enqueue(MockResponse.Builder().code(200).build())
        server.enqueue(ok("""{"thumbnail":{"s3Key":"attendance-selfie/thumbnail/1_abc.jpg"}}"""))

        val key = uploads.uploadImage(selfie(), "image/jpeg", "attendance-selfie")

        assertEquals("attendance-selfie/1_abc.jpg", key)

        val signing = server.takeRequest()
        signing.assertCall("POST", "/api/upload/get-upload-signed-url")
        assertEquals(
            Json.parseToJsonElement(
                """{"files":[{"fileName":"selfie_1.jpg","fileType":"image/jpeg","folderName":"attendance-selfie"}]}""",
            ),
            Json.parseToJsonElement(signing.decryptedBody()),
        )

        val transfer = server.takeRequest()
        transfer.assertCall("PUT", "/bucket/attendance-selfie/1_abc.jpg?signature=s")
        assertEquals("image/jpeg", transfer.headers["Content-Type"])
        assertEquals("4", transfer.headers["Content-Length"])
        assertEquals(listOf<Byte>(1, 2, 3, 4), transfer.body?.toByteArray()?.toList())
        // The storage is not the API: it must see neither the session nor the API's headers.
        assertNull(transfer.headers["Authorization"])

        val thumbnail = server.takeRequest()
        thumbnail.assertCall("POST", "/api/upload/generate-s3-thumbnail")
        assertEquals("""{"s3Key":"attendance-selfie/1_abc.jpg"}""", thumbnail.decryptedBody())
    }

    @Test
    fun uploadImage_succeedsWhenOnlyTheThumbnailFails() = runBlocking {
        val uploadUrl = server.url("/bucket/x.jpg").toString()
        server.enqueue(ok("""[{"fileKey":"attendance-selfie/x.jpg","url":"$uploadUrl"}]"""))
        server.enqueue(MockResponse.Builder().code(200).build())
        server.enqueue(jsonResponse(500, """{"error":"thumbnail failed"}"""))

        assertEquals("attendance-selfie/x.jpg", uploads.uploadImage(selfie(), "image/jpeg", "attendance-selfie"))
    }

    @Test
    fun uploadImage_failsWhenTheStorageRefusesTheBytes() {
        val uploadUrl = server.url("/bucket/x.jpg").toString()
        server.enqueue(ok("""[{"fileKey":"attendance-selfie/x.jpg","url":"$uploadUrl"}]"""))
        server.enqueue(MockResponse.Builder().code(403).body("<Error><Code>AccessDenied</Code></Error>").build())

        val failure = failureOf<ApiException.Http> { uploads.uploadImage(selfie(), "image/jpeg", "attendance-selfie") }

        assertEquals(403, failure.status)
        assertNull(failure.serverMessage)
        assertEquals(2, server.requestCount)
    }

    @Test
    fun uploadImage_failsWhenTheServerNamesNoAddress() {
        server.enqueue(ok("[]"))

        failureOf<ApiException.InvalidResponse> { uploads.uploadImage(selfie(), "image/jpeg", "attendance-selfie") }
        assertEquals(1, server.requestCount)
    }
}
