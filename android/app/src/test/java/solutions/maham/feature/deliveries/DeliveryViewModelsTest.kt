package solutions.maham.feature.deliveries

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryProofError
import solutions.maham.core.delivery.DeliveryProofMode
import solutions.maham.core.delivery.DeliveryRecords
import solutions.maham.core.delivery.DeliveryStatus
import solutions.maham.core.delivery.DeliveryTypeNameError
import solutions.maham.core.delivery.DeliveryTypeStatusFilter
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryPerson
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedDeliveryRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun deliveryUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private val photo = LocalFile(path = "/cache/picked/box.jpg", name = "box.jpg", mimeType = "image/jpeg", size = 12)

private val food = DeliveryType(id = "t-1", title = LocalizedText(mapOf("en" to "Food")))

@OptIn(ExperimentalCoroutinesApi::class)
class DeliveryListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedDeliveryRepository()
    private val lookups = ScriptedLookupRepository()
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/box.jpg" } }
    private val records = DeliveryRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission) =
        DeliveryListViewModel(server, lookups, uploads, records, signedInSession(deliveryUser(type), *permissions), TestTime(NOW), messenger)

    @Test
    fun `a company role needs delivery_list to read and delivery_view to open`() = runTest {
        assertFalse(viewModel(AccountType.COMPANY_ROLE).state.value.rights.canView)
        assertTrue(server.queries.isEmpty())

        server.rows = listOf(Delivery(id = "d-1"))
        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.DELIVERY_LIST)
        reader.open(reader.state.value.list.items.single())
        assertNull(records.delivery("d-1"))

        val viewer = viewModel(AccountType.COMPANY_ROLE, Permission.DELIVERY_LIST, Permission.DELIVERY_VIEW)
        viewer.open(viewer.state.value.list.items.single())
        assertEquals(DeliveryListEvent.OpenDetails("d-1"), viewer.events.first())
    }

    @Test
    fun `a guard reports a parcel with a type, a comment and a photo`() = runTest {
        val shown = record(messenger)
        server.types = listOf(food)
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.create()
        val sheet = viewModel.state.value.proof!!
        assertEquals(DeliveryProofMode.REPORT_RECEIVED, sheet.draft.mode)
        assertEquals(food, sheet.draft.type)

        viewModel.saveProof()
        assertEquals(DeliveryProofError.COMMENT_REQUIRED, viewModel.state.value.proof?.error)
        viewModel.proofForm.comment.type(" Box at gate ")
        viewModel.saveProof()
        assertEquals(DeliveryProofError.ATTACHMENT_REQUIRED, viewModel.state.value.proof?.error)
        viewModel.proofForm.onFilesPicked(listOf(photo))
        viewModel.saveProof()

        val created = server.created.single()
        assertEquals("t-1", created.typeId)
        assertEquals("Box at gate", created.comment)
        assertNull(created.expectedAt)
        assertEquals(listOf("document/box.jpg"), created.documents.map { it.fileUrl })
        assertNull(viewModel.state.value.proof)
        assertEquals(uiText(R.string.delivery_saved), shown.last().text)
    }

    @Test
    fun `a full form takes no sixth file`() = runTest {
        server.types = listOf(food)
        val viewModel = viewModel(AccountType.GUARD)
        viewModel.create()
        viewModel.proofForm.onFilesPicked((1..5).map { photo.copy(path = "/p$it.jpg", name = "p$it.jpg") })

        assertFalse(viewModel.proofForm.makeRoomForFile())
        assertTrue(viewModel.state.value.proof!!.tooManyFiles)
    }

    @Test
    fun `nobody but a guard and the site creates`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)
        viewModel.create()
        assertNull(viewModel.state.value.proof)
    }

    @Test
    fun `the filter offers the active types and, to the company side, the sites`() = runTest {
        server.types = listOf(food, DeliveryType(id = "t-2", isActive = DeliveryType.INACTIVE))
        val company = viewModel(AccountType.COMPANY)

        company.openFilter()
        val sheet = company.state.value.filterSheet!!
        assertEquals(listOf("t-1"), sheet.types.map { it.id })
        assertTrue(sheet.showsSite)
        company.chooseStatus(DeliveryStatus.RECEIVED)
        company.chooseType(food)
        company.chooseFromDate(LocalDate.of(2026, 12, 1))
        company.applyFilter()

        val filter = server.queries.last().filter
        assertEquals(DeliveryStatus.RECEIVED, filter.status)
        assertEquals("t-1", filter.type?.id)
        assertEquals(LocalDate.of(2026, 12, 1), filter.fromDate)
        assertTrue(company.state.value.filter.isApplied)

        val guard = viewModel(AccountType.GUARD)
        guard.openFilter()
        assertFalse(guard.state.value.filterSheet!!.showsSite)
        assertEquals(listOf("sites"), lookups.calls)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class DeliveryDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedDeliveryRepository()
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/box.jpg" } }
    private val records = DeliveryRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission) = DeliveryDetailsViewModel(
        "d-1", server, uploads, records, signedInSession(deliveryUser(type), *permissions), testMediaUrls, TestTime(NOW), messenger,
    )

    private fun parcel(status: DeliveryStatus, guardId: String? = null) =
        Delivery(id = "d-1", status = status.value, guard = guardId?.let { DeliveryPerson(it, "Omar") })

    @Test
    fun `a guard accepts a waiting parcel with an optional comment`() = runTest {
        val shown = record(messenger)
        server.rows = listOf(parcel(DeliveryStatus.WAITING_FOR_GUARD))
        server.afterStep = { parcel(DeliveryStatus.EXPECTED, guardId = "user-5") }
        val viewModel = viewModel(AccountType.GUARD)
        assertTrue(viewModel.state.value.steps.canAccept)

        viewModel.openStep(DeliveryCommentStep.ACCEPT)
        viewModel.sendStep()

        assertEquals("accept(d-1, )", server.calls.last())
        assertNull(viewModel.state.value.dialog)
        assertEquals(uiText(R.string.delivery_accepted_message), shown.last().text)
        assertEquals(1, records.version.value)
        // Now it is the guard's: received and transfer.
        assertTrue(viewModel.state.value.steps.canReceive && viewModel.state.value.steps.canTransfer)
    }

    @Test
    fun `the assigned guard marks the parcel received with proof`() = runTest {
        server.rows = listOf(parcel(DeliveryStatus.EXPECTED, guardId = "user-5"))
        server.afterStep = { parcel(DeliveryStatus.RECEIVED, guardId = "user-5") }
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.openReceived()
        assertEquals(DeliveryProofMode.MARK_RECEIVED, viewModel.state.value.proof?.draft?.mode)
        viewModel.proofForm.comment.type("At gate")
        viewModel.proofForm.onFilesPicked(listOf(photo))
        viewModel.saveReceived()

        assertEquals("received(d-1, At gate, 1)", server.calls.last())
        assertNull(viewModel.state.value.proof)
        assertFalse(viewModel.state.value.steps.hasAny)
        assertTrue(viewModel.state.value.steps.showsClientNote)
    }

    @Test
    fun `a transfer needs a guard and sends the comment`() = runTest {
        server.rows = listOf(parcel(DeliveryStatus.EXPECTED, guardId = "user-5"))
        server.guards = listOf(DeliveryPerson("g-2", "Ali"))
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.openTransfer()
        assertEquals(listOf("g-2"), viewModel.state.value.transfer?.guards?.map { it.id })
        viewModel.sendTransfer()
        assertTrue(viewModel.state.value.transfer!!.missingGuard)

        viewModel.chooseGuard(server.guards.single())
        viewModel.comment.type("Shift over")
        viewModel.sendTransfer()

        assertEquals("assign(d-1, g-2, Shift over)", server.calls.last())
        assertNull(viewModel.state.value.transfer)
    }

    @Test
    fun `a refused transfer keeps the sheet open`() = runTest {
        server.rows = listOf(parcel(DeliveryStatus.EXPECTED, guardId = "user-5"))
        server.guards = listOf(DeliveryPerson("g-2", "Ali"))
        server.changeFailure = httpFailure(400, "Your shift has not ended")
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.openTransfer()
        viewModel.chooseGuard(server.guards.single())
        viewModel.sendTransfer()

        assertFalse(viewModel.state.value.transfer!!.isSending)
    }

    @Test
    fun `the company side reads only, and a role needs delivery_view`() = runTest {
        server.rows = listOf(parcel(DeliveryStatus.RECEIVED, guardId = "g-1"))
        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        assertFalse(supervisor.state.value.steps.hasAny)
        assertTrue(supervisor.state.value.steps.showsViewOnlyNote)
        supervisor.openStep(DeliveryCommentStep.COMPLETE)
        assertNull(supervisor.state.value.dialog)

        val blind = viewModel(AccountType.COMPANY_ROLE, Permission.DELIVERY_LIST)
        assertFalse(blind.state.value.canView)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class DeliveryTypesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedDeliveryRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission) =
        DeliveryTypesViewModel(server, signedInSession(deliveryUser(type), *permissions), messenger)

    @Test
    fun `a role needs its keys to see, add and change types`() = runTest {
        assertFalse(viewModel(AccountType.COMPANY_ROLE).state.value.canView)
        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.DELIVERY_TYPE_LIST)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canAdd || reader.state.value.canUpdate)
        reader.add()
        assertNull(reader.state.value.form)
    }

    @Test
    fun `a new type needs every language, and the first missing one is shown`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        viewModel.add()
        viewModel.names.getValue(AppLanguage.ENGLISH).type("Food")
        viewModel.names.getValue(AppLanguage.ARABIC).type("طعام")

        viewModel.saveForm()

        assertEquals(AppLanguage.HINDI, viewModel.state.value.form?.language)
        assertEquals(DeliveryTypeNameError.REQUIRED, viewModel.state.value.nameError)
        assertTrue(server.savedTypes.isEmpty())

        viewModel.names.getValue(AppLanguage.HINDI).type("भोजन")
        viewModel.names.getValue(AppLanguage.URDU).type("کھانا")
        viewModel.saveForm()

        assertEquals(listOf(null to mapOf("en" to "Food", "ar" to "طعام", "hi" to "भोजन", "ur" to "کھانا")), server.savedTypes)
        assertNull(viewModel.state.value.form)
    }

    @Test
    fun `editing fills in the stored names and switching flips the type in place`() = runTest {
        val stored = food.copy(title = LocalizedText(mapOf("en" to "Food", "ar" to "طعام", "hi" to "भोजन", "ur" to "کھانا")))
        server.types = listOf(stored)
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.edit(viewModel.state.value.list.items.single())
        assertEquals("طعام", viewModel.names.getValue(AppLanguage.ARABIC).text.toString())
        viewModel.saveForm()
        assertEquals("t-1", server.savedTypes.single().first)

        viewModel.askToToggle(viewModel.state.value.list.items.single())
        viewModel.confirmToggle()
        assertTrue("toggle(t-1)" in server.calls)
        assertFalse(viewModel.state.value.list.items.single().isActiveType)
    }

    @Test
    fun `the status filter narrows the list`() = runTest {
        server.types = listOf(food, DeliveryType(id = "t-2", isActive = DeliveryType.INACTIVE))
        val viewModel = viewModel(AccountType.COMPANY)
        assertEquals(2, viewModel.state.value.list.items.size)

        viewModel.openStatusFilter()
        viewModel.chooseStatus(DeliveryTypeStatusFilter.INACTIVE)
        viewModel.applyStatusFilter()

        assertEquals(listOf("t-2"), viewModel.state.value.list.items.map { it.id })
        assertTrue(server.calls.last().endsWith("2)"))
    }
}
