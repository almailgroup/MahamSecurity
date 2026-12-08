import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// "Today" is Wednesday 15 November 2023 in Kuwait.
private func clock() -> CompanyClock {
    CompanyClock(timeZoneName: "Asia/Kuwait", now: { Date(timeIntervalSince1970: 1_700_000_000) })
}

private func viewer(_ accountType: AccountType, _ permissions: [PermissionKey] = [], id: String = "me") -> LeaveViewer {
    LeaveViewer(accountType: accountType, userID: id, access: AccessControl(accountType: accountType, permissions: PermissionSet(permissions)))
}

@Suite("Leave: the two steps and who may act")
struct LeaveRulesTests {
    @Test("a leave and its steps read Approved, never the button's Approve")
    func statusWords() {
        #expect(LeaveStatus.allCases.map(\.title) == [.pending, .approved, .rejected, .cancelled])
        #expect(LeaveStepStatus.allCases.map(\.title) == [.pending, .approved, .rejected, .escalated])
    }

    @Test("a leave from before the two steps reads its steps from the overall status")
    func legacySteps() {
        let old = LeaveSample.record(status: .approved, site: nil, company: nil)
        #expect(LeaveRules.siteStep(of: old) == .approved)
        #expect(LeaveRules.companyStep(of: old) == .approved)
        let cancelled = LeaveSample.record(status: .cancelled, site: nil, company: nil)
        #expect(LeaveRules.companyStep(of: cancelled) == nil)
        let escalated = LeaveSample.record(site: .escalated)
        #expect(LeaveRules.siteStep(of: escalated) == .escalated)
    }

    @Test("edit on a list is open while the company step is pending or approved and nothing closed the leave")
    func editFromList() {
        #expect(LeaveRules.canEditFromList(LeaveSample.record(company: .pending)))
        #expect(LeaveRules.canEditFromList(LeaveSample.record(status: .approved, company: .approved)))
        #expect(!LeaveRules.canEditFromList(LeaveSample.record(company: .rejected)))
        #expect(!LeaveRules.canEditFromList(LeaveSample.record(isSalaryReleased: true)))
        #expect(!LeaveRules.canEditFromList(LeaveSample.record(isPolicyChanged: true)))
        #expect(!LeaveRules.canEditFromList(LeaveSample.record(status: .cancelled, isCancelled: true)))
        #expect(!LeaveRules.canEditFromList(LeaveSample.record(status: .rejected, company: .pending)))
    }

    @Test("the company decides while its step is pending; a site supervisor while both are")
    func decide() {
        let escalated = LeaveSample.record(site: .escalated, company: .pending)
        #expect(LeaveRules.canDecide(escalated, as: .company))
        #expect(LeaveRules.canDecide(escalated, as: .companyRole))
        #expect(!LeaveRules.canDecide(escalated, as: .siteSupervisor))
        let fresh = LeaveSample.record()
        #expect(LeaveRules.canDecide(fresh, as: .siteSupervisor))
        #expect(!LeaveRules.canDecide(fresh, as: .guard))
        #expect(!LeaveRules.canDecide(LeaveSample.record(status: .approved, company: .approved), as: .company))
        #expect(!LeaveRules.canDecide(LeaveSample.record(isSalaryReleased: true), as: .company))
    }

    @Test("every day of a cancelled leave must be on or after the first day of the previous month")
    func cancellationWindow() {
        #expect(LeaveRules.isWithinCancellationWindow(LeaveSample.record(days: ["2023-10-01", "2023-10-02"]), clock: clock()))
        #expect(!LeaveRules.isWithinCancellationWindow(LeaveSample.record(days: ["2023-09-30", "2023-10-02"]), clock: clock()))
        #expect(!LeaveRules.isWithinCancellationWindow(LeaveSample.record(days: []), clock: clock()))
    }

