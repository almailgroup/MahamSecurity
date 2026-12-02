package solutions.maham.core.incident

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.Address
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.IncidentParty
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.core.model.IncidentType
import solutions.maham.core.network.ApiJson
import solutions.maham.core.task.TaskTextError

class IncidentFormTest {

    private val now = Instant.parse("2026-12-02T10:00:00Z")
    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val upload = FileBody.uploaded("document/new.jpg", "new.jpg", 5, "document")

    @Test
    fun `a new report needs a type, a subject and a description, and a site for a site supervisor`() {
        var draft = IncidentReportDraft.add(requiresSite = true, now = now)
        assertFalse(draft.isValid)
        draft = draft.copy(incidentTypeId = "t-1", subject = "Fire", subjectTouched = true, description = "Smoke seen", descriptionTouched = true)
        assertTrue(draft.siteMissing)
        draft = draft.copy(siteId = "s-1")
        assertTrue(draft.isValid)
        assertEquals(TaskTextError.TOO_SHORT, draft.copy(description = "Smoke").descriptionError)
        // Untouched, a stored short description passes until the button checks it strictly.
        val stored = draft.copy(description = "Smoke", descriptionTouched = false)
        assertNull(stored.descriptionError)
        assertEquals(TaskTextError.TOO_SHORT, stored.checked().descriptionError)
    }

    @Test
    fun `a picked moment is read on the company's clock and never lies ahead`() {
        val draft = IncidentReportDraft.add(requiresSite = false, now = now)
        assertEquals(Instant.parse("2026-12-01T06:30:00Z"), draft.withDate(LocalDate.of(2026, 12, 1), LocalTime.of(9, 30), kuwait, now).incidentDate)
        assertEquals(now, draft.withDate(LocalDate.of(2026, 12, 2), LocalTime.of(23, 0), kuwait, now).incidentDate)
        assertEquals("2026-12-02T10:00:00.000Z", IncidentReportDraft.isoText(now))
    }

    @Test
    fun `a new report sends the place the phone found and both empty answers`() {
        val place = DevicePlace(29.3, 48.0, PlaceAddress("Block 1, Kuwait City", "Block 1", "Kuwait City", "Capital", "Kuwait", ""))
        val draft = IncidentReportDraft.add(requiresSite = false, now = now).copy(
            incidentTypeId = "t-1",
            subject = " Fire ",
            description = " Smoke in the lobby ",
            location = IncidentLocation.of(place),
        )
        val sent = ApiJson.encodeToJsonElement(IncidentReportBody.serializer(), draft.request(listOf(upload)))
        assertEquals(
            Json.parseToJsonElement(
                """{"subject":"Fire","description":"Smoke in the lobby","incidentTypeId":"t-1","incidentDate":"2026-12-02T10:00:00.000Z",
                   "document":[{"path":"document/new.jpg","fileUrl":"document/new.jpg","name":"new.jpg","size":5,"type":"document"}],
                   "address":{"fullAddress":"Block 1, Kuwait City","country":"Kuwait","state":"Capital","city":"Kuwait City",
                   "street":"Block 1","coordinates":[29.3,48.0],"displayAddress":"Block 1, Kuwait City"},
                   "latitude":"29.3","longitude":"48.0","siteResponse":{},"companyResponse":{}}""",
            ),
            sent,
        )
        val unnamed = IncidentLocation.of(DevicePlace(1.5, 2.5, null))
        assertEquals("", unnamed.address?.fullAddress)
        assertNull(unnamed.fullAddress)
    }

    @Test
    fun `a change keeps the stored files it lists and names the removed ones`() {
        val kept = AttachedFile(id = "d-1", name = "a.pdf", fileUrl = "document/a.pdf", fileType = "document", fileSize = 9)
        val dropped = AttachedFile(id = "d-2", fileUrl = "document/b.pdf")
        val report = IncidentReport(
            id = "i-1",
            incidentType = IncidentType(id = "t-1"),
            subject = "Fire",
            description = "Smoke in the lobby",
            createdAt = Instant.parse("2026-12-01T08:00:00Z"),
            document = listOf(kept, dropped),
            siteId = IncidentParty(id = "s-1"),
            address = Address(fullAddress = "Lobby"),
            location = GeoPoint(coordinates = listOf(48.0, 29.3)),
        )
        val draft = IncidentReportDraft.edit(report, requiresSite = true, now = now)
        assertEquals(Instant.parse("2026-12-01T08:00:00Z"), draft.incidentDate)
        assertEquals("s-1", draft.siteId)
        val body = draft.withoutExistingFile(dropped).request(listOf(upload))
        assertEquals("i-1", body.incidentReportId)
        assertEquals(listOf("d-2"), body.removeDocument)
        assertEquals(listOf(FileBody("document/a.pdf", "document/a.pdf", "a.pdf", 9, "document"), upload), body.document)
        assertEquals("29.3", body.latitude)
        assertEquals("Lobby", body.address?.fullAddress)
        assertEquals("s-1", body.siteId)
    }

