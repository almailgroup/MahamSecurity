package solutions.maham.testing

import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.CheckedInGuard
import solutions.maham.core.model.PeerColleagues
import solutions.maham.core.model.PeerPerson
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.SelfieReminderActions
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.paging.Page
import solutions.maham.core.peer.PeerAssignBody
import solutions.maham.core.peer.PeerReassignBody
import solutions.maham.core.peer.PeerSubmitBody
import solutions.maham.core.peer.PeerVerificationQuery
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.repository.SosRepository
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.SelfieReminderQuery
import solutions.maham.core.selfie.SelfieReviewBody
import solutions.maham.core.selfie.SelfieSendBody
import solutions.maham.core.sos.SosAlertBody
import solutions.maham.core.sos.SosHistoryFilter
import solutions.maham.feature.sos.ShakeSensor
import solutions.maham.platform.SystemSettings

private fun <T> paged(all: List<T>, page: Int, pageSize: Int) = Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)

/** An SOS service over what the test keeps; it remembers every call. */
class ScriptedSosRepository : SosRepository {

    val calls = mutableListOf<String>()
    val sent = mutableListOf<SosAlertBody>()
    val filters = mutableListOf<SosHistoryFilter>()
    val replies = mutableListOf<Pair<String, String>>()

    var history: List<SosHistoryEntry> = emptyList()
    var alert: suspend (String) -> SosHistoryEntry = { id -> SosHistoryEntry(id = id) }

    /** Thrown by every change (an alert, a reply) while set. */
    var changeFailure: Exception? = null

    override suspend fun sendAlert(body: SosAlertBody) {
        calls += "sendAlert"
        changeFailure?.let { throw it }
        sent += body
    }

    override suspend fun history(page: Int, pageSize: Int, filter: SosHistoryFilter): Page<SosHistoryEntry> {
        calls += "history($page)"
        filters += filter
        return paged(history, page, pageSize)
    }

    override suspend fun exportHistory(filter: SosHistoryFilter, format: ExportFormat): ByteArray {
        calls += "export($format)"
        filters += filter
        return byteArrayOf(3)
    }

    override suspend fun alert(sosId: String): SosHistoryEntry {
        calls += "alert($sosId)"
        return alert.invoke(sosId)
    }

    override suspend fun reply(sosId: String, message: String) {
        calls += "reply($sosId)"
        changeFailure?.let { throw it }
        replies += sosId to message
    }
}

/** A peer verification service over what the test keeps; it remembers every call and body. */
class ScriptedPeerVerificationRepository : PeerVerificationRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<PeerVerificationQuery>()
    val assigned = mutableListOf<PeerAssignBody>()
    val reassigned = mutableListOf<Pair<String, PeerReassignBody>>()
    val closed = mutableListOf<Pair<String, String?>>()
    val submitted = mutableListOf<PeerSubmitBody>()

    var rows: List<PeerVerification> = emptyList()
    var mine: List<PeerVerification> = emptyList()
    var filterSites: List<SiteOption> = emptyList()
    var sites: List<PeerPerson> = emptyList()
    var guards: (String) -> List<PeerPerson> = { emptyList() }
    var colleagues: suspend (guardId: String, peerVerificationId: String?, siteId: String?) -> PeerColleagues = { _, _, _ -> PeerColleagues() }

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun verifications(page: Int, pageSize: Int, query: PeerVerificationQuery): Page<PeerVerification> {
        calls += "verifications($page)"
        queries += query
        return paged(rows, page, pageSize)
    }

    override suspend fun filterSites(): List<SiteOption> {
        calls += "filterSites"
        return filterSites
    }

    override suspend fun sites(): List<PeerPerson> {
        calls += "sites"
        return sites
    }

    override suspend fun checkedInGuards(siteId: String): List<PeerPerson> {
        calls += "checkedInGuards($siteId)"
        return guards(siteId)
    }

    override suspend fun colleagues(guardId: String, peerVerificationId: String?, siteId: String?): PeerColleagues {
        calls += "colleagues($guardId, $peerVerificationId, $siteId)"
        return colleagues.invoke(guardId, peerVerificationId, siteId)
    }

    override suspend fun assign(body: PeerAssignBody) {
        change("assign")
        assigned += body
    }

    override suspend fun reassign(peerVerificationId: String, body: PeerReassignBody) {
        change("reassign($peerVerificationId)")
        reassigned += peerVerificationId to body
    }

    override suspend fun close(peerVerificationId: String, reviewNote: String?) {
        change("close($peerVerificationId)")
        closed += peerVerificationId to reviewNote
    }

    override suspend fun assigned(): List<PeerVerification> {
        calls += "assigned"
        return mine
    }

    override suspend fun submit(body: PeerSubmitBody) {
        change("submit")
        submitted += body
    }
}

/** A selfie request service over what the test keeps; it remembers every call and body. */
class ScriptedSelfieReminderRepository : SelfieReminderRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<SelfieReminderQuery>()
    val reviews = mutableListOf<Pair<String, SelfieReviewBody>>()
    val revokes = mutableListOf<Triple<String, String, RevokeAttendanceAction>>()
    val sends = mutableListOf<SelfieSendBody>()

    var rows: (SelfieReminderQuery) -> List<SelfieRequest> = { emptyList() }
    var actions: suspend (String) -> SelfieReminderActions = { SelfieReminderActions() }
    var guards: List<CheckedInGuard> = emptyList()

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun reminders(page: Int, pageSize: Int, query: SelfieReminderQuery): Page<SelfieRequest> {
        calls += "reminders(${query.listType}, $page)"
        queries += query
        return paged(rows(query), page, pageSize)
    }

    override suspend fun exportReminders(query: SelfieReminderQuery, format: ExportFormat): ByteArray {
        calls += "export($format)"
        queries += query
        return byteArrayOf(5)
    }

    override suspend fun actions(reminderId: String): SelfieReminderActions {
        calls += "actions($reminderId)"
        return actions.invoke(reminderId)
    }

    override suspend fun review(reminderId: String, body: SelfieReviewBody) {
        change("review($reminderId)")
        reviews += reminderId to body
    }

    override suspend fun revoke(reminderId: String, reason: String, action: RevokeAttendanceAction) {
        change("revoke($reminderId)")
        revokes += Triple(reminderId, reason, action)
    }

    override suspend fun send(body: SelfieSendBody) {
        change("send")
        sends += body
    }

    override suspend fun checkedInGuards(): List<CheckedInGuard> {
        calls += "checkedInGuards"
        return guards
    }
}

/** An accelerometer the test shakes by hand. */
class FakeShakeSensor : ShakeSensor {
    var listener: ((Double) -> Unit)? = null
        private set

    var starts = 0
        private set

    override fun start(onReading: (magnitude: Double) -> Unit) {
        starts++
        listener = onReading
    }

    override fun stop() {
        listener = null
    }

    fun read(magnitude: Double) = listener?.invoke(magnitude)
}

/** The phone's settings pages, counted instead of opened. */
class FakeSystemSettings : SystemSettings {
    var appSettingsOpened = 0
        private set

    var locationSettingsOpened = 0
        private set

    override fun openAppSettings(): Boolean {
        appSettingsOpened++
        return true
    }

    override fun openLocationSettings(): Boolean {
        locationSettingsOpened++
        return true
    }
}