    @Test("the company cancels an approved leave in the window; a staff member also needs leave list and update")
    func companyCancel() {
        let approved = LeaveSample.record(status: .approved, site: .approved, company: .approved)
        #expect(LeaveRules.canCompanyCancel(approved, viewer: viewer(.company), clock: clock()))
        #expect(!LeaveRules.canCompanyCancel(approved, viewer: viewer(.companyRole, [.leaveList]), clock: clock()))
        #expect(LeaveRules.canCompanyCancel(approved, viewer: viewer(.companyRole, [.leaveList, .leaveUpdate]), clock: clock()))
        #expect(!LeaveRules.canCompanyCancel(approved, viewer: viewer(.siteSupervisor), clock: clock()))
        #expect(!LeaveRules.canCompanyCancel(LeaveSample.record(), viewer: viewer(.company), clock: clock()))
        let changed = LeaveSample.record(status: .approved, company: .approved, isPolicyChanged: true)
        #expect(!LeaveRules.canCompanyCancel(changed, viewer: viewer(.company), clock: clock()))
    }

    @Test("one's own leave is cancelled and edited before its first day only")
    func ownLeave() {
        let future = LeaveSample.record(days: ["2023-11-16"])
        let today = LeaveSample.record(days: ["2023-11-15", "2023-11-16"])
        #expect(LeaveRules.canOwnerCancel(future, clock: clock()))
        #expect(!LeaveRules.canOwnerCancel(today, clock: clock()))
        #expect(LeaveRules.canOwnerCancel(LeaveSample.record(status: .approved, days: ["2023-11-16"]), clock: clock()))
        #expect(!LeaveRules.canOwnerCancel(LeaveSample.record(status: .rejected, days: ["2023-11-16"]), clock: clock()))

        #expect(LeaveRules.canEmployeeEdit(future, clock: clock()))
        #expect(!LeaveRules.canEmployeeEdit(LeaveSample.record(site: .approved, days: ["2023-11-16"]), clock: clock()))
        #expect(!LeaveRules.canEmployeeEdit(today, clock: clock()))

        let supervisorOwn = LeaveSample.record(site: .approved, company: .pending, days: ["2023-11-16"])
        #expect(LeaveRules.canSiteSupervisorEditOwn(supervisorOwn, clock: clock()))
        #expect(!LeaveRules.canSiteSupervisorEditOwn(LeaveSample.record(site: .approved, company: .approved, days: ["2023-11-16"]), clock: clock()))
    }

    @Test("a site supervisor's own leave is the one whose person is the supervisor")
    func ownSupervisorLeave() {
        let mine = LeaveSample.record(person: LeavePerson(id: "me"))
        #expect(LeaveRules.isOwnSiteSupervisorLeave(mine, viewer: viewer(.siteSupervisor)))
        #expect(!LeaveRules.isOwnSiteSupervisorLeave(mine, viewer: viewer(.company)))
        #expect(!LeaveRules.isOwnSiteSupervisorLeave(LeaveSample.record(), viewer: viewer(.siteSupervisor)))
    }

    @Test("a decision rewrites the site step for a site supervisor, the company step and status for the company")
    func applyingDecisions() {
        let leave = LeaveSample.record()
        let siteApproved = LeaveRules.applying(.approved, to: leave, by: .siteSupervisor)
        #expect(siteApproved.siteStatus == .approved)
        #expect(siteApproved.companyStatus == .pending)
        #expect(siteApproved.status == .pending)

        let companyRejected = LeaveRules.applying(.rejected, to: leave, by: .company)
        #expect(companyRejected.status == .rejected)
        #expect(companyRejected.companyStatus == .rejected)
        #expect(companyRejected.siteStatus == .pending)

        let cancelled = LeaveRules.applying(.cancelled, to: leave, by: .company)
        #expect(cancelled.status == .cancelled)
        #expect(cancelled.isCancelled == true)
        #expect(cancelled.siteStatus == .rejected)
        #expect(cancelled.companyStatus == .rejected)
    }

    @Test("a rejection needs a reason that is not blank")
    func rejectReason() {
        var draft = LeaveRejectDraft()
        #expect(draft.reasonError == nil)
        draft.reason = "   "
        #expect(draft.validate() == nil)
        #expect(draft.reasonError == .key(.rejectReasonCannotBeEmpty))
        #expect(draft.check.firstInvalidField == .reason)
        draft.reason = " Short staffed "
        #expect(draft.validate() == "Short staffed")
    }
}