    @Test
    fun `the answer form starts from the latest answer of the viewer's side`() {
        val report = IncidentReport(
            id = "i-1",
            companyResponse = listOf(IncidentResponseEntry(action = "underInvestigation", response = "Looking", document = listOf(AttachedFile(fileUrl = "document/c.jpg")))),
        )
        val company = IncidentResponseDraft.of(report, forSite = false)
        assertTrue(company.isEdit)
        assertEquals(listOf(IncidentAction.UNDER_INVESTIGATION, IncidentAction.CLOSE), company.actions)
        assertEquals(IncidentAction.UNDER_INVESTIGATION, company.action)
        assertEquals("Looking", company.response)
        assertEquals(1, company.fileCount)

        val site = IncidentResponseDraft.of(report, forSite = true)
        assertFalse(site.isEdit)
        assertEquals(IncidentAction.PENDING, site.action)
        assertEquals("", site.response)
        assertEquals(TaskTextError.REQUIRED, site.responseError)

        // An answer whose state is no longer offered starts on the first offered one.
        val closedBefore = IncidentReport(id = "i-2", siteResponse = listOf(IncidentResponseEntry(action = "pending", response = "x")), siteStatus = "pending")
        assertEquals(IncidentAction.PENDING, IncidentResponseDraft.of(closedBefore, forSite = true).action)
    }

    @Test
    fun `the answer sends the kept files with the new ones, and none when there are none`() {
        val draft = IncidentResponseDraft(
            reportId = "i-1",
            forSite = false,
            isEdit = false,
            action = IncidentAction.CLOSE,
            response = " Done ",
            keptFiles = listOf(AttachedFile(name = "c.jpg", fileUrl = "document/c.jpg", type = "document", size = 3)),
        )
        assertEquals(
            IncidentResponseBody("i-1", "close", "Done", listOf(FileBody("document/c.jpg", "document/c.jpg", "c.jpg", 3, "document"), upload)),
            draft.request(listOf(upload)),
        )
        assertNull(draft.copy(keptFiles = emptyList()).request(emptyList()).document)
        assertEquals(TaskTextError.TOO_SHORT, draft.copy(response = "x", responseTouched = true).responseError)
    }

    @Test
    fun `an assignment to a role needs members and sends the role's code`() {
        val draft = IncidentAssignmentDraft.of(IncidentReport(id = "i-1"))
        assertEquals(IncidentAssignTarget.ROLE, draft.target)
        assertFalse(draft.canSubmit)
        val ops = AssignableRole(id = "r-1", roleName = "Ops", roleCode = "")
        val picked = draft.withRole(ops).copy(membersLoading = false).toggleMember("u-1").copy(notes = " call first ")
        assertTrue(picked.canSubmit)
        assertEquals(
            IncidentAssignmentBody(
                incidentReportId = "i-1",
                assignType = 4,
                roleCode = "Ops",
                assignToRoleId = "r-1",
                assignToUserIds = listOf("u-1"),
                assignmentNotes = "call first",
            ),
            picked.request(),
        )
        assertFalse(picked.toggleMember("u-1").canSubmit)
    }

    @Test
    fun `an assignment to Site Management goes to the report's site, else to the one picked`() {
        val known = IncidentAssignmentDraft.of(IncidentReport(id = "i-1", siteId = IncidentParty(id = "s-1", name = "North"), assignType = 6))
        assertEquals(IncidentAssignTarget.SITE_MANAGEMENT, known.target)
        assertEquals(IncidentAssignmentBody(incidentReportId = "i-1", assignType = 6, assignToSiteManagementId = "s-1"), known.request())

        val unknown = IncidentAssignmentDraft.of(IncidentReport(id = "i-2")).withTarget(IncidentAssignTarget.SITE_MANAGEMENT)
        assertNull(unknown.request())
        assertEquals("s-2", unknown.copy(siteId = "s-2").request()?.assignToSiteManagementId)
    }
}
