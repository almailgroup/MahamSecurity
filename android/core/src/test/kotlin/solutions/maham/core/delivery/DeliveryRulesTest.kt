package solutions.maham.core.delivery

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryActivity
import solutions.maham.core.model.DeliveryDocument
import solutions.maham.core.model.DeliveryJson
import solutions.maham.core.model.DeliveryPerson
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile

class DeliveryRulesTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val file = LocalFile(path = "/cache/a.jpg", name = "a.jpg", mimeType = "image/jpeg", size = 10)

    private fun delivery(status: DeliveryStatus, guardId: String? = null) =
        Delivery(id = "d-1", status = status.value, guard = guardId?.let { DeliveryPerson(it, "Omar") })

    // Reading

    @Test
    fun aDelivery_isReadWithItsPeopleTypeFilesAndHistory() {
        val delivery = DeliveryJson.delivery(
            Json.parseToJsonElement(
                """{"_id":"d-1","origin":2,"status":"3","comment":"Box","expectedAt":"2026-12-02T09:00:00.000Z",
                   "deliveryType":{"_id":"t-1","title":{"en":"Food","ar":"طعام"},"isActive":1},
                   "guardId":{"_id":"g-1","name":"Omar"},"siteManagementId":"s-1","createdById":null,
                   "documents":[{"name":"a.jpg","fileUrl":"document/a.jpg","size":"2048"},{"name":"broken"}],
                   "activities":[{"action":4,"comment":"At gate","actorId":{"_id":"g-1","name":"Omar"},"createdAt":"2026-12-02T10:00:00Z",
                                  "documents":[{"path":"document/b.pdf","type":"application/pdf"}]}]}""",
            ),
        )!!

        assertEquals(DeliveryOrigin.EXPECTED, DeliveryOrigin.of(delivery.origin))
        assertEquals(DeliveryStatus.RECEIVED, DeliveryStatus.of(delivery.status))
        assertEquals("طعام", delivery.deliveryType?.titleFor("ar"))
        assertEquals("Food", delivery.deliveryType?.titleFor("hi"))
        assertEquals(DeliveryPerson("g-1", "Omar"), delivery.guard)
        assertEquals(DeliveryPerson("s-1"), delivery.site)
        assertNull(delivery.createdBy)
        assertEquals(listOf(DeliveryDocument(name = "a.jpg", fileUrl = "document/a.jpg", size = 2048)), delivery.documents)
        val step = delivery.activities.single()
        assertEquals("document/b.pdf", step.documents.single().fileUrl)
        assertEquals("Omar", step.actor?.name)
        assertEquals(Instant.parse("2026-12-02T09:00:00Z"), delivery.expectedAt)
    }

    @Test
    fun aTypeWithASingleTitle_isEnglish() {
        val type = DeliveryJson.type(Json.parseToJsonElement("""{"_id":"t-1","title":"Food","isActive":"2"}"""))!!
        assertEquals("Food", type.titleFor("ar"))
        assertEquals("Food", type.title.exact("en"))
        assertFalse(type.isActiveType)
    }

    // Rights and steps

    @Test
    fun aGuardReports_theSiteExpects_theRestRead() {
        assertEquals(DeliveryProofMode.REPORT_RECEIVED, DeliveryRights.of(Access(AccountType.GUARD, emptySet())).createMode)
        assertEquals(DeliveryProofMode.EXPECT, DeliveryRights.of(Access(AccountType.SITE_MANAGEMENT, emptySet())).createMode)
        val company = DeliveryRights.of(Access(AccountType.COMPANY, emptySet()))
        assertNull(company.createMode)
        assertTrue(company.showsSiteFilter && company.canView && company.canOpenDetails)
        assertFalse(DeliveryRights.of(Access(AccountType.GUARD, emptySet())).showsSiteFilter)
        val role = DeliveryRights.of(Access(AccountType.COMPANY_ROLE, setOf(Permission.DELIVERY_LIST.key)))
        assertTrue(role.canView)
        assertFalse(role.canOpenDetails)
    }

    @Test
    fun aRole_listsDeliveriesWithDeliveryList_andOpensOneWithDeliveryView() {
        fun role(vararg keys: Permission) = DeliveryRights.of(Access(AccountType.COMPANY_ROLE, keys.map { it.key }.toSet()))
        assertTrue(role(Permission.DELIVERY_LIST).canView)
        assertFalse(role(Permission.DELIVERY_VIEW).canView)
        assertTrue(role(Permission.DELIVERY_VIEW).canOpenDetails)
        assertFalse(role(Permission.DELIVERY_LIST).canOpenDetails)
    }

    @Test
    fun aRole_reachesTheTypesWithTheListOrTheAddKey_andChangesThemWithTheUpdateKey() {
        fun role(vararg keys: Permission) = DeliveryTypeRights.of(Access(AccountType.COMPANY_ROLE, keys.map { it.key }.toSet()))
        assertEquals(DeliveryTypeRights(canView = true, canAdd = false, canUpdate = false), role(Permission.DELIVERY_TYPE_LIST))
        // The server lists the types for a role that may only add them, so it reaches "Add".
        assertEquals(DeliveryTypeRights(canView = true, canAdd = true, canUpdate = false), role(Permission.DELIVERY_TYPE_ADD))
        assertEquals(DeliveryTypeRights(canView = true, canAdd = false, canUpdate = true), role(Permission.DELIVERY_TYPE_LIST, Permission.DELIVERY_TYPE_UPDATE))
        // The update key alone cannot list them; delivery_list reads them only for the list's filter.
        assertFalse(role(Permission.DELIVERY_TYPE_UPDATE).canView)
        assertFalse(role(Permission.DELIVERY_LIST).canView)
        assertEquals(DeliveryTypeRights(canView = false, canAdd = false, canUpdate = false), role())
        assertEquals(DeliveryTypeRights(canView = true, canAdd = true, canUpdate = true), DeliveryTypeRights.of(Access(AccountType.COMPANY, emptySet())))
    }

    @Test
    fun anyGuardAcceptsAWaitingParcel_onlyTheAssignedOneReceivesOrPassesItOn() {
        val waiting = DeliverySteps.of(AccountType.GUARD, "g-2", delivery(DeliveryStatus.WAITING_FOR_GUARD))
        assertTrue(waiting.canAccept)
        assertFalse(waiting.canReceive)

        val mine = DeliverySteps.of(AccountType.GUARD, "g-1", delivery(DeliveryStatus.EXPECTED, guardId = "g-1"))
        assertTrue(mine.canReceive && mine.canTransfer)
        assertFalse(mine.canAccept)

        val someoneElses = DeliverySteps.of(AccountType.GUARD, "g-2", delivery(DeliveryStatus.EXPECTED, guardId = "g-1"))
        assertFalse(someoneElses.hasAny)

        val received = DeliverySteps.of(AccountType.GUARD, "g-1", delivery(DeliveryStatus.RECEIVED, guardId = "g-1"))
        assertFalse(received.hasAny)
        assertTrue(received.showsClientNote)
    }

    @Test
    fun theSiteApprovesAReceivedParcel_andCompletesAReceivedOrApprovedOne() {
        val received = DeliverySteps.of(AccountType.SITE_MANAGEMENT, "s-1", delivery(DeliveryStatus.RECEIVED))
        assertTrue(received.canApprove && received.canComplete)
        val approved = DeliverySteps.of(AccountType.SITE_MANAGEMENT, "s-1", delivery(DeliveryStatus.APPROVED))
        assertFalse(approved.canApprove)
        assertTrue(approved.canComplete)
    }

    @Test
    fun theCompanySide_readsOnly_untilTheParcelIsCompleted() {
        listOf(AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.SITE_SUPERVISOR).forEach { type ->
            val open = DeliverySteps.of(type, "u-1", delivery(DeliveryStatus.RECEIVED))
            assertFalse(open.hasAny)
            assertTrue(open.showsViewOnlyNote)
            assertFalse(DeliverySteps.of(type, "u-1", delivery(DeliveryStatus.COMPLETED)).showsViewOnlyNote)
        }
    }

    // History

    @Test
    fun theHistoryRunsOldestFirst_andTheCreationRepeatsNoComment() {
        val created = DeliveryActivity(action = DeliveryAction.CREATED.value, comment = " Box ", createdAt = Instant.parse("2026-12-02T08:00:00Z"))
        val accepted = DeliveryActivity(action = DeliveryAction.ACCEPTED.value, createdAt = Instant.parse("2026-12-02T09:00:00Z"))
        val undated = DeliveryActivity(action = DeliveryAction.REMINDED.value)
        assertEquals(listOf(undated, created, accepted), DeliveryHistory.ordered(listOf(accepted, created, undated)))
        val parcel = Delivery(id = "d", comment = "Box")
        assertTrue(DeliveryHistory.hidesComment(created, parcel))
        assertFalse(DeliveryHistory.hidesComment(created.copy(comment = "Other"), parcel))
        assertFalse(DeliveryHistory.hidesComment(accepted.copy(comment = "Box"), parcel))
    }

    // Forms

    @Test
    fun aForm_isCheckedInTheFlutterOrder() {
        val now = Instant.parse("2026-12-02T10:00:00Z")
        val type = DeliveryType(id = "t-1")
        val report = DeliveryProofDraft(DeliveryProofMode.REPORT_RECEIVED)
        assertEquals(DeliveryProofError.TYPE_REQUIRED, report.error(now, kuwait))
        assertEquals(DeliveryProofError.COMMENT_REQUIRED, report.copy(type = type, comment = "  ").error(now, kuwait))
        assertEquals(DeliveryProofError.ATTACHMENT_REQUIRED, report.copy(type = type, comment = "Box").error(now, kuwait))
        assertNull(report.copy(type = type, comment = "Box", files = listOf(file)).error(now, kuwait))

        // Received asks for no type.
        assertNull(DeliveryProofDraft(DeliveryProofMode.MARK_RECEIVED, comment = "Box", files = listOf(file)).error(now, kuwait))

        val expect = DeliveryProofDraft(DeliveryProofMode.EXPECT, type = type, comment = "Box", files = listOf(file))
        assertEquals(DeliveryProofError.DATE_REQUIRED, expect.error(now, kuwait))
        val day = expect.copy(expectedDate = LocalDate.of(2026, 12, 2))
        assertEquals(DeliveryProofError.TIME_REQUIRED, day.error(now, kuwait))
        // 13:00 in Kuwait is 10:00 UTC: not after now.
        assertEquals(DeliveryProofError.EXPECTED_PAST, day.copy(expectedTime = LocalTime.of(13, 0)).error(now, kuwait))
        val due = day.copy(expectedTime = LocalTime.of(13, 30))
        assertNull(due.error(now, kuwait))
        assertEquals(Instant.parse("2026-12-02T10:30:00Z"), due.expectedAt(kuwait))
    }

    @Test
    fun typeNames_areRequiredInEveryLanguage_withTheFlutterRules() {
        assertEquals(DeliveryTypeNameError.REQUIRED, DeliveryTypeNames.check("  "))
        assertEquals(DeliveryTypeNameError.TOO_SHORT, DeliveryTypeNames.check("A"))
        assertEquals(DeliveryTypeNameError.TOO_LONG, DeliveryTypeNames.check("A".repeat(51)))
        assertEquals(DeliveryTypeNameError.FORMAT, DeliveryTypeNames.check("123"))
        assertEquals(DeliveryTypeNameError.FORMAT, DeliveryTypeNames.check("-Food"))
        assertEquals(DeliveryTypeNameError.FORMAT, DeliveryTypeNames.check("Food!"))
        assertNull(DeliveryTypeNames.check("Food 2_b.c-d"))
        assertNull(DeliveryTypeNames.check("طعام"))

        val names = mapOf(AppLanguage.ENGLISH to " Food ", AppLanguage.ARABIC to "طعام", AppLanguage.HINDI to "", AppLanguage.URDU to "کھانا")
        assertEquals(AppLanguage.HINDI, DeliveryTypeNames.firstInvalid(names))
        assertEquals(mapOf("en" to "Food", "ar" to "طعام", "hi" to "", "ur" to "کھانا"), DeliveryTypeNames.title(names))
    }

    @Test
    fun theFilterDaysCannotCross() {
        val filter = DeliveryFilter().withFromDate(LocalDate.of(2026, 12, 5))
        assertTrue(filter.isApplied)
        assertNull(filter.withToDate(LocalDate.of(2026, 12, 1)).fromDate)
    }

    @Test
    fun theRecordsAreClearedWithTheSession() = runBlocking {
        val records = DeliveryRecords()
        records.remember(Delivery(id = "d-1"))
        assertEquals("d-1", records.delivery("d-1")?.id)
        records.onSessionEnded()
        assertNull(records.delivery("d-1"))
    }
}
