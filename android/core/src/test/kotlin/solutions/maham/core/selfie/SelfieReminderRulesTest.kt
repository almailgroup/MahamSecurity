package solutions.maham.core.selfie

import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SelfieReminderPenalty
import solutions.maham.core.model.SelfieReminderPerson
import solutions.maham.core.session.Access

class SelfieReminderRulesTest {

    private fun rights(type: AccountType, vararg permissions: Permission) =
        SelfieReminderRights.of(Access(type, permissions.map { it.key }.toSet()))

    private fun missed(site: ApprovalStep = ApprovalStep.PENDING, company: ApprovalStep = ApprovalStep.PENDING, status: SelfieRequestStatus = SelfieRequestStatus.MISSED) =
        SelfieRequest(id = "r-1", status = status.value, siteStatus = site.value, companyStatus = company.value)

    @Test
    fun whoMayViewSendAndRevoke() {
        val company = rights(AccountType.COMPANY)
        assertTrue(company.canView && company.canSend && company.canRevoke && company.filtersBySite)
        val supervisor = rights(AccountType.SITE_SUPERVISOR)
        assertTrue(supervisor.canView && supervisor.canSend)
        assertFalse(supervisor.canRevoke || supervisor.filtersBySite)
        val bareRole = rights(AccountType.COMPANY_ROLE)
        assertFalse(bareRole.canView || bareRole.canSend || bareRole.canRevoke)
        assertTrue(bareRole.filtersBySite)
        val role = rights(AccountType.COMPANY_ROLE, Permission.MISSED_SELFIE_LIST, Permission.MISSED_SELFIE_SEND, Permission.PENALTY_REVIEW)
        assertTrue(role.canView && role.canSend && role.canRevoke)
        assertFalse(rights(AccountType.GUARD).canView)
    }

    @Test
    fun theSiteSupervisorRecommendsWhileBothStepsWait() {
        val supervisor = rights(AccountType.SITE_SUPERVISOR)

        assertTrue(supervisor.canReview(missed(), SelfieListType.MISSED))
        assertFalse(supervisor.canReview(missed(site = ApprovalStep.APPROVED), SelfieListType.MISSED))
        assertFalse(supervisor.canReview(missed(), SelfieListType.RESOLVED))
    }

    @Test
    fun theCompanyDecidesAfterTheSiteStep_anEscalation_orTheGuardsReason() {
        val company = rights(AccountType.COMPANY)
        val role = rights(AccountType.COMPANY_ROLE, Permission.MISSED_SELFIE_LIST)

        assertFalse(company.canReview(missed(), SelfieListType.MISSED))
        assertTrue(company.canReview(missed(site = ApprovalStep.APPROVED), SelfieListType.MISSED))
        assertTrue(role.canReview(missed(site = ApprovalStep.REJECTED), SelfieListType.MISSED))
        assertTrue(company.canReview(missed(site = ApprovalStep.ESCALATED), SelfieListType.MISSED))
        assertTrue(company.canReview(missed(status = SelfieRequestStatus.REASON_SUBMITTED), SelfieListType.MISSED))
        assertFalse(company.canReview(missed(site = ApprovalStep.APPROVED, company = ApprovalStep.APPROVED), SelfieListType.MISSED))
        assertFalse(company.canReview(missed(site = ApprovalStep.APPROVED), SelfieListType.SENT))
        assertFalse(rights(AccountType.GUARD).canReview(missed(site = ApprovalStep.APPROVED), SelfieListType.MISSED))
    }

    @Test
    fun missingSteps_areFilledInFromWhoReviewed_andFromTheDecision() {
        assertEquals(SelfieReviewSteps(ApprovalStep.APPROVED, ApprovalStep.PENDING), SelfieRequest(siteReviewedBy = "u-1").steps)
        assertEquals(SelfieReviewSteps(ApprovalStep.PENDING, ApprovalStep.APPROVED), SelfieRequest(companyReviewedBy = "u-2").steps)
        assertEquals(
            ApprovalStep.REJECTED,
            SelfieRequest(actionStatus = 2, reviewDecision = SelfieReviewDecision.REJECTED.value).steps.company,
        )
        assertEquals(ApprovalStep.APPROVED, SelfieRequest(actionStatus = 2, reviewDecision = 1).steps.company)
        // A step the server sends wins.
        assertEquals(ApprovalStep.PENDING, SelfieRequest(companyStatus = 1, actionStatus = 2, reviewDecision = 2).steps.company)
    }

