package solutions.maham.core.leave

import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteSupervisorOption

/*
 * How the apply form names the people it offers. Two people may share a name, so a label that
 * repeats gets the employee number, else the end of the id, as the Flutter pickers do.
 */

/** The label of every employee of [employees] by id. */
fun employeeLabels(employees: List<EmployeeOption>): Map<String, String> {
    val bases = employees.associate { (it.id.orEmpty()) to it.label.trim() }
    return employees.mapNotNull { employee ->
        val id = employee.id?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
        val base = bases.getValue(id)
        val sameLabel = employees.filter { bases[it.id.orEmpty()] == base }
        val label = when {
            sameLabel.size <= 1 -> base
            else -> {
                val number = employee.guard?.guardNumber?.trim()?.takeIf { it.isNotEmpty() }
                if (number != null && sameLabel.count { it.guard?.guardNumber?.trim() == number } <= 1) "$base · $number" else "$base · ${id.takeLast(ID_SUFFIX)}"
            }
        }
        id to label
    }.toMap()
}

/** The label of every site supervisor of [supervisors] by id. */
fun supervisorLabels(supervisors: List<SiteSupervisorOption>): Map<String, String> {
    fun baseOf(supervisor: SiteSupervisorOption): String {
        val name = supervisor.name?.trim().orEmpty()
        val email = supervisor.email?.trim().orEmpty()
        return when {
            name.isNotEmpty() && email.isNotEmpty() -> "$name ($email)"
            name.isNotEmpty() -> name
            else -> email
        }
    }
    return supervisors.mapNotNull { supervisor ->
        val id = supervisor.id?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
        val base = baseOf(supervisor)
        val repeated = supervisors.count { baseOf(it) == base } > 1
        id to if (repeated) "$base · ${id.takeLast(ID_SUFFIX)}" else base
    }.toMap()
}

private const val ID_SUFFIX = 6
