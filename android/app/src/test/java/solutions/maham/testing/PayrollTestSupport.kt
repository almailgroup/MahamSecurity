package solutions.maham.testing

import solutions.maham.core.model.IncompleteTaskPenalty
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.model.PayrollDashboardSummary
import solutions.maham.core.model.PayrollHistory
import solutions.maham.core.model.PayrollMonthStatus
import solutions.maham.core.model.PayrollPerson
import solutions.maham.core.model.PayrollProfile
import solutions.maham.core.model.PayrollSalaryData
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.model.PayrollSummaryPerson
import solutions.maham.core.model.PayrollWages
import solutions.maham.core.paging.Page
import solutions.maham.core.payroll.IncompleteTaskDecision
import solutions.maham.core.payroll.MonthlyPayrollQuery
import solutions.maham.core.payroll.PayrollBankUpdate
import solutions.maham.core.payroll.PayrollBonusUpdate
import solutions.maham.core.payroll.PayrollReleaseOutcome
import solutions.maham.core.payroll.PayrollSettingUpdate
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.task.TaskWorkforce

/** A payroll server that answers as the test sets it and remembers what it was asked. */
class ScriptedPayrollRepository : PayrollRepository {

    val calls = mutableListOf<String>()
    val summaryQueries = mutableListOf<MonthlyPayrollQuery>()
    val settingUpdates = mutableListOf<PayrollSettingUpdate>()

    // The lists below keep one entry for each call.
    val decisions = mutableListOf<List<IncompleteTaskDecision>>()
    val releases = mutableListOf<List<String>>()
    val emails = mutableListOf<List<String>>()
    val bankUpdates = mutableListOf<List<PayrollBankUpdate>>()
    val bonusUpdates = mutableListOf<List<PayrollBonusUpdate>>()
    val peopleSearches = mutableListOf<String?>()

    var settings: List<PayrollSetting> = emptyList()
    var history: suspend (String) -> PayrollHistory = { PayrollHistory() }
    var statuses: suspend (Int) -> List<PayrollMonthStatus> = { emptyList() }
    var dashboard: suspend (Int, Int) -> PayrollDashboardSummary = { _, _ -> PayrollDashboardSummary() }
    var summaries: (MonthlyPayrollQuery) -> List<MonthlyPayrollSummary> = { emptyList() }
    var summary: suspend (String, Int, Int) -> MonthlyPayrollSummary? = { _, _, _ -> null }
    var profile: suspend (String) -> PayrollProfile = { PayrollProfile() }
    var calculation: suspend () -> List<String> = { emptyList() }
    var incompleteTasks: suspend (List<String>) -> List<IncompleteTaskPenalty> = { emptyList() }
    var release: suspend (List<String>) -> PayrollReleaseOutcome = { PayrollReleaseOutcome.Released }
    var people: (String?) -> List<PayrollPerson> = { emptyList() }

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun settings(page: Int, pageSize: Int, workforce: TaskWorkforce, search: String?): Page<PayrollSetting> {
        calls += "settings($workforce, $search, $page)"
        return Page(settings.drop((page - 1) * pageSize).take(pageSize), total = settings.size)
    }

    override suspend fun updateSetting(update: PayrollSettingUpdate) {
        change("updateSetting")
        settingUpdates += update
    }

    override suspend fun history(personId: String): PayrollHistory {
        calls += "history($personId)"
        return history.invoke(personId)
    }

    override suspend fun monthStatuses(year: Int, workforce: TaskWorkforce): List<PayrollMonthStatus> {
        calls += "monthStatuses($year, $workforce)"
        return statuses(year)
    }

    override suspend fun dashboardSummary(month: Int, year: Int, workforce: TaskWorkforce): PayrollDashboardSummary {
        calls += "dashboardSummary($month, $year, $workforce)"
        return dashboard(month, year)
    }

    override suspend fun monthlySummaries(page: Int, pageSize: Int, query: MonthlyPayrollQuery): Page<MonthlyPayrollSummary> {
        calls += "monthlySummaries($page)"
        summaryQueries += query
        val all = summaries(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun monthlySummary(personId: String, month: Int, year: Int): MonthlyPayrollSummary? {
        calls += "monthlySummary($personId, $month, $year)"
        return summary(personId, month, year)
    }

    override suspend fun profile(personId: String, workforce: TaskWorkforce): PayrollProfile {
        calls += "profile($personId, $workforce)"
        return profile.invoke(personId)
    }

    override suspend fun calculateSalaries(month: Int, year: Int, workforce: TaskWorkforce): List<String> {
        change("calculate($month, $year, $workforce)")
        return calculation()
    }

    override suspend fun incompleteTaskPenalties(month: Int, year: Int, personIds: List<String>): List<IncompleteTaskPenalty> {
        calls += "incompleteTasks($personIds)"
        return incompleteTasks(personIds)
    }

    override suspend fun decideIncompleteTaskPenalties(month: Int, year: Int, decisions: List<IncompleteTaskDecision>) {
        change("decideIncompleteTasks")
        this.decisions.add(decisions)
    }

    override suspend fun release(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce): PayrollReleaseOutcome {
        change("release($personIds)")
        releases.add(personIds)
        return release.invoke(personIds)
    }

    override suspend fun emailPayslips(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce) {
        change("email($personIds)")
        emails.add(personIds)
    }

    override suspend fun people(page: Int, pageSize: Int, month: Int, year: Int, workforce: TaskWorkforce, search: String?): Page<PayrollPerson> {
        calls += "people($page)"
        peopleSearches += search
        val all = people(search)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun updateBankDetails(month: Int, year: Int, updates: List<PayrollBankUpdate>) {
        change("updateBankDetails")
        bankUpdates.add(updates)
    }

    override suspend fun updateBonuses(month: Int, year: Int, updates: List<PayrollBonusUpdate>) {
        change("updateBonuses")
        bonusUpdates.add(updates)
    }
}

/** A person's month with wages, released or not. */
fun testMonthlySummary(
    id: String,
    name: String = "Person $id",
    released: Boolean = false,
    emailed: Boolean = false,
    wages: PayrollWages? = PayrollWages(basicWage = 100.0),
): MonthlyPayrollSummary = MonthlyPayrollSummary(
    person = PayrollSummaryPerson(id = id, name = name, email = "$id@example.com"),
    wages = wages,
    isSalaryGiven = released,
    isEmailSent = emailed,
)

/** A person of a month's editors. */
fun testPayrollPerson(id: String, name: String = "Person $id", salary: PayrollSalaryData? = PayrollSalaryData(), released: Boolean = false): PayrollPerson =
    PayrollPerson(id = id, name = name, email = "$id@example.com", salary = salary, payslipReleased = released)
