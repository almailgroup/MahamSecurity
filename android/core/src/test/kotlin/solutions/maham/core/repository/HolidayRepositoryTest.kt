package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of the holiday settings, against a scripted server. */
class HolidayRepositoryTest {

    private val server = MockWebServer()
    private lateinit var repository: HolidayRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultHolidayRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun theList_isPaged_andDropsRowsWithoutAnId() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """{"message":"ok","data":[{"_id":"h-1","title":"National Day","date":"2027-02-24T21:00:00.000Z"},{"title":"Lost"}],
                |"meta":{"total":4}}""".trimMargin(),
            ),
        )

        val page = repository.holidays(2, 20)

        server.takeRequest().assertCall("GET", "/api/holiday-setting/get-holiday-setting?page=2&limit=20")
        assertEquals(listOf("h-1"), page.items.map { it.id })
        assertEquals(Instant.parse("2027-02-24T21:00:00Z"), page.items.single().date)
        assertEquals(4, page.total)
    }

    @Test
    fun addingAndRemoving_shareOneCall() = runBlocking {
        repeat(2) { server.enqueue(encryptedResponse("""{"message":"ok","data":{}}""")) }

        repository.addHoliday("National Day", LocalDate.of(2027, 2, 25))
        repository.deleteHoliday("h-1")

        server.takeRequest().run {
            assertCall("POST", "/api/holiday-setting/add-holiday-setting")
            assertBody("""{"holidays":[{"title":"National Day","date":"2027-02-25"}]}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/holiday-setting/add-holiday-setting")
            assertBody("""{"removeHolidays":["h-1"],"holidays":[]}""")
        }
    }
}
