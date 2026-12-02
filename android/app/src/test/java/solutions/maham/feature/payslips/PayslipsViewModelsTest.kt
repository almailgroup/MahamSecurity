package solutions.maham.feature.payslips

import java.io.IOException
import kotlin.time.Instant
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Payslip
import solutions.maham.core.network.ApiException
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedPayslipRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

// 15:00 on the 12th of March 2026 in Kuwait.
private val NOW = Instant.parse("2026-03-12T12:00:00Z")

@OptIn(ExperimentalCoroutinesApi::class)
class PayslipsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val guard = testUser(AccountType.GUARD).copy(
        id = "account-1",
        attendanceTimezone = "Asia/Kuwait",
        createdAt = Instant.parse("2023-01-05T08:00:00Z"),
        guardDetails = GuardDetails(user = "guard-user-1", joinDate = Instant.parse("2025-10-14T08:00:00Z")),
    )

    @Test
    fun `it opens on this year with the months from the join month to now`() = runTest {
        val viewModel = PayslipsViewModel(signedInSession(guard), TestTime(NOW))

        val state = viewModel.state.value
        assertEquals(listOf(2026, 2025), state.years)
        assertEquals(2026, state.selectedYear)
        assertEquals(listOf(3, 2, 1), state.months)
        assertEquals("guard-user-1", state.subjectId)
    }

    @Test
    fun `choosing a year shows its months and closes the sheet`() = runTest {
        val viewModel = PayslipsViewModel(signedInSession(guard), TestTime(NOW))
        viewModel.openYearPicker()
        assertTrue(viewModel.state.value.showsYearPicker)

        viewModel.selectYear(2025)

        assertEquals(listOf(12, 11, 10), viewModel.state.value.months)
        assertFalse(viewModel.state.value.showsYearPicker)

        viewModel.selectYear(2019)
        assertEquals(2025, viewModel.state.value.selectedYear)
    }

    @Test
    fun `a site supervisor without an employee record counts from the account's creation`() = runTest {
        val supervisor = testUser(AccountType.SITE_SUPERVISOR).copy(id = "sup-1", createdAt = Instant.parse("2026-02-20T08:00:00Z"))

        val state = PayslipsViewModel(signedInSession(supervisor), TestTime(NOW)).state.value

        assertEquals(listOf(2026), state.years)
        assertEquals(listOf(3, 2), state.months)
        assertEquals("sup-1", state.subjectId)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PayslipDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayslipRepository()
    private val files = FakeExportFileStore()
    private val messenger = AppMessenger()
    private val route = PayslipDetailsRoute(subjectId = "guard-user-1", month = 2, year = 2026)

    private fun viewModel() = PayslipDetailsViewModel(route, server, files, messenger, TestTime(NOW))

    private val payslip = Payslip(id = "pay-1", month = 2, year = 2026, finalSalary = 320.0)

    @Test
    fun `it loads the month's payslip`() = runTest {
        server.answer = { _, _ -> payslip }

        val state = viewModel().state.value

        assertEquals(listOf(2 to 2026), server.requests)
        assertEquals(PayslipContent.Loaded(payslip), state.content)
        assertTrue(state.canDownload)
    }

    @Test
    fun `a month without a record offers no download`() = runTest {
        val state = viewModel().state.value

        assertEquals(PayslipContent.Empty, state.content)
        assertFalse(state.canDownload)
    }

    @Test
    fun `a failed load can be tried again`() = runTest {
        server.answer = { _, _ -> throw ApiException.NoConnection() }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.content is PayslipContent.Failed)

        server.answer = { _, _ -> payslip }
        viewModel.retry()

        assertEquals(PayslipContent.Loaded(payslip), viewModel.state.value.content)
    }

    @Test
    fun `the download saves the pdf, says so and opens it`() = runTest {
        server.answer = { _, _ -> payslip }
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.download()

        assertEquals(listOf(ScriptedPayslipRepository.Download("guard-user-1", 2, 2026)), server.downloads)
        val saved = files.saved.single()
        assertEquals("transaction_invoice_1773316800000.pdf", saved.file.name)
        assertEquals(ExportFormat.PDF, saved.file.format)
        assertEquals(listOf(saved.file), files.opened)
        assertEquals(listOf(AppMessage(uiText(R.string.transaction_invoice_downloaded), MessageKind.SUCCESS)), shown)
        assertFalse(viewModel.state.value.isDownloading)
    }

    @Test
    fun `a phone without a pdf app is told so after the file is saved`() = runTest {
        server.answer = { _, _ -> payslip }
        files.canOpen = false
        val shown = record(messenger)

        viewModel().download()

        assertEquals(
            listOf(
                AppMessage(uiText(R.string.transaction_invoice_downloaded), MessageKind.SUCCESS),
                AppMessage(uiText(R.string.export_open_unavailable), MessageKind.ERROR),
            ),
            shown,
        )
    }

    @Test
    fun `a refused or unsaved download is reported as failed`() = runTest {
        server.answer = { _, _ -> payslip }
        val shown = record(messenger)
        val viewModel = viewModel()

        server.downloadAnswer = { throw httpFailure(406, "You do not have the required permissions to access this module.") }
        viewModel.download()
        server.downloadAnswer = { "%PDF".encodeToByteArray() }
        files.saveFailure = IOException("disk full")
        viewModel.download()

        val failed = AppMessage(uiText(R.string.download_failed), MessageKind.ERROR)
        assertEquals(listOf(failed, failed), shown)
        assertTrue(files.saved.isEmpty())
    }

    @Test
    fun `a second tap while downloading starts nothing`() = runTest {
        server.answer = { _, _ -> payslip }
        val gate = CompletableDeferred<ByteArray>()
        server.downloadAnswer = { gate.await() }
        val viewModel = viewModel()

        viewModel.download()
        assertTrue(viewModel.state.value.isDownloading)
        viewModel.download()
        gate.complete("%PDF".encodeToByteArray())

        assertEquals(1, server.downloads.size)
        assertFalse(viewModel.state.value.isDownloading)
    }

    @Test
    fun `an ended session shows nothing`() = runTest {
        server.answer = { _, _ -> payslip }
        server.downloadAnswer = { throw ApiException.SessionEnded() }
        val shown = record(messenger)

        viewModel().download()

        assertTrue(shown.isEmpty())
    }
}