@Suite("Leave: what the cards show")
struct LeaveCardTests {
    @Test("a cancelled leave shows one label; a site supervisor's the company step; others both")
    func steps() {
        let cancelled = LeaveCard(
            record: LeaveSample.record(status: .cancelled, site: .rejected, company: .rejected, isCancelled: true),
            viewer: viewer(.company),
            subjectIsSiteSupervisor: false,
            clock: clock()
        )
        #expect(cancelled.steps == .cancelled)
        let supervisor = LeaveCard(record: LeaveSample.record(site: .approved), viewer: viewer(.company), subjectIsSiteSupervisor: true, clock: clock())
        #expect(supervisor.steps == .companyOnly(.pending))
        let byRecord = LeaveCard(
            record: LeaveSample.record(person: LeavePerson(id: "ss-1", userType: 8)),
            viewer: viewer(.company),
            subjectIsSiteSupervisor: false,
            clock: clock()
        )
        #expect(byRecord.steps == .companyOnly(.pending))
        let employee = LeaveCard(record: LeaveSample.record(site: .escalated), viewer: viewer(.company), subjectIsSiteSupervisor: false, clock: clock())
        #expect(employee.steps == .both(site: .escalated, company: .pending))
    }

    @Test("a staff member's actions follow update, status update and view")
    func staffActions() {
        let pending = LeaveSample.record(site: .approved)
        let none = LeaveCard(record: pending, viewer: viewer(.companyRole, [.leaveList]), subjectIsSiteSupervisor: false, clock: clock())
        #expect(!none.showsEdit)
        #expect(!none.showsDecision)
        #expect(!none.canOpen)
        let all = LeaveCard(
            record: pending,
            viewer: viewer(.companyRole, [.leaveList, .leaveUpdate, .leaveStatusUpdate, .leaveView]),
            subjectIsSiteSupervisor: false,
            clock: clock()
        )
        #expect(all.showsEdit)
        #expect(all.showsDecision)
        #expect(all.canOpen)
        #expect(!all.showsCancel)
        #expect(all.hasActions)
    }

    @Test("the card names the type and its code, the days, who applied while pending and who decided")
    func texts() {
        let pending = LeaveCard(
            record: LeaveSample.record(days: ["2023-11-20"], durations: [.secondHalf]),
            viewer: viewer(.company),
            subjectIsSiteSupervisor: false,
            clock: clock()
        )
        #expect(pending.typeName == .verbatim("Casual Leave"))
        #expect(pending.typeCode == "CL")
        #expect(pending.dateRange == "Nov 20, 2023")
        #expect(pending.dayCount == LeaveDayCount(0.5))
        #expect(pending.dayCount.number == "0.5")
        #expect(pending.singleDayDuration == .secondHalf)
        #expect(pending.raisedBy == "Ali Hassan")
        #expect(pending.decider == nil)

        var rejected = LeaveSample.record(status: .rejected, company: .rejected, leaveName: nil)
        rejected.companyActionBy = LeavePerson(name: "Owner")
        rejected.companyRejectionReason = "Short staffed"
        let card = LeaveCard(record: rejected, viewer: viewer(.company), subjectIsSiteSupervisor: false, clock: clock())
        #expect(card.typeName == .key(.paidLeave))
        #expect(card.dateRange == "Nov 20, 2023 - Nov 21, 2023")
        #expect(card.dayCount.word == .days)
        #expect(card.singleDayDuration == nil)
        #expect(card.rejectionReason == "Short staffed")
        #expect(card.raisedBy == nil)
        #expect(card.decider == LeaveDecider(isRejection: true, name: "Owner"))
        #expect(card.decider?.text == .key(.rejectedBy, ["Owner"]))
    }

