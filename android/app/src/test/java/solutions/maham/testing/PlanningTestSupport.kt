package solutions.maham.testing

import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionDraft
import solutions.maham.core.instruction.InstructionQuery
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.CompanyScheduleRepository
import solutions.maham.core.repository.InstructionRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.PeriodChangeDraft
import solutions.maham.core.scheduling.PeriodChangeOutcome
import solutions.maham.core.scheduling.ScheduleDraft
import solutions.maham.core.scheduling.UnstaffedSite
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingDraft
import solutions.maham.core.shifting.ShiftingQuery
import solutions.maham.core.sitesupervisor.SiteSupervisor

/** A shift server over a list the test keeps. It remembers every call as a short text, and every query and body. */
class ScriptedShiftingRepository : ShiftingRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<ShiftingQuery>()
    val created = mutableListOf<ShiftingDraft>()
    val updated = mutableListOf<Pair<String, ShiftingDraft>>()

    var rows: (ShiftingQuery) -> List<Shifting> = { emptyList() }
    var siteShifts: suspend (String) -> List<Shifting> = { emptyList() }

    /** Thrown by every change (save, switch, delete) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun shiftings(page: Int, pageSize: Int, query: ShiftingQuery): Page<Shifting> {
        calls += "shiftings($page)"
        queries += query
        val all = rows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun activeShiftings(siteId: String): List<Shifting> {
        calls += "activeShiftings($siteId)"
        return siteShifts(siteId)
    }

    override suspend fun create(draft: ShiftingDraft) {
        change("create")
        created += draft
    }

    override suspend fun update(shiftingId: String, draft: ShiftingDraft) {
        change("update($shiftingId)")
        updated += shiftingId to draft
    }

    override suspend fun toggleStatus(shiftingId: String) = change("toggleStatus($shiftingId)")

    override suspend fun delete(shiftingId: String) = change("delete($shiftingId)")
}

/** An instruction server over a list the test keeps. It remembers every call as a short text, and every query and body. */
class ScriptedInstructionRepository : InstructionRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<InstructionQuery>()
    val created = mutableListOf<InstructionDraft>()
    val updated = mutableListOf<Pair<String, InstructionDraft>>()

    var rows: (InstructionQuery) -> List<Instruction> = { emptyList() }
    var siteRows: suspend (String) -> List<Instruction> = { emptyList() }

    /** Thrown by every change (save, delete) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun instructions(page: Int, pageSize: Int, query: InstructionQuery): Page<Instruction> {
        calls += "instructions($page)"
        queries += query
        val all = rows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun siteInstructions(siteId: String): List<Instruction> {
        calls += "siteInstructions($siteId)"
        return siteRows(siteId)
    }

    override suspend fun create(draft: InstructionDraft) {
        change("create")
        created += draft
    }

    override suspend fun update(instructionId: String, draft: InstructionDraft) {
        change("update($instructionId)")
        updated += instructionId to draft
    }

    override suspend fun delete(instructionId: String) = change("delete($instructionId)")
}

/** A schedule server over lists the test keeps. It remembers every call as a short text, and every query and body. */
class ScriptedCompanyScheduleRepository : CompanyScheduleRepository {

    data class AvailabilityQuery(val page: Int, val search: String?, val daysLeft: String?, val workforce: Workforce)

    val calls = mutableListOf<String>()
    val queries = mutableListOf<CompanyScheduleQuery>()
    val supervisedQueries = mutableListOf<CompanyScheduleQuery>()
    val created = mutableListOf<ScheduleDraft>()
    val updated = mutableListOf<Pair<String, ScheduleDraft>>()
    val periodChanges = mutableListOf<PeriodChangeDraft>()
    val availabilityQueries = mutableListOf<AvailabilityQuery>()
    val siteSearches = mutableListOf<Pair<String, String?>>()

    var rows: (CompanyScheduleQuery) -> List<CompanySchedule> = { emptyList() }
    var supervisedRows: (CompanyScheduleQuery) -> List<CompanySchedule> = { emptyList() }
    var supervisors: suspend () -> List<SiteSupervisor> = { emptyList() }
    var periodOutcome: PeriodChangeOutcome = PeriodChangeOutcome(successCount = 1, total = 1)
    var people: (AvailabilityQuery) -> List<EmployeeAvailability> = { emptyList() }
    var noEmployeeSites: (String?) -> List<UnstaffedSite> = { emptyList() }
    var noSupervisorSites: (String?) -> List<UnstaffedSite> = { emptyList() }

    /** Thrown by every change (save, cancel, delete, change of period) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    private fun <T> slice(all: List<T>, page: Int, pageSize: Int) = Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)

    override suspend fun schedules(page: Int, pageSize: Int, query: CompanyScheduleQuery): Page<CompanySchedule> {
        calls += "schedules($page)"
        queries += query
        return slice(rows(query), page, pageSize)
    }

    override suspend fun supervisedSchedules(page: Int, pageSize: Int, query: CompanyScheduleQuery): Page<CompanySchedule> {
        calls += "supervisedSchedules($page)"
        supervisedQueries += query
        return slice(supervisedRows(query), page, pageSize)
    }

    override suspend fun create(draft: ScheduleDraft) {
        change("create")
        created += draft
    }

    override suspend fun update(scheduleId: String, draft: ScheduleDraft) {
        change("update($scheduleId)")
        updated += scheduleId to draft
    }

    override suspend fun cancel(scheduleId: String) = change("cancel($scheduleId)")

    override suspend fun delete(scheduleId: String) = change("delete($scheduleId)")

    override suspend fun changePeriod(draft: PeriodChangeDraft): PeriodChangeOutcome {
        change("changePeriod")
        periodChanges += draft
        return periodOutcome
    }

    override suspend fun availability(page: Int, pageSize: Int, search: String?, daysLeft: String?, workforce: Workforce): Page<EmployeeAvailability> {
        val query = AvailabilityQuery(page, search, daysLeft, workforce)
        calls += "availability($page)"
        availabilityQueries += query
        return slice(people(query), page, pageSize)
    }

    override suspend fun sitesWithoutEmployee(page: Int, pageSize: Int, search: String?): Page<UnstaffedSite> {
        calls += "sitesWithoutEmployee($page)"
        siteSearches += "employee" to search
        return slice(noEmployeeSites(search), page, pageSize)
    }

    override suspend fun sitesWithoutSupervisor(page: Int, pageSize: Int, search: String?): Page<UnstaffedSite> {
        calls += "sitesWithoutSupervisor($page)"
        siteSearches += "supervisor" to search
        return slice(noSupervisorSites(search), page, pageSize)
    }

    override suspend fun activeSupervisors(): List<SiteSupervisor> {
        calls += "activeSupervisors"
        return supervisors()
    }
}
