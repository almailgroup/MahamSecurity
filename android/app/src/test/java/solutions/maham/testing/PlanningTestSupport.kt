package solutions.maham.testing

import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionDraft
import solutions.maham.core.instruction.InstructionQuery
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.InstructionRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingDraft
import solutions.maham.core.shifting.ShiftingQuery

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
