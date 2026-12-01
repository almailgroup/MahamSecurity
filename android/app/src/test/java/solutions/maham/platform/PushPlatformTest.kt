package solutions.maham.platform

import android.Manifest
import android.app.Application
import androidx.test.core.app.ApplicationProvider
import java.io.IOException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.SavedFile

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
class PushPlatformTest {

    private val application = ApplicationProvider.getApplicationContext<Application>()

    @Test
    fun `the notification question is asked once per start, and only while it is unanswered`() {
        shadowOf(application).denyPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val permission = NotificationPermission(application)

        assertTrue(permission.shouldAskAtStart())
        assertFalse(permission.shouldAskAtStart())

        shadowOf(application).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        assertFalse(NotificationPermission(application).shouldAskAtStart())
    }

    @Test
    @Config(sdk = [32])
    fun `before Android 13 there is no question to ask`() {
        assertFalse(NotificationPermission(application).shouldAskAtStart())
    }

    @Test
    fun `a screen waits while another permission question is open`() = runTest {
        val prompts = PermissionPrompts()
        var asked = false
        prompts.opened()

        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) {
            prompts.awaitNoneOpen()
            asked = true
        }
        assertFalse(asked)

        prompts.closed()
        assertTrue(asked)
    }

    @Test
    fun `a new activity starts with no question open`() = runTest {
        val prompts = PermissionPrompts()
        prompts.opened()
        prompts.closed()
        prompts.closed()
        prompts.opened()

        prompts.reset()

        prompts.awaitNoneOpen()
    }

    private class RecordingStore(private val failure: IOException? = null) : ExportFileStore {
        val opened = mutableListOf<SavedFile>()

        override suspend fun save(bytes: ByteArray, fileName: String, format: ExportFormat): SavedFile {
            failure?.let { throw it }
            return SavedFile(fileName, "content://downloads/$fileName", format)
        }

        override fun open(file: SavedFile): Boolean {
            opened += file
            return true
        }
    }

    @Test
    fun `a saved export is announced in the tray`() = runTest {
        val announced = mutableListOf<SavedFile>()
        val store = NotifyingExportFileStore(RecordingStore()) { announced += it }

        val file = store.save(byteArrayOf(1, 2), "list.pdf", ExportFormat.PDF)

        assertEquals(listOf(file), announced)
        assertEquals("content://downloads/list.pdf", file.location)
    }

    @Test
    fun `an export that could not be saved is not announced`() {
        val announced = mutableListOf<SavedFile>()
        val store = NotifyingExportFileStore(RecordingStore(IOException("disk full"))) { announced += it }

        assertThrows(IOException::class.java) {
            runBlocking { store.save(byteArrayOf(1), "list.xlsx", ExportFormat.EXCEL) }
        }
        assertTrue(announced.isEmpty())
    }

    @Test
    fun `opening goes to the store`() {
        val inner = RecordingStore()
        val file = SavedFile("list.pdf", "content://downloads/list.pdf", ExportFormat.PDF)

        assertTrue(NotifyingExportFileStore(inner) {}.open(file))
        assertEquals(listOf(file), inner.opened)
    }
}
