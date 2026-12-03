package solutions.maham.testing

import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.realtime.SocketMessage
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.time.TimeSource

/**
 * A home service that answers what the test tells it to and remembers what it was asked, in
 * order, as short texts such as `attendance(2026-03-09..2026-03-10)`.
 */
class ScriptedHomeRepository : HomeRepository {

    val calls = mutableListOf<String>()

    var dashboardAnswer: suspend () -> DashboardData = { DashboardData() }
    var runningScheduleAnswer: suspend () -> RunningSchedule = { RunningSchedule() }
    var shiftsAnswer: suspend () -> List<AssignedShift> = { emptyList() }
    var attendanceAnswer: suspend () -> List<DailyAttendance> = { emptyList() }
    var availabilityAnswer: suspend (daysLeft: String, workforce: Workforce) -> List<EmployeeAvailability> =
        { _, _ -> emptyList() }

    override suspend fun dashboard(): DashboardData {
        calls += "dashboard"
        return dashboardAnswer()
    }

    override suspend fun runningSchedule(): RunningSchedule {
        calls += "runningSchedule"
        return runningScheduleAnswer()
    }

    override suspend fun assignedShifts(fromDate: String, toDate: String): List<AssignedShift> {
        calls += "assignedShifts($fromDate..$toDate)"
        return shiftsAnswer()
    }

    override suspend fun attendance(fromDate: String, toDate: String): List<DailyAttendance> {
        calls += "attendance($fromDate..$toDate)"
        return attendanceAnswer()
    }

    override suspend fun employeeAvailability(daysLeft: String, workforce: Workforce, limit: Int): List<EmployeeAvailability> {
        calls += "availability($daysLeft, $workforce, $limit)"
        return availabilityAnswer(daysLeft, workforce)
    }
}

/** A notification service over [stored], newest first, that pages and changes it as the real one does. */
class ScriptedNotificationRepository(var stored: List<AppNotification> = emptyList()) : NotificationRepository {

    val calls = mutableListOf<String>()

    /** Thrown by every call while set. */
    var failure: Exception? = null

    override suspend fun list(page: Int, pageSize: Int): List<AppNotification> {
        calls += "list($page)"
        failure?.let { throw it }
        return stored.drop((page - 1) * pageSize).take(pageSize)
    }

    override suspend fun markRead(notificationId: String) = act("markRead($notificationId)") {
        stored = stored.map { if (it.id == notificationId) it.markedRead() else it }
    }

    override suspend fun markAllRead() = act("markAllRead") { stored = stored.map(AppNotification::markedRead) }

    override suspend fun delete(notificationId: String) = act("delete($notificationId)") {
        stored = stored.filterNot { it.id == notificationId }
    }

    override suspend fun deleteAll() = act("deleteAll") { stored = emptyList() }

    override suspend fun registerPushToken(pushToken: String, deviceId: String) =
        act("registerPushToken($pushToken, $deviceId)") {}

    private fun act(call: String, change: () -> Unit) {
        calls += call
        failure?.let { throw it }
        change()
    }
}

/** A socket that is connected as soon as it is asked to be and delivers what the test hands it. */
class FakeSocketClient : SocketClient {
    override var isConnected = false
        private set

    override val connections = MutableSharedFlow<Unit>(extraBufferCapacity = 16)
    override val messages = MutableSharedFlow<SocketMessage>(extraBufferCapacity = 16)

    val sent = mutableListOf<String>()

    override fun connect() {
        if (isConnected) return
        isConnected = true
        connections.tryEmit(Unit)
    }

    override fun disconnect() {
        isConnected = false
    }

    override fun send(event: String) {
        if (isConnected) sent += event
    }

    /** What was sent with a payload, in order, while connected. */
    val sentWithPayload = mutableListOf<Pair<String, JsonObject>>()

    override fun send(event: String, payload: JsonObject) {
        if (isConnected) sentWithPayload += event to payload
    }

    fun receive(event: String, payload: String) {
        messages.tryEmit(SocketMessage(event, Json.parseToJsonElement(payload)))
    }
}

class FakeDeviceLocator(
    var permission: Boolean = true,
    var serviceOn: Boolean = true,
    var place: DevicePlace? = null,
) : DeviceLocator {
    var lookups = 0
        private set

    override fun hasPermission(): Boolean = permission

    override fun isLocationServiceOn(): Boolean = serviceOn

    override suspend fun currentPlace(): DevicePlace? {
        lookups++
        return place.takeIf { permission && serviceOn }
    }

    /** The position without its address; [position] when the test sets one, else the one of [place]. */
    var position: DevicePosition? = null

    override suspend fun currentPosition(): DevicePosition? {
        lookups++
        return (position ?: place?.position).takeIf { permission && serviceOn }
    }
}

/** A clock the test sets. */
class TestTime(var now: Instant) : TimeSource {
    override fun now(): Instant = now
}