    @Test("one's own card offers Cancel before the leave starts")
    func ownCard() {
        let card = OwnLeaveCard(record: LeaveSample.record(), clock: clock())
        #expect(card.showsCancel)
        #expect(card.dateRange == "November 20, 2023 - November 21, 2023")
        #expect(card.dayCount.number == "2")
        let started = OwnLeaveCard(record: LeaveSample.record(days: ["2023-11-15"]), clock: clock())
        #expect(!started.showsCancel)
        #expect(started.dayCount.word == .day)
    }
}

@Suite("Leave: the details")
struct LeaveDetailsPresentationTests {
    @Test("the role of whoever applied")
    func roles() {
        #expect(LeaveDetails.role(of: nil) == .employee)
        #expect(LeaveDetails.role(of: 5) == .employee)
        #expect(LeaveDetails.role(of: 3) == .companyManagement)
        #expect(LeaveDetails.role(of: 4) == .companyRole)
        #expect(LeaveDetails.role(of: 8) == .siteSupervisor)
    }

    @Test("an approved leave names its approver; a cancelled one hides the steps")
    func timeline() {
        var approved = LeaveSample.record(status: .approved, site: .approved, company: .approved)
        approved.approvedBy = LeavePerson(name: "owner")
        approved.approvedAt = HomeSample.date("2023-11-12T06:30:00Z")
        let details = LeaveDetails(record: approved, clock: clock())
        #expect(details.steps == LeaveSteps(site: .approved, company: .approved))
        #expect(details.timeline.map(\.title) == [.approved, .leaveRequestRaised])
        #expect(details.timeline[0].lines == [.key(.approvedBy, ["Owner"]), .verbatim("12 Nov 2023, 09:30 AM")])
        #expect(details.leaveDates == "20 Nov 2023 - 21 Nov 2023")
        #expect(details.appliedOn == "10 Nov 2023")
        #expect(details.dayCount.number == "2")

        let cancelled = LeaveDetails(
            record: LeaveSample.record(status: .cancelled, site: .rejected, company: .rejected, isCancelled: true),
            clock: clock()
        )
        #expect(cancelled.steps == nil)
        #expect(cancelled.timeline[0].lines == [.key(.leaveRequestCancelledDesc)])

        var rejected = LeaveSample.record(status: .rejected, company: .rejected, reason: nil)
        rejected.rejectionReason = "No cover"
        let rejection = LeaveDetails(record: rejected, clock: clock())
        #expect(rejection.timeline[0].lines == [.key(.leaveRequestRejectedDesc), .key(.reasonRejection, ["No cover"])])
        #expect(rejection.reason == "-")
    }
}

@Suite("Leave: the calendar of the apply form")
struct LeavePlannerTests {
    private func planner(weekOffs: [Int] = [5, 6], holidays: [Holiday] = []) -> LeavePlanner {
        LeavePlanner(clock: clock(), weekOffDays: weekOffs, holidays: holidays)
    }

    @Test("week offs are not working days; holidays still are")
    func workingDays() {
        let holiday = Holiday(id: "h-1", title: "Prophet Day", date: LeaveSample.day("2023-11-19"))
        let days = planner(holidays: [holiday]).workingDays(from: LeaveSample.day("2023-11-16"), through: LeaveSample.day("2023-11-21"))
        #expect(days == ["2023-11-16", "2023-11-19", "2023-11-20", "2023-11-21"].map(LeaveSample.day))
        #expect(planner().hasOnlyWeekOffs(from: LeaveSample.day("2023-11-17"), through: LeaveSample.day("2023-11-18")))
        #expect(!planner(weekOffs: []).hasOnlyWeekOffs(from: LeaveSample.day("2023-11-17"), through: LeaveSample.day("2023-11-18")))
    }

