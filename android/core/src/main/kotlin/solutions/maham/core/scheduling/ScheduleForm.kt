package solutions.maham.core.scheduling

import java.time.ZoneId
import solutions.maham.core.repository.Workforce

/** What has to exist before a schedule can be saved, in the order the Flutter banner lists it. */
enum class SchedulePrerequisite { ADD_EMPLOYEE, ADD_SITE_SUPERVISOR, ADD_SITE, INACTIVE_SITE, ADD_SHIFT }

/** The rules of "Add Schedule" and "Edit Schedule" (Flutter `AssignGuardCubit`). */
object ScheduleFormRules {

    /**
     * What is missing for the form to be sent.
     *
     * @param originalSiteActive for a change: whether the schedule's own site is still an active
     *   site; null for a new schedule.
     * @param siteShiftsLoaded the shifts of the chosen site were read; null while no site is chosen.
     */
    fun missingPrerequisites(
        workforce: Workforce,
        hasActivePeople: Boolean,
        hasActiveSite: Boolean,
        originalSiteActive: Boolean?,
        siteShiftsLoaded: Boolean?,
        siteHasActiveShift: Boolean,
    ): List<SchedulePrerequisite> = buildList {
        if (!hasActivePeople) {
            add(if (workforce == Workforce.SITE_SUPERVISORS) SchedulePrerequisite.ADD_SITE_SUPERVISOR else SchedulePrerequisite.ADD_EMPLOYEE)
        }
        when {
            !hasActiveSite -> add(SchedulePrerequisite.ADD_SITE)
            originalSiteActive == false -> add(SchedulePrerequisite.INACTIVE_SITE)
        }
        if (siteShiftsLoaded == true && !siteHasActiveShift) add(SchedulePrerequisite.ADD_SHIFT)
    }

    /** A change that leaves everything as it was is not sent; the form closes as if it had been. */
    fun isUnchanged(original: CompanySchedule, draft: ScheduleDraft, zone: ZoneId): Boolean =
        original.siteId == draft.siteId &&
            original.shiftId == draft.shiftId &&
            original.workforce == draft.workforce &&
            original.assigneeId == draft.assigneeId &&
            original.fromDay(zone) == draft.fromDate &&
            original.toDay(zone) == draft.toDate &&
            original.instructionIds == draft.instructionIds
}