    @Test
    fun theStepsSayWhenTheSiteRecommended_andWhenItWasEscalated() {
        assertTrue(SelfieReviewSteps(ApprovalStep.REJECTED, ApprovalStep.PENDING).showsSiteRecommendation)
        assertFalse(SelfieReviewSteps(ApprovalStep.REJECTED, ApprovalStep.APPROVED).showsSiteRecommendation)
        assertFalse(SelfieReviewSteps(ApprovalStep.ESCALATED, ApprovalStep.PENDING).showsSiteRecommendation)
        assertTrue(SelfieReviewSteps(ApprovalStep.ESCALATED, ApprovalStep.PENDING).escalatedToCompany)
    }

    @Test
    fun aRejectionThatDecidesTheDay_canBeRevokedOnce() {
        val final = SelfieRequest(id = "r-1", isDayFinalAttendanceAction = true, reviewDecision = 2, reviewAction = SelfieReviewAction.PENALTY.value)

        assertTrue(final.isRevocableDayFinal)
        assertTrue(rights(AccountType.COMPANY).canRevoke(final))
        assertFalse(rights(AccountType.SITE_SUPERVISOR).canRevoke(final))
        assertFalse(final.copy(dayFinalRevoked = true).isRevocableDayFinal)
        assertFalse(final.copy(isDayFinalAttendanceAction = false).isRevocableDayFinal)
        assertFalse(final.copy(reviewDecision = 1).isRevocableDayFinal)
        assertFalse(final.copy(reviewAction = 9).isRevocableDayFinal)
    }

    @Test
    fun theOwnershipOfARejection() {
        val rejected = SelfieRequest(reviewDecision = 2, reviewAction = SelfieReviewAction.ABSENT.value)

        assertEquals(DayFinalOwnership.CURRENT, rejected.copy(isDayFinalAttendanceAction = true).dayFinalOwnership)
        assertEquals(DayFinalOwnership.REVOKED, rejected.copy(dayFinalRevoked = true).dayFinalOwnership)
        assertEquals(DayFinalOwnership.REPLACED, rejected.dayFinalOwnership)
        assertNull(SelfieRequest(reviewDecision = 1).dayFinalOwnership)
        assertNull(rejected.copy(reviewAction = null).dayFinalOwnership)
    }

    @Test
    fun whoSentIt_theDeadline_andThePenalty() {
        assertEquals(SelfieSender.Person("Aisha"), SelfieRequest(requestedByUser = SelfieReminderPerson(name = " Aisha ")).sender)
        assertEquals(SelfieSender.System, SelfieRequest(source = 1).sender)
        assertEquals(SelfieSender.Nobody, SelfieRequest(source = 2).sender)

        val deadline = Instant.parse("2026-12-02T10:00:00Z")
        val grace = Instant.parse("2026-12-02T10:10:00Z")
        assertEquals(grace, SelfieRequest(deadlineAt = deadline, graceDeadlineAt = grace).shownDeadline)
        assertEquals(deadline, SelfieRequest(deadlineAt = deadline).shownDeadline)

        val penalised = SelfieRequest(reviewDecision = 2, reviewAction = 3, penalty = SelfieReminderPenalty(companyPenaltyAmount = 5.0))
        assertEquals(5.0, penalised.penaltyAmount!!, 0.0)
        assertEquals(2.5, penalised.copy(penalty = SelfieReminderPenalty(sitePenaltyAmount = 2.5, companyPenaltyAmount = 5.0)).penaltyAmount!!, 0.0)
        assertNull(penalised.copy(reviewAction = 1).penaltyAmount)
        assertNull(penalised.copy(penalty = SelfieReminderPenalty(companyPenaltyAmount = 0.0)).penaltyAmount)
    }

