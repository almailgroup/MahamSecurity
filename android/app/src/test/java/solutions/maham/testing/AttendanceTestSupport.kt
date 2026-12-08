package solutions.maham.testing

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import java.io.File
import java.io.IOException
import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.attendance.Punch
import solutions.maham.core.attendance.SelfieVerificationRequest
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.SavedFile
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.StoredFile
import solutions.maham.core.repository.UploadRepository
import solutions.maham.feature.attendance.AttendanceCameras
import solutions.maham.feature.attendance.CameraPermission
import solutions.maham.feature.attendance.SelfieShutter

/** An attendance service that answers what the test tells it to and remembers every punch it was sent. */
class ScriptedAttendanceRepository : AttendanceRepository {

    data class CheckIn(val schedulingId: String, val punch: Punch)

    data class CheckOut(val attendanceId: String, val punch: Punch)

    val checkIns = mutableListOf<CheckIn>()
    val checkOuts = mutableListOf<CheckOut>()

    var checkInAnswer: suspend () -> Unit = {}
    var checkOutAnswer: suspend () -> Unit = {}

    override suspend fun checkIn(schedulingId: String, punch: Punch) {
        checkIns += CheckIn(schedulingId, punch)
        checkInAnswer()
    }

    override suspend fun checkOut(attendanceId: String, punch: Punch) {
        checkOuts += CheckOut(attendanceId, punch)
        checkOutAnswer()
    }

    /** Every selfie a notification asked for that was sent, in order. */
    val selfieVerifications = mutableListOf<SelfieVerificationRequest>()
    var selfieVerificationAnswer: suspend () -> Unit = {}

    override suspend fun verifySelfie(request: SelfieVerificationRequest) {
        selfieVerifications += request
        selfieVerificationAnswer()
    }

    data class DaysRequest(val page: Int, val pageSize: Int, val filter: AttendanceFilter, val workforce: AttendanceWorkforce)

    /** Every page of days that was asked for, and every single day, in order. */
    val dayRequests = mutableListOf<DaysRequest>()
    val dayLookups = mutableListOf<String>()

    /** The days the server holds for the request; they are handed out page by page. */
    var storedDays: (DaysRequest) -> List<DailyAttendance> = { emptyList() }
    var daysFailure: Exception? = null
    var dayAnswer: suspend (attendanceId: String) -> DailyAttendance = { DailyAttendance(id = it) }

    override suspend fun days(
        page: Int,
        pageSize: Int,
        filter: AttendanceFilter,
        workforce: AttendanceWorkforce,
    ): Page<DailyAttendance> {
        val request = DaysRequest(page, pageSize, filter, workforce)
        dayRequests += request
        daysFailure?.let { throw it }
        val all = storedDays(request)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun day(attendanceId: String): DailyAttendance {
        dayLookups += attendanceId
        return dayAnswer(attendanceId)
    }

    data class ExportRequest(val filter: AttendanceFilter, val workforce: AttendanceWorkforce, val format: ExportFormat)

    val exports = mutableListOf<ExportRequest>()
    var exportAnswer: suspend (ExportRequest) -> ByteArray = { "file".encodeToByteArray() }

    override suspend fun export(filter: AttendanceFilter, workforce: AttendanceWorkforce, format: ExportFormat): ByteArray {
        val request = ExportRequest(filter, workforce, format)
        exports += request
        return exportAnswer(request)
    }

    /** The check-ins that were removed, in order. */
    val deletedRecords = mutableListOf<String>()
    var deleteAnswer: suspend (recordId: String) -> Unit = {}

    override suspend fun deleteRecord(recordId: String) {
        deletedRecords += recordId
        deleteAnswer(recordId)
    }
}

/** Keeps exported files in memory and opens them as the test says. */
class FakeExportFileStore : ExportFileStore {

    data class Saved(val bytes: ByteArray, val file: SavedFile)

    val saved = mutableListOf<Saved>()
    val opened = mutableListOf<SavedFile>()

    var saveFailure: IOException? = null
    var canOpen = true

