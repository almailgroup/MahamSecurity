package solutions.maham.di

import android.os.Build
import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRecords
import solutions.maham.core.attendance.DeviceDescription
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.AttendanceApprovalRepository
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.repository.DefaultAttendanceApprovalRepository
import solutions.maham.core.repository.DefaultAttendanceRepository
import solutions.maham.core.repository.DefaultLookupRepository
import solutions.maham.core.repository.DefaultUploadRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.feature.attendance.AttendanceCameras
import solutions.maham.feature.attendance.CameraPermission
import solutions.maham.platform.AndroidCameraPermission
import solutions.maham.platform.CameraXAttendanceCameras

/**
 * What the attendance screens draw from: the requests of a check-in and a check-out, the upload
 * of the selfie, the phone's name, what Home's attendance card says stops a punch, the attendance records and the lists their filter offers,
 * the note of changes made to a day that its list waits for, and the approvals and manual
 * entries of past days.
 */
@Module
@InstallIn(SingletonComponent::class)
object AttendanceDataModule {

    @Provides
    @Singleton
    fun attendanceRepository(client: ApiClient): AttendanceRepository = DefaultAttendanceRepository(client)

    @Provides
    @Singleton
    fun uploadRepository(client: ApiClient): UploadRepository = DefaultUploadRepository(client)

    @Provides
    @Singleton
    fun lookupRepository(client: ApiClient): LookupRepository = DefaultLookupRepository(client)

    @Provides
    @Singleton
    fun openedAttendanceDay(): OpenedAttendanceDay = OpenedAttendanceDay()

    @Provides
    @Singleton
    fun attendanceChanges(): AttendanceChanges = AttendanceChanges()

    @Provides
    @Singleton
    fun attendanceApprovalRepository(client: ApiClient): AttendanceApprovalRepository = DefaultAttendanceApprovalRepository(client)

    @Provides
    @Singleton
    fun attendanceRequestRecords(): AttendanceRequestRecords = AttendanceRequestRecords()

    @Provides
    fun attendanceRequestChanges(records: AttendanceRequestRecords, attendance: AttendanceChanges, counts: PendingCounts): AttendanceRequestChanges =
        AttendanceRequestChanges(records, attendance, counts)

    @Provides
    @Singleton
    fun punchGate(): PunchGate = PunchGate()

    @Provides
    @IntoSet
    fun punchGateEndsWithTheSession(gate: PunchGate): SessionEndListener = gate

    @Provides
    @IntoSet
    fun requestRecordsEndWithTheSession(records: AttendanceRequestRecords): SessionEndListener = records

    // The day belongs to one company and must not show up for the next user on the same phone.
    @Provides
    @IntoSet
    fun openedDayEndsWithTheSession(opened: OpenedAttendanceDay): SessionEndListener =
        SessionEndListener { opened.clear() }

    // Maker and model written together, as the Flutter app names an Android phone.
    @Provides
    fun deviceDescription(): DeviceDescription = DeviceDescription { "${Build.MANUFACTURER}${Build.MODEL}" }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AttendanceCameraModule {

    @Binds
    abstract fun cameras(cameras: CameraXAttendanceCameras): AttendanceCameras

    @Binds
    abstract fun cameraPermission(permission: AndroidCameraPermission): CameraPermission
}