    @Test
    fun theReviewDialogs_checkLikeTheServer() {
        assertEquals(SelfieReviewProblem.APPROVE_REASON, SelfieReviewRules.approveProblem(" ok  "))
        assertNull(SelfieReviewRules.approveProblem("Was on patrol"))

        assertEquals(SelfieReviewProblem.REJECT_REASON, SelfieReviewRules.rejectProblem("no", SelfieReviewAction.ABSENT, null, ""))
        assertNull(SelfieReviewRules.rejectProblem("Not on site", SelfieReviewAction.HALF_DAY, null, ""))
        assertEquals(SelfieReviewProblem.PENALTY_OPTION, SelfieReviewRules.rejectProblem("Not on site", SelfieReviewAction.PENALTY, null, "5"))
        assertEquals(SelfieReviewProblem.PENALTY_AMOUNT, SelfieReviewRules.rejectProblem("Not on site", SelfieReviewAction.PENALTY, "o-1", "0"))
        assertEquals(SelfieReviewProblem.PENALTY_AMOUNT, SelfieReviewRules.rejectProblem("Not on site", SelfieReviewAction.PENALTY, "o-1", "."))
        assertNull(SelfieReviewRules.rejectProblem("Not on site", SelfieReviewAction.PENALTY, "o-1", "7.5"))
        assertTrue(SelfieReviewRules.acceptsAmountInput("12.50"))
        assertFalse(SelfieReviewRules.acceptsAmountInput("1,5"))
    }

    @Test
    fun theReviewBodies() {
        assertEquals(SelfieReviewBody(decision = 1, reviewNotes = "Was on patrol"), SelfieReviewBody.approve(" Was on patrol "))
        assertEquals(
            SelfieReviewBody(decision = 2, reviewAction = 3, reviewNotes = "Not on site", penaltyOptionId = "o-1", penaltyAmount = 7.5),
            SelfieReviewBody.reject("Not on site", SelfieReviewAction.PENALTY, "o-1", 7.5),
        )
        assertEquals(
            SelfieReviewBody(decision = 2, reviewAction = 1, reviewNotes = "Not on site"),
            SelfieReviewBody.reject("Not on site", SelfieReviewAction.ABSENT, "o-1", 7.5),
        )
    }

    @Test
    fun theRevokeChoices_followThePreviousDecisionOfTheDay() {
        val alone = RevokeChoices.of(SelfieRequest())
        assertTrue(alone.approveOnly)
        assertEquals(listOf(RevokeAttendanceAction.APPROVE), alone.choices)
        assertEquals(RevokeAttendanceAction.APPROVE, alone.preselected)

        val afterPenalty = RevokeChoices.of(
            SelfieRequest(hasPreviousDayFinalAction = true, previousDayFinalRejectionActionType = 3, previousDayFinalPenaltyAmount = 5.0),
        )
        assertFalse(afterPenalty.approveOnly)
        assertEquals(RevokeAttendanceAction.entries, afterPenalty.choices)
        assertNull(afterPenalty.preselected)
        assertEquals(ApprovalActionLabel.RejectedPenaltyAmount("5"), afterPenalty.previousAction)
        assertEquals(
            ApprovalActionLabel.HalfDay,
            RevokeChoices.of(SelfieRequest(hasPreviousDayFinalAction = true, previousDayFinalActionLabel = "Half Day")).previousAction,
        )
        assertNull(RevokeChoices.of(SelfieRequest(hasPreviousDayFinalAction = true)).previousAction)
    }

    @Test
    fun theSendBodies_forEachTarget() {
        assertEquals(SelfieSendBody(1, targetId = "g-1"), SelfieSendBody.of(SelfieSendTarget.GUARD, "g-1", emptySet(), emptySet()))
        assertEquals(SelfieSendBody(3, targetId = "s-1"), SelfieSendBody.of(SelfieSendTarget.SITE, "s-1", emptySet(), emptySet()))
        assertEquals(
            SelfieSendBody(1, guardIds = listOf("g-1", "g-2")),
            SelfieSendBody.of(SelfieSendTarget.GUARD_GROUP, null, linkedSetOf("g-1", "g-2"), emptySet()),
        )
        assertEquals(SelfieSendBody(1, targetId = "g-1", guardIds = listOf("g-1")), SelfieSendBody.of(SelfieSendTarget.GUARD_GROUP, null, setOf("g-1"), emptySet()))
        assertEquals(SelfieSendBody(4, siteIds = listOf("s-1")), SelfieSendBody.of(SelfieSendTarget.SITES, null, emptySet(), setOf("s-1")))
        assertNull(SelfieSendBody.of(SelfieSendTarget.GUARD, null, setOf("g-1"), emptySet()))
        assertNull(SelfieSendBody.of(SelfieSendTarget.SITES, "s-1", emptySet(), emptySet()))
    }