    @Test("days off with the same reason in a row become one notice")
    func entries() {
        let holiday = Holiday(id: "h-1", title: "Prophet Day", date: LeaveSample.day("2023-11-19"))
        let entries = planner(holidays: [holiday]).entries(from: LeaveSample.day("2023-11-16"), through: LeaveSample.day("2023-11-20"))
        #expect(entries.count == 4)
        #expect(entries[0] == .workingDay(LeaveSample.day("2023-11-16"), text: "16-11-2023"))
        guard case .nonWorking(let weekOff) = entries[1], case .nonWorking(let festival) = entries[2] else {
            Issue.record("Expected two notices.")
            return
        }
        #expect(weekOff.reason == .weekOff)
        #expect(weekOff.startText == "17-11-2023")
        #expect(weekOff.endText == "18-11-2023")
        #expect(festival.reason == .holiday("Prophet Day"))
        #expect(festival.endText == nil)

        let onWeekOff = Holiday(date: LeaveSample.day("2023-11-18"))
        let mixed = planner(holidays: [onWeekOff]).entries(from: LeaveSample.day("2023-11-17"), through: LeaveSample.day("2023-11-18"))
        #expect(mixed.count == 2)
        if case .nonWorking(let span) = mixed[1] {
            #expect(span.reason == .weekOffAndHoliday(nil))
        }
    }

    @Test("one's own leave goes five days back, a leave on behalf a month, never before the join date")
    func window() {
        let own = planner().window(onBehalf: false, joinDay: nil)
        #expect(own.lowerBound == LeaveSample.day("2023-11-10"))
        #expect(own.upperBound == LeaveSample.day("2024-02-15"))
        let onBehalf = planner().window(onBehalf: true, joinDay: nil)
        #expect(onBehalf.lowerBound == LeaveSample.day("2023-10-15"))
        let joined = planner().window(onBehalf: true, joinDay: LeaveSample.day("2023-11-12"))
        #expect(joined.lowerBound == LeaveSample.day("2023-11-12"))
        let longAgo = planner().window(onBehalf: true, joinDay: LeaveSample.day("2020-01-01"))
        #expect(longAgo.lowerBound == LeaveSample.day("2023-10-15"))
    }

    @Test("the notice rule is the largest one the request reaches, else the smallest")
    func notice() {
        let annual = LeaveSample.types[2]
        let soon = planner().noticeViolation(of: annual, requestedDays: 2, earliestDay: LeaveSample.day("2023-11-17"))
        #expect(soon == LeaveNoticeRule(leaveDays: 1, applyBeforeDays: 3))
        #expect(planner().noticeViolation(of: annual, requestedDays: 2, earliestDay: LeaveSample.day("2023-11-20")) == nil)
        let long = planner().noticeViolation(of: annual, requestedDays: 5, earliestDay: LeaveSample.day("2023-11-20"))
        #expect(long == LeaveNoticeRule(leaveDays: 5, applyBeforeDays: 14))
        let half = planner().noticeViolation(of: annual, requestedDays: 0.5, earliestDay: LeaveSample.day("2023-11-16"))
        #expect(half == LeaveNoticeRule(leaveDays: 1, applyBeforeDays: 3))
        #expect(planner().noticeViolation(of: LeaveSample.types[0], requestedDays: 2, earliestDay: LeaveSample.day("2023-11-16")) == nil)
    }

    @Test("working days outside every active schedule conflict")
    func schedules() {
        let window = LeaveScheduleWindow(
            id: "s-1",
            fromDate: HomeSample.date("2023-11-20T05:00:00Z"),
            toDate: HomeSample.date("2023-11-21T05:00:00Z"),
            isCancel: 1
        )
        let cancelled = LeaveScheduleWindow(id: "s-2", fromDate: LeaveSample.day("2023-11-01"), toDate: LeaveSample.day("2023-11-30"), isCancel: 2)
        let conflict = planner().scheduleConflict(
            from: LeaveSample.day("2023-11-20"),
            through: LeaveSample.day("2023-11-23"),
            schedules: [window, cancelled]
        )
        #expect(conflict == LeaveScheduleConflict(days: ["2023-11-22", "2023-11-23"].map(LeaveSample.day), noActiveSchedule: false))
        let none = planner().scheduleConflict(from: LeaveSample.day("2023-11-20"), through: LeaveSample.day("2023-11-20"), schedules: [cancelled])
        #expect(none?.noActiveSchedule == true)
        #expect(planner().scheduleConflict(from: LeaveSample.day("2023-11-20"), through: LeaveSample.day("2023-11-21"), schedules: [window]) == nil)
    }
}