    override suspend fun save(bytes: ByteArray, fileName: String, format: ExportFormat): SavedFile {
        saveFailure?.let { throw it }
        val file = SavedFile(name = fileName, location = "content://downloads/$fileName", format = format)
        saved += Saved(bytes, file)
        return file
    }

    override fun open(file: SavedFile): Boolean {
        opened += file
        return canOpen
    }
}

/** The lists a filter offers, as the test sets them. */
class ScriptedLookupRepository(
    var sites: List<SiteOption> = emptyList(),
    var employees: List<EmployeeOption> = emptyList(),
) : LookupRepository {

    val calls = mutableListOf<String>()
    var failure: Exception? = null

    override suspend fun sites(): List<SiteOption> {
        calls += "sites"
        failure?.let { throw it }
        return sites
    }

    override suspend fun employees(): List<EmployeeOption> {
        calls += "employees"
        failure?.let { throw it }
        return employees
    }
}

/** A storage that names every upload as the test tells it to and remembers what it was given. */
class ScriptedUploadRepository : UploadRepository {

    data class Upload(val fileName: String, val contentType: String, val folder: String)

    val uploads = mutableListOf<Upload>()

    var answer: suspend () -> String = { "attendance-selfie/stored.jpg" }

    override suspend fun uploadImage(file: File, contentType: String, folder: String): String {
        uploads += Upload(file.name, contentType, folder)
        return answer()
    }

    override suspend fun uploadFile(file: File, contentType: String, folder: String): String {
        uploads += Upload(file.name, contentType, folder)
        return answer()
    }

    /** The thumbnail key each upload with a thumbnail answers, from the stored key. */
    var thumbnailOf: (String) -> String? = { null }

    val deleted = mutableListOf<List<String>>()

    override suspend fun uploadWithThumbnail(file: File, contentType: String, folder: String): StoredFile {
        uploads += Upload(file.name, contentType, folder)
        val key = answer()
        return StoredFile(key, thumbnailOf(key))
    }

    override suspend fun delete(keys: List<String>) {
        deleted += keys
    }
}

class FakeCameraPermission(var granted: Boolean = true) : CameraPermission {
    override fun isGranted(): Boolean = granted
}

/**
 * Cameras without a camera: the test hands the scanner a code with [scan], and the shutter
 * "takes" [nextPhoto].
 */
class FakeAttendanceCameras : AttendanceCameras {

    private var report: ((String) -> Unit)? = null

    /** The torch as the scanner was last told. */
    var torchOn = false
        private set

    var failsToOpen = false

    var nextPhoto: () -> File = { File.createTempFile("selfie_", ".jpg").apply { deleteOnExit() } }

    /** True while a scanner is on screen and looking for a code. */
    val isScanning: Boolean
        get() = report != null

    /** Shows [code] to the scanner. Returns false when no scanner is looking. */
    fun scan(code: String): Boolean {
        val report = report ?: return false
        report(code)
        return true
    }

    @Composable
    override fun QrScanner(
        isScanning: Boolean,
        torchOn: Boolean,
        onCode: (String) -> Unit,
        onUnavailable: () -> Unit,
        modifier: Modifier,
    ) {
        if (failsToOpen) LaunchedEffect(Unit) { onUnavailable() }
        DisposableEffect(isScanning, onCode) {
            report = if (isScanning) onCode else null
            onDispose { report = null }
        }
        SideEffect { this.torchOn = torchOn }
        Box(modifier.testTag(QR_SCANNER))
    }

    @Composable
    override fun SelfieCamera(
        shutter: SelfieShutter,
        onPicture: (File) -> Unit,
        onFailure: () -> Unit,
        onUnavailable: () -> Unit,
        modifier: Modifier,
    ) {
        if (failsToOpen) {
            LaunchedEffect(Unit) { onUnavailable() }
        } else {
            DisposableEffect(shutter, onPicture) {
                shutter.attach { onPicture(nextPhoto()) }
                onDispose { shutter.detach() }
            }
        }
        Box(modifier.testTag(SELFIE_CAMERA))
    }

    companion object {
        const val QR_SCANNER = "qr-scanner"
        const val SELFIE_CAMERA = "selfie-camera"
    }
}