    @Test
    fun theActionsAlreadyTaken_areNamedAsTheApprovalScreensNameThem() {
        assertEquals(ApprovalActionLabel.Approved, ApprovalActionLabels.of(SelfieExistingAction(companyStatus = 2)))
        assertEquals(ApprovalActionLabel.Absent, ApprovalActionLabels.of(SelfieExistingAction(status = 3, rejectionActionType = 1)))
        assertEquals(ApprovalActionLabel.SelfieHalfDay, ApprovalActionLabels.of(SelfieExistingAction(status = 3, rejectionActionType = 2)))
        assertEquals(
            ApprovalActionLabel.RejectedPenaltyAmount("7.5"),
            ApprovalActionLabels.of(SelfieExistingAction(companyStatus = 3, rejectionActionType = 3, penaltyAmount = 7.5)),
        )
        assertEquals(ApprovalActionLabel.Rejected, ApprovalActionLabels.of(SelfieExistingAction(companyStatus = 3)))
        assertEquals(ApprovalActionLabel.Revoked, ApprovalActionLabels.of(SelfieExistingAction(companyStatus = 3, actionLabel = "Revoked")))
        assertEquals(ApprovalActionLabel.PartiallyApproved, ApprovalActionLabels.of(SelfieExistingAction(siteStatus = 2)))
        assertEquals(ApprovalActionLabel.PendingLateCheckIn, ApprovalActionLabels.of(SelfieExistingAction(siteStatus = 1)))
        // Only the approval screens read the kind of a pending request.
        assertEquals(ApprovalActionLabel.PendingLateCheckIn, ApprovalActionLabels.of(SelfieExistingAction(type = 2, siteStatus = 1)))
        assertEquals(
            ApprovalActionLabel.PendingEarlyCheckOut,
            ApprovalActionLabels.of(SelfieExistingAction(type = 2, siteStatus = 1), readsRequestType = true),
        )
        assertEquals(
            ApprovalActionLabel.PendingLateCheckIn,
            ApprovalActionLabels.of(SelfieExistingAction(type = 1, siteStatus = 1), readsRequestType = true),
        )
        assertEquals(ApprovalActionLabel.Text("Custom"), ApprovalActionLabels.of(SelfieExistingAction(actionLabel = "Custom")))
        assertEquals(ApprovalActionLabel.None, ApprovalActionLabels.of(SelfieExistingAction()))
        assertEquals(ApprovalActionLabel.RejectedPenaltyAmount("12.5"), ApprovalActionLabels.legacy("Rejected + Penalty 12.5"))
        assertEquals(ApprovalActionLabel.Unknown, ApprovalActionLabels.rejection(9, null))
        assertEquals(ApprovalActionLabel.Pending, ApprovalActionLabels.rejection(null, null))
        assertTrue(isMultipleActionsWarning("attendance.Shift_action_warning_multiple"))
        assertFalse(isMultipleActionsWarning(null))
    }

    @Test
    fun theStatesOfARequest() {
        assertEquals(SelfieRequestStatus.REASON_SUBMITTED, SelfieRequest(status = 6).state)
        assertEquals(SelfieRequestStatus.MISSED, SelfieRequest(status = 1).state)
        assertEquals(ExistingRequestKind.MISSED_SELFIE, ExistingRequestKind.of(3))
        assertNull(ExistingRequestKind.of(0))
        assertEquals(SelfieHistoryEvent.REVOKED, SelfieHistoryEvent.of(6))
    }
}
