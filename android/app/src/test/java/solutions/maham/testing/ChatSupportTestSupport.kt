package solutions.maham.testing

import solutions.maham.core.chat.ImageShrinker
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.ComplaintDefaultSites
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SupportHistoryEntry
import solutions.maham.core.model.SupportMessage
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.SupportTicketQuery
import solutions.maham.core.repository.SupportTicketRepository
import solutions.maham.core.support.CreateSupportTicketBody
import solutions.maham.core.support.SupportAssignmentBody
import solutions.maham.core.support.SupportMessageBody
import solutions.maham.core.task.LocalFile

/** A support server that answers as the test sets it and remembers what it was asked. */
class ScriptedSupportTicketRepository : SupportTicketRepository {

    var rows: List<SupportTicket> = emptyList()
    var details: Map<String, SupportTicket> = emptyMap()
    var messages: List<SupportMessage> = emptyList()
    var history: List<SupportHistoryEntry> = emptyList()
    var roles: List<AssignableRole> = emptyList()
    var members: Map<String, List<RoleMember>> = emptyMap()
    var defaultSites = ComplaintDefaultSites()
    var exportBytes = byteArrayOf(1, 2, 3)

    /** Thrown by the calls that change something. */
    var failure: Exception? = null

    val queries = mutableListOf<SupportTicketQuery>()
    val exports = mutableListOf<Pair<SupportTicketQuery, ExportFormat>>()
    val messagePages = mutableListOf<Pair<String, Int>>()
    val ticketCalls = mutableListOf<String>()
    val historyCalls = mutableListOf<String>()
    val roleCalls = mutableListOf<Unit>()
    val created = mutableListOf<CreateSupportTicketBody>()
    val sent = mutableListOf<SupportMessageBody>()
    val closed = mutableListOf<String>()
    val approved = mutableListOf<SupportAssignmentBody>()
    val assigned = mutableListOf<SupportAssignmentBody>()

    private fun fail() = failure?.let { throw it }

    override suspend fun tickets(page: Int, pageSize: Int, query: SupportTicketQuery): Page<SupportTicket> {
        queries += query
        return Page(if (page == 1) rows else emptyList())
    }

    override suspend fun export(query: SupportTicketQuery, format: ExportFormat): ByteArray {
        exports += query to format
        return exportBytes
    }

    override suspend fun ticket(ticketId: String): SupportTicket {
        ticketCalls += ticketId
        return details.getValue(ticketId)
    }

    override suspend fun messages(ticketId: String, page: Int, pageSize: Int): Page<SupportMessage> {
        messagePages += ticketId to page
        return Page(if (page == 1) messages else emptyList())
    }

    override suspend fun create(body: CreateSupportTicketBody) {
        fail()
        created += body
    }

    override suspend fun send(body: SupportMessageBody) {
        fail()
        sent += body
    }

    override suspend fun close(ticketId: String) {
        fail()
        closed += ticketId
    }

    override suspend fun approve(body: SupportAssignmentBody) {
        fail()
        approved += body
    }

    override suspend fun assign(body: SupportAssignmentBody) {
        fail()
        assigned += body
    }

    override suspend fun history(ticketId: String): List<SupportHistoryEntry> {
        historyCalls += ticketId
        return history
    }

    override suspend fun roles(): List<AssignableRole> {
        roleCalls += Unit
        return roles
    }

    override suspend fun members(roleId: String): List<RoleMember> = members[roleId].orEmpty()

    override suspend fun defaultSites(ticketId: String): ComplaintDefaultSites = defaultSites
}

/** Shrinks every picture to the size the test sets, or not at all. */
class FakeImageShrinker(var shrunkSize: Long? = null) : ImageShrinker {
    override suspend fun shrink(file: LocalFile, maxBytes: Long): LocalFile? = shrunkSize?.let { file.copy(size = it) }
}
