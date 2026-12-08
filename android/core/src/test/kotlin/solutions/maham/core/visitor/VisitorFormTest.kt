package solutions.maham.core.visitor

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.country.Countries
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.model.VisitorVehicle
import solutions.maham.core.network.ApiJson
import solutions.maham.core.task.LocalFile

class VisitorFormTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val photo = LocalFile(path = "/cache/picked/a.jpg", name = "a.jpg", mimeType = "image/jpeg", size = 10)
    private val page = VisitorFile(fileUrl = "document/civil.jpg", fileSize = 10)

    /** A new visitor that can be sent: a name, a mobile number, a purpose, a civil ID with a page and notes. */
    private fun ready() = VisitorDraft.add(siteId = "s-1").copy(
        name = "Sara Ali",
        mobile = "55512345",
        purpose = VisitorPurpose.MEETING,
        civilId = "123456789012",
        newCivilIdFiles = listOf(photo),
        notes = "At gate",
    )

    private fun json(request: VisitorRequest): JsonObject =
        ApiJson.encodeToJsonElement(VisitorRequest.serializer(), request).jsonObject

    @Test
    fun aCompleteNewVisitor_isValid() {
        assertTrue(ready().isValid)
    }

    @Test
    fun aMobileNumberOrAnEmail_isRequired_andWhatIsTypedMustBeRight() {
        val none = ready().copy(mobile = "")
        assertFalse(none.hasMobileOrEmail)
        assertFalse(none.isValid)
        assertTrue(none.copy(email = "sara@example.com").isValid)
        assertEquals(VisitorTextError.INVALID_EMAIL, none.copy(email = "sara@").emailError)
        assertFalse(ready().copy(email = "sara@").isValid)
        assertEquals(VisitorTextError.INVALID_MOBILE, ready().copy(mobile = "123").mobileError)
        assertFalse(ready().copy(mobile = "123").isValid)
    }

    @Test
    fun aCivilIdOrAPassport_isRequired_withTheirPages() {
        val neither = ready().copy(civilId = "", newCivilIdFiles = emptyList())
        assertFalse(neither.civilIdOrPassportValid)
        assertFalse(neither.isValid)

        val shortCivil = ready().copy(civilId = "12345")
        assertEquals(VisitorTextError.CIVIL_ID_LENGTH, shortCivil.civilIdError)
        assertFalse(shortCivil.isValid)

        val withoutPage = ready().copy(newCivilIdFiles = emptyList())
        assertTrue(withoutPage.needsCivilIdFiles)
        assertFalse(withoutPage.isValid)
        assertTrue(withoutPage.copy(civilIdFiles = listOf(page)).isValid)

        val passport = neither.copy(passportNumber = "A12345")
        assertEquals(VisitorTextError.PASSPORT_TOO_SHORT, passport.passportError)
        val longPassport = neither.copy(passportNumber = "A1234567890")
        assertEquals(VisitorTextError.PASSPORT_TOO_LONG, longPassport.passportError)
        val goodPassport = neither.copy(passportNumber = "A1234567", newPassportFiles = listOf(photo))
        assertTrue(goodPassport.isValid)
        // A wrong passport number refuses the form even next to a good civil ID.
        assertFalse(ready().copy(passportNumber = "A1").isValid)
    }

    @Test
    fun theNameAndThePurpose_areRequired_andOtherNeedsAReason() {
        assertEquals(VisitorTextError.REQUIRED, ready().copy(name = "").nameError)
        assertEquals(VisitorTextError.INVALID_NAME, ready().copy(name = "Sara 2").nameError)
        assertFalse(ready().copy(purpose = null).isValid)
        assertFalse(ready().withPurpose(VisitorPurpose.OTHER, " a ").isValid)
        val other = ready().withPurpose(VisitorPurpose.OTHER, " Audit ")
        assertEquals("Audit", other.reason)
        assertTrue(other.isValid)
        assertEquals("", other.withPurpose(VisitorPurpose.VISITOR, "Audit").reason)
    }

    @Test
    fun aNewVisitor_needsNotesOfTwoCharacters_aChangeMayLeaveThemEmpty() {
        assertTrue(ready().notesRequired)
        assertEquals(VisitorTextError.NOTES_REQUIRED, ready().copy(notes = "   ").notesError)
        assertFalse(ready().copy(notes = "").isValid)
        assertEquals(VisitorTextError.NOTES_TOO_SHORT, ready().copy(notes = " a ").notesError)
        assertFalse(ready().copy(notes = " a ").isValid)
        assertNull(ready().copy(notes = " ab ").notesError)
        assertTrue(ready().copy(notes = " ab ").isValid)

        val changed = VisitorDraft.edit(
            Visitor(id = "v-1", name = "Sara Ali", mobile = "+965 55512345", purpose = 1, checkIn = Instant.parse("2026-12-02T05:00:00Z"), passportNumber = "A1234567"),
            kuwait,
        ).copy(passportFiles = listOf(page))
        assertFalse(changed.notesRequired)
        assertNull(changed.copy(notes = "").notesError)
        assertTrue(changed.copy(notes = "").isValid)
        assertEquals(VisitorTextError.NOTES_TOO_SHORT, changed.copy(notes = "a").notesError)
        assertFalse(changed.copy(notes = "a").isValid)
    }

    @Test
    fun vehicles_needANumberAndAPhoto_andNoNumberTwice() {
        val on = ready().withHasVehicle(true)
        assertEquals(1, on.vehicles.size)
        assertFalse(on.isValid)

        val first = on.vehicles.single().key
        val complete = on.withVehicleNo(first, "AB12").withVehiclePhoto(first, photo)
        assertTrue(complete.isValid)

        val added = complete.withVehicleAdded()
        val second = added.vehicles.last().key
        assertFalse(added.vehiclesComplete)
        val twice = added.withVehicleNo(second, " ab12 ").withVehiclePhoto(second, photo)
        assertEquals(setOf("AB12"), twice.duplicateVehicleNos)
        assertFalse(twice.isValid)

        // Off keeps the rows but no longer asks for them.
        assertTrue(on.withHasVehicle(false).isValid)
        assertEquals(1, on.withHasVehicle(false).vehicles.size)
    }

    @Test
    fun removingAKnownVehicle_namesItForTheServer() {
        val visitor = Visitor(
            id = "v-1",
            vehicles = listOf(VisitorVehicle("AB12", "document/a.jpg", "img-1"), VisitorVehicle("CD34", "document/b.jpg", "img-2")),
        )
        val draft = VisitorDraft.edit(visitor, kuwait)
        assertTrue(draft.hasVehicle)
        val removed = draft.withoutVehicle(draft.vehicles.first().key)
        assertEquals(listOf("img-1"), removed.removedVehicleIds)
        assertEquals(listOf("CD34"), removed.vehicles.map { it.vehicleNo })
        assertTrue(removed.hasVehicle)
    }

    @Test
    fun aNewVisitor_isSentAsTheFlutterFormSendsIt() {
        val draft = ready().copy(email = " sara@example.com ", notes = " At gate ").withHasVehicle(true)
        val key = draft.vehicles.single().key
        val withCar = draft.withVehicleNo(key, "AB12").withVehiclePhoto(key, photo)
        val request = withCar.addRequest(
            civilIdFiles = listOf(page),
            passportFiles = listOf(page),
            vehicles = listOf(VisitorVehicleEntry("AB12", VisitorFile(fileUrl = "document/car.jpg", fileSize = 5))),
        )

        assertEquals(
            Json.parseToJsonElement(
                """{"site":"s-1","name":"Sara Ali","mobile":"+965 55512345","email":"sara@example.com","purpose":2,"notes":"At gate",
                   "civilId":"123456789012","hasVehicle":true,
                   "vehicles":[{"vehicleNo":"AB12","vehicleImage":{"fileUrl":"document/car.jpg","fileType":"image/jpeg","fileSize":5}}],
                   "civilIdImages":[{"fileUrl":"document/civil.jpg","fileType":"image/jpeg","fileSize":10}]}""",
            ),
            json(request),
        )
    }

    @Test
    fun aChangedVisitor_sendsTheCompanyWallClock_andEmptyNumbersClearTheirPages() {
        val visitor = Visitor(
            id = "v-1",
            name = "Sara",
            mobile = "+91 9876543210",
            checkIn = Instant.parse("2026-12-02T06:15:42Z"),
            purpose = 6,
            reason = "Audit",
            passportNumber = "A1234567",
            passportImages = listOf(page),
        )
        val draft = VisitorDraft.edit(visitor, kuwait)
        assertEquals(Countries.byDialCode("91"), draft.country)
        assertEquals("9876543210", draft.mobile)
        assertEquals(LocalDate.of(2026, 12, 2), draft.checkInDate)
        assertEquals(LocalTime.of(9, 15), draft.checkInTime)
        assertTrue(draft.isValid)

        val out = draft.withCheckOutDate(LocalDate.of(2026, 12, 3))
        assertFalse(out.checkOutConsistent)
        assertFalse(out.isValid)
        val left = out.copy(checkOutTime = LocalTime.of(18, 5))

        val request = json(left.updateRequest(civilIdFiles = listOf(page), passportFiles = listOf(page), vehicles = emptyList()))
        assertEquals("v-1", request["visitorId"].toString().trim('"'))
        assertEquals("\"2026-12-02T09:15:00.000\"", request["checkIn"].toString())
        assertEquals("\"2026-12-03T18:05:00.000\"", request["checkOut"].toString())
        assertEquals("\"Audit\"", request["reason"].toString())
        assertEquals("\"\"", request["civilId"].toString())
        assertEquals("[]", request["civilIdImages"].toString())
        assertEquals(1, (request["passportImages"] as kotlinx.serialization.json.JsonArray).size)
        assertEquals("false", request["hasVehicle"].toString())
        assertNull(request["vehicles"])
        assertNull(request["site"])
    }

    @Test
    fun aNewCheckIn_takesTheCheckOutOut() {
        val draft = VisitorDraft(
            mode = VisitorFormMode.EDIT,
            checkInDate = LocalDate.of(2026, 12, 2),
            checkInTime = LocalTime.of(9, 0),
            checkOutDate = LocalDate.of(2026, 12, 2),
            checkOutTime = LocalTime.of(10, 0),
        )
        val newDay = draft.withCheckInDate(LocalDate.of(2026, 12, 4))
        assertNull(newDay.checkInTime)
        assertNull(newDay.checkOutDate)
        val newTime = draft.withCheckInTime(LocalTime.of(11, 0))
        assertNull(newTime.checkOutDate)
        assertNull(newTime.checkOutTime)
        assertNull(draft.withCheckOutDate(LocalDate.of(2026, 12, 5)).checkOutTime)
    }

    @Test
    fun anOlderRecord_givesItsSingleDocumentToTheNumberItHas() {
        val both = Visitor(id = "v", civilId = "123456789012", passportNumber = "A1234567", legacyDocuments = listOf("document/1.jpg", "document/2.jpg"))
        val draft = VisitorDraft.edit(both, kuwait)
        assertEquals(listOf("document/1.jpg"), draft.civilIdFiles.map { it.fileUrl })
        assertEquals(listOf("document/2.jpg"), draft.passportFiles.map { it.fileUrl })

        val passportOnly = VisitorDraft.edit(both.copy(civilId = null, legacyDocuments = listOf("65a1b2c3d4e5f60718293a4b", "document/1.jpg")), kuwait)
        assertEquals(listOf("document/1.jpg"), passportOnly.passportFiles.map { it.fileUrl })
    }

    @Test
    fun theFilesReadAgain_replaceThoseOfTheRow() {
        val row = Visitor(id = "v", civilId = "123456789012", vehicles = listOf(VisitorVehicle("AB12", null, "img-1")))
        val draft = VisitorDraft.edit(row, kuwait)
        assertFalse(draft.vehicles.single().hasPhoto)
        val read = row.copy(civilIdImages = listOf(page), vehicles = listOf(VisitorVehicle("AB12", "document/car.jpg", "img-1")))
        val merged = VisitorDraft.withStoredFiles(draft, read)
        assertEquals(listOf(page), merged.civilIdFiles)
        assertEquals("document/car.jpg", merged.vehicles.single().storedPhoto?.fileUrl)
    }

    @Test
    fun aStoredNumber_isSplitIntoCountryAndNumber() {
        assertEquals(PhoneNumber(Countries.default, "55512345"), PhoneNumber.parse("+965 55512345"))
        assertEquals(PhoneNumber(Countries.default, ""), PhoneNumber.parse("96555512345"))
        assertEquals(PhoneNumber(Countries.default, ""), PhoneNumber.parse(null))
    }

    @Test
    fun theFieldsLetThroughWhatTheFlutterFieldsDo() {
        assertEquals("Sara Ali. ", VisitorInput.nameCharacters("Sara1 Ali. #"))
        assertEquals("سارة", VisitorInput.nameCharacters("سارة2"))
        assertEquals("AB-12", VisitorInput.codeCharacters("ab-1 2!"))
    }

    /** A visitor inside, with everything the check-out must leave alone. */
    private val inside = Visitor(
        id = "v-1",
        name = "Sara",
        mobile = "+965 55512345",
        email = "sara@example.com",
        checkIn = Instant.parse("2026-12-02T06:15:00Z"),
        purpose = 6,
        reason = "Audit",
        notes = "At gate",
        vehicleNo = "A",
        vehicles = listOf(VisitorVehicle(vehicleNo = "AB12", imagePath = "document/car.jpg", imageId = "img-1")),
    )

    private val passportPage = VisitorFile(fileUrl = "document/passport.png", fileType = "image/png", fileSize = 2048, name = "passport.png")

    private fun checkOut(stored: Visitor, now: String = "2026-12-02T09:40:31.250Z"): JsonObject? =
        VisitorDraft.checkOutRequest(stored, Instant.parse(now), kuwait)?.let(::json)

    /** Every page is a whole file object, as the edit form sends it, never a bare record id. */
    private fun assertFileObjects(pages: JsonElement?) {
        val items = pages as JsonArray
        assertTrue(items.isNotEmpty())
        items.forEach { assertTrue(it is JsonObject && it["fileUrl"] != null) }
    }

    @Test
    fun checkOut_sendsTheStoredCivilIdWithItsPages_andTheCheckOutNowOnTheCompanyClockToTheMinute() {
        // The passport is fine too; the civil ID comes first, and only one identity is sent.
        val stored = inside.copy(civilId = "123456789012", civilIdImages = listOf(page), passportNumber = "A1234567", passportImages = listOf(passportPage))

        val request = checkOut(stored)!!

        assertEquals(
            Json.parseToJsonElement(
                """{"visitorId":"v-1","checkOut":"2026-12-02T12:40:00.000","civilId":"123456789012",
                   "civilIdImages":[{"fileUrl":"document/civil.jpg","fileType":"image/jpeg","fileSize":10}]}""",
            ),
            request,
        )
        assertFileObjects(request["civilIdImages"])
    }

    @Test
    fun checkOut_sendsTheStoredPassportWithItsPages_whenThereIsNoCivilId() {
        val request = checkOut(inside.copy(passportNumber = " A1234567 ", passportImages = listOf(passportPage, page)))!!

        assertEquals(
            Json.parseToJsonElement(
                """{"visitorId":"v-1","checkOut":"2026-12-02T12:40:00.000","passportNumber":"A1234567",
                   "passportImages":[{"fileUrl":"document/passport.png","fileType":"image/png","fileSize":2048,"name":"passport.png"},
                                     {"fileUrl":"document/civil.jpg","fileType":"image/jpeg","fileSize":10}]}""",
            ),
            request,
        )
        assertFileObjects(request["passportImages"])
    }

    @Test
    fun checkOut_fallsBackToThePassport_whenTheCivilIdIsNotUsable() {
        val passport = inside.copy(passportNumber = "A1234567", passportImages = listOf(passportPage))
        val expected = setOf("visitorId", "checkOut", "passportNumber", "passportImages")

        // Too short, not only digits, or without a page.
        assertEquals(expected, checkOut(passport.copy(civilId = "12345", civilIdImages = listOf(page)))?.keys)
        assertEquals(expected, checkOut(passport.copy(civilId = "12345678901A", civilIdImages = listOf(page)))?.keys)
        assertEquals(expected, checkOut(passport.copy(civilId = "123456789012"))?.keys)
    }

    @Test
    fun checkOut_takesTheSingleDocumentOfAnOlderRecord_asTheEditFormLoadsIt() {
        val older = inside.copy(civilId = "123456789012", legacyDocuments = listOf("document/old.jpg"))

        val request = checkOut(older)!!

        assertEquals(
            Json.parseToJsonElement(
                """{"visitorId":"v-1","checkOut":"2026-12-02T12:40:00.000","civilId":"123456789012",
                   "civilIdImages":[{"fileUrl":"document/old.jpg","fileType":"image/jpeg","fileSize":0}]}""",
            ),
            request,
        )
        assertEquals(VisitorDraft.edit(older, kuwait).civilIdFiles, VisitorDraft.checkOutRequest(older, Instant.parse("2026-12-02T09:40:31Z"), kuwait)?.civilIdImages)
    }

    @Test
    fun checkOut_isNull_withoutACivilIdOrPassportTheServerTakes() {
        assertNull(checkOut(inside))
        // A civil ID the server refuses, and no passport.
        assertNull(checkOut(inside.copy(civilId = "12345", civilIdImages = listOf(page))))
        // Numbers without pages.
        assertNull(checkOut(inside.copy(civilId = "123456789012", passportNumber = "A1234567")))
        // A passport too short, too long or with a sign the server refuses.
        assertNull(checkOut(inside.copy(passportNumber = "A12345", passportImages = listOf(passportPage))))
        assertNull(checkOut(inside.copy(passportNumber = "A1234567890", passportImages = listOf(passportPage))))
        assertNull(checkOut(inside.copy(passportNumber = "AB-12345", passportImages = listOf(passportPage))))
        // More pages than the server keeps.
        assertNull(checkOut(inside.copy(civilId = "123456789012", civilIdImages = listOf(page, page, page))))
        // Record ids of the list are not files: an older record with only those has no page.
        assertNull(checkOut(inside.copy(civilId = "123456789012", legacyDocuments = listOf("65a1b2c3d4e5f60718293a4b"))))
    }

    @Test
    fun checkOut_crossesMidnightOnTheCompanyClock() {
        val request = checkOut(inside.copy(civilId = "123456789012", civilIdImages = listOf(page)), now = "2026-12-02T21:05:59Z")!!

        assertEquals("\"2026-12-03T00:05:00.000\"", request["checkOut"].toString())
    }

    @Test
    fun aCheckOutAtNow_isSetOnTheCompanyClockToTheMinute() {
        val draft = VisitorDraft.edit(inside, kuwait).withCheckOutAt(Instant.parse("2026-12-02T21:05:59Z"), kuwait)

        assertEquals(LocalDate.of(2026, 12, 3), draft.checkOutDate)
        assertEquals(LocalTime.of(0, 5), draft.checkOutTime)
        assertTrue(draft.checkOutConsistent)
    }

    @Test
    fun aStoredOneCharacterLegacyVehicleNo_doesNotBlockTheSave_andIsNotSentOnAChange() {
        val stored = Visitor(
            id = "v-1",
            name = "Sara",
            mobile = "+965 55512345",
            checkIn = Instant.parse("2026-12-02T06:15:00Z"),
            purpose = 2,
            civilId = "123456789012",
            civilIdImages = listOf(page),
            vehicleNo = "A",
        )
        val draft = VisitorDraft.edit(stored, kuwait)
        assertEquals("A", draft.legacyVehicleNo)
        assertTrue(draft.isValid)

        val request = json(draft.updateRequest(civilIdFiles = draft.civilIdFiles, passportFiles = draft.passportFiles, vehicles = emptyList()))

        assertEquals("\"v-1\"", request["visitorId"].toString())
        assertFalse(request.containsKey("vehicleNo"))
    }
}
