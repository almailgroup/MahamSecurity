package solutions.maham.testing

import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfig
import solutions.maham.core.grace.GraceConfigDraft
import solutions.maham.core.grace.GraceGroup
import solutions.maham.core.grace.GraceGroupAssignment
import solutions.maham.core.grace.GraceGroupDetail
import solutions.maham.core.grace.GraceGroupPage
import solutions.maham.core.grace.GracePreview
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.repository.AttendanceGraceRepository

/**
 * A grace server over rules and groups the test keeps. It remembers every call as a short text,
 * and every rule and group it was sent.
 */
class ScriptedAttendanceGraceRepository : AttendanceGraceRepository {

    data class GroupSave(val id: String?, val name: String, val description: String, val workforce: GraceWorkforce?)

    val calls = mutableListOf<String>()
    val drafts = mutableListOf<GraceConfigDraft>()
    val updates = mutableListOf<Triple<String, Int, Int>>()
    val groupSaves = mutableListOf<GroupSave>()
    val memberSaves = mutableListOf<Pair<String, List<String>>>()

    var baselines: suspend (GraceWorkforce) -> CompanyGraceBaseline = { CompanyGraceBaseline() }

    /** Every stored rule; the site and person reads answer those of the ids asked about. */
    var configs: List<GraceConfig> = emptyList()
    var groupRows: (GraceWorkforce, String?) -> List<GraceGroup> = { _, _ -> emptyList() }
    var details: suspend (String) -> GraceGroupDetail = { id -> GraceGroupDetail(GraceGroup(id, "")) }
    var assignmentRows: suspend () -> List<GraceGroupAssignment> = { emptyList() }
    var previews: suspend (String) -> GracePreview = { GracePreview(15, 15, "COMPANY") }

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun baseline(workforce: GraceWorkforce): CompanyGraceBaseline {
        calls += "baseline(${workforce.value})"
        return baselines(workforce)
    }

    override suspend fun siteConfigs(siteIds: List<String>, workforce: GraceWorkforce): List<GraceConfig> {
        calls += "siteConfigs(${siteIds.joinToString()};${workforce.value})"
        return configs.filter { it.siteId in siteIds }
    }

    override suspend fun personConfigs(personIds: List<String>, workforce: GraceWorkforce): List<GraceConfig> {
        calls += "personConfigs(${personIds.joinToString()};${workforce.value})"
        return configs.filter { it.personId in personIds }
    }

    override suspend fun createConfig(draft: GraceConfigDraft) {
        change("createConfig")
        drafts += draft
    }

    override suspend fun updateConfig(id: String, lateCheckInTime: Int, earlyCheckOutTime: Int) {
        change("updateConfig($id)")
        updates += Triple(id, lateCheckInTime, earlyCheckOutTime)
    }

    override suspend fun deleteConfig(id: String) = change("deleteConfig($id)")

    override suspend fun preview(personId: String): GracePreview {
        calls += "preview($personId)"
        return previews(personId)
    }

    override suspend fun groups(page: Int, pageSize: Int, search: String?, workforce: GraceWorkforce): GraceGroupPage {
        calls += "groups($page;${search.orEmpty()};${workforce.value})"
        val all = groupRows(workforce, search?.takeIf { it.isNotEmpty() })
        return GraceGroupPage(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun group(id: String): GraceGroupDetail {
        calls += "group($id)"
        return details(id)
    }

    override suspend fun assignments(): List<GraceGroupAssignment> {
        calls += "assignments"
        return assignmentRows()
    }

    override suspend fun createGroup(name: String, description: String, workforce: GraceWorkforce) {
        change("createGroup")
        groupSaves += GroupSave(null, name, description, workforce)
    }

    override suspend fun updateGroup(id: String, name: String, description: String) {
        change("updateGroup($id)")
        groupSaves += GroupSave(id, name, description, null)
    }

    override suspend fun deleteGroup(id: String) = change("deleteGroup($id)")

    override suspend fun updateMembers(groupId: String, personIds: List<String>) {
        change("updateMembers($groupId)")
        memberSaves += groupId to personIds
    }
}
