package solutions.maham.core.penalty

import java.time.LocalDate
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiJson
import solutions.maham.core.selfie.ApprovalActionLabel
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.RevokeChoices
import solutions.maham.core.session.Access
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.PenaltyAmountError
import solutions.maham.core.task.PenaltyCommentError
import solutions.maham.core.task.TaskWorkforce

class PenaltyRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    // Statuses

    @Test
    fun aMissingStatusIsPending_andAnUnknownOneIsNone() {
        assertEquals(PenaltyStatus.PENDING, PenaltyStatus.of(null))
        assertEquals(PenaltyStatus.REVOKED, PenaltyStatus.of(4))
        assertNull(PenaltyStatus.of(9))
        assertTrue(Penalty().isPending)
        assertTrue(Penalty(status = 2).showsCompanyAmount)
        assertTrue(Penalty(status = 4).showsCompanyAmount)
        assertFalse(Penalty(status = 3).showsCompanyAmount)
    }

    // Who may do what

    @Test
    fun theCompanyDoesEverything_aGuardOnlyReadsTheirOwn() {
        val company = PenaltyRights.of(access(AccountType.COMPANY))
        assertTrue(company.canView && company.canOpen && company.canAdd && company.canReview && company.canFilterBySite)
        assertTrue(company.showsWorkforceTabs && company.canExport && company.countsPending)

        val guard = PenaltyRights.of(access(AccountType.GUARD))
        assertTrue(guard.canView && guard.canOpen)
        assertFalse(guard.canAdd || guard.canReview || guard.canFilterBySite || guard.showsWorkforceTabs || guard.canExport)
    }

    @Test
    fun aSiteSupervisorRaisesAgainstEmployeesOnly_andNeverReviews() {
        val supervisor = PenaltyRights.of(access(AccountType.SITE_SUPERVISOR))
        assertTrue(supervisor.showsWorkforceTabs)
        assertTrue(supervisor.canAddOn(TaskWorkforce.EMPLOYEES))
        assertFalse(supervisor.canAddOn(TaskWorkforce.SITE_SUPERVISORS))
        assertFalse(supervisor.canReview)
        assertFalse("the site filter is the company side's", supervisor.canFilterBySite)
        assertFalse("its badges come from the dashboard", supervisor.countsPending)
        assertFalse(supervisor.canDecide(Penalty(status = 1)))
    }

    @Test
    fun aCompanyRoleNeedsEachKey() {
        val bare = PenaltyRights.of(access(AccountType.COMPANY_ROLE))
        assertFalse(bare.canView || bare.canOpen || bare.canAdd || bare.canReview || bare.canFilterBySite)

        val reviewer = PenaltyRights.of(
            access(AccountType.COMPANY_ROLE, Permission.PENALTY_LIST, Permission.PENALTY_VIEW, Permission.PENALTY_REVIEW, Permission.SITE_SUPERVISOR_LIST),
        )
        assertTrue(reviewer.canView && reviewer.canOpen && reviewer.canReview && reviewer.canFilterBySite)
        assertFalse(reviewer.canAdd)
        assertTrue(reviewer.canDecide(Penalty(status = 1)))
        assertFalse(reviewer.canDecide(Penalty(status = 2)))
        assertTrue(reviewer.canRevoke(Penalty(status = 2)))
        assertFalse(reviewer.canRevoke(Penalty(status = 4)))
        assertTrue(reviewer.filtersBySupervisor(TaskWorkforce.EMPLOYEES))
        assertFalse(reviewer.filtersBySupervisor(TaskWorkforce.SITE_SUPERVISORS))
    }

    // The filter

    @Test
    fun anotherSiteDropsTheSupervisor_andDatesStayInOrder() {
        val site = SiteOption(id = "s-1", name = "Tower")
        val filter = PenaltyFilter(site = site, siteSupervisor = PenaltyPerson("p-1", "Ali"))
        assertEquals("p-1", filter.withSite(site.copy(name = "Tower A")).siteSupervisor?.id)
        assertNull(filter.withSite(SiteOption(id = "s-2")).siteSupervisor)

        val dated = PenaltyFilter(toDate = LocalDate.of(2026, 11, 2)).withFromDate(LocalDate.of(2026, 11, 5))
        assertNull(dated.toDate)
        assertEquals(LocalDate.of(2024, 1, 1), PenaltyFilter.earliestDay(LocalDate.of(2026, 12, 2)))
        assertTrue(PenaltyFilter(siteSupervisor = PenaltyPerson("p-1", "Ali")).isApplied)
    }

    @Test
    fun aPersonIsListedWithTheEmail_andShownByTheName() {
        assertEquals("Ali (ali@example.com)", PenaltyPerson("g-1", "Ali", " ali@example.com ").label)
        assertEquals("Ali", PenaltyPerson("g-1", "Ali").label)
        assertEquals("ali@example.com", PenaltyPerson("g-1", "", "ali@example.com").label)
    }

    @Test
    fun aChangedPenaltyStaysOnlyInAListOfItsStatus() {
        assertTrue(PenaltyFilter().keeps(Penalty(status = 3)))
        assertTrue(PenaltyFilter(status = PenaltyStatus.APPROVED).keeps(Penalty(status = 2)))
        assertFalse(PenaltyFilter(status = PenaltyStatus.PENDING).keeps(Penalty(status = 2)))
    }

    // Review

    @Test
    fun theApproveDialogStartsWithTheRaisedAmount_andChecksItsRange() {
        assertEquals("25", PenaltyReviewRules.initialAmount(Penalty(sitePenaltyAmount = 25.0)))
        assertEquals("12.5", PenaltyReviewRules.initialAmount(Penalty(sitePenaltyAmount = 12.5)))
        assertEquals("0", PenaltyReviewRules.initialAmount(Penalty()))
        assertEquals(ApproveAmountError.REQUIRED, PenaltyReviewRules.approveError(" "))
        assertEquals(ApproveAmountError.OUT_OF_RANGE, PenaltyReviewRules.approveError("0"))
        assertEquals(ApproveAmountError.OUT_OF_RANGE, PenaltyReviewRules.approveError("100000"))
        assertNull(PenaltyReviewRules.approveError("99999.99"))
        assertTrue(PenaltyReviewRules.rejectReasonMissing("  "))
    }

    @Test
    fun theReviewAndRevokeBodiesCarryOnlyWhatTheyNeed() {
        assertEquals("""{"status":2,"companyPenaltyAmount":15.5}""", ApiJson.encodeToString(PenaltyReviewBody.serializer(), PenaltyReviewBody.approve(15.5)))
        assertEquals("""{"status":3,"rejectReason":"Wrong person"}""", ApiJson.encodeToString(PenaltyReviewBody.serializer(), PenaltyReviewBody.reject(" Wrong person ")))
        assertEquals("""{"revokeReason":"Mistake"}""", ApiJson.encodeToString(PenaltyRevokeBody.serializer(), PenaltyRevokeBody("Mistake")))
    }

    @Test
    fun aDayFinalPenaltyOffersToKeepTheEarlierDecision_whenThereIsOne() {
        val alone = RevokeChoices.of(hasPreviousAction = false, previousRejectionActionType = null, previousPenaltyAmount = null, previousActionLabel = null)
        assertEquals(listOf(RevokeAttendanceAction.APPROVE), alone.choices)
        assertEquals(RevokeAttendanceAction.APPROVE, alone.preselected)

        val afterHalfDay = RevokeChoices.of(hasPreviousAction = true, previousRejectionActionType = 3, previousPenaltyAmount = 5.0, previousActionLabel = "Absent")
        assertEquals(RevokeAttendanceAction.entries, afterHalfDay.choices)
        assertNull(afterHalfDay.preselected)
        assertEquals(ApprovalActionLabel.RejectedPenaltyAmount("5"), afterHalfDay.previousAction)
    }

    // Options

    @Test
    fun everyLanguageNeedsATitleOfTwoTo150Characters() {
        assertEquals(PenaltyOptionTitleError.REQUIRED, PenaltyOptionRules.titleError(""))
        assertEquals(PenaltyOptionTitleError.TOO_SHORT, PenaltyOptionRules.titleError(" a "))
        assertEquals(PenaltyOptionTitleError.TOO_LONG, PenaltyOptionRules.titleError("x".repeat(151)))
        assertNull(PenaltyOptionRules.titleError("Late"))
        val titles = mapOf(AppLanguage.ENGLISH to "Late", AppLanguage.ARABIC to "تأخير", AppLanguage.HINDI to "", AppLanguage.URDU to "")
        assertEquals(AppLanguage.HINDI, PenaltyOptionRules.firstInvalid(titles))
        assertEquals(mapOf("en" to "Late", "ar" to "تأخير", "hi" to "", "ur" to ""), PenaltyOptionRules.title(titles))
    }

    @Test
    fun theOptionAmountIsOptional_butAboveZeroWhenGiven() {
        assertTrue(PenaltyOptionRules.amountValid(""))
        assertTrue(PenaltyOptionRules.amountValid("12.50"))
        assertFalse(PenaltyOptionRules.amountValid("0"))
        assertNull(PenaltyOptionRules.parseAmount(" "))
        assertEquals(12.5, PenaltyOptionRules.parseAmount("12.5")!!, 0.0)
    }

    @Test
    fun othersAndDefaultOptionsAreLocked_inAnyLanguage() {
        assertTrue(PenaltyOptionRules.isLocked(PenaltyOption(isDefault = true)))
        assertTrue(PenaltyOptionRules.isLocked(PenaltyOption(title = LocalizedText(mapOf("en" to " Others ")))))
        assertTrue(PenaltyOptionRules.isLocked(PenaltyOption(title = LocalizedText(mapOf("ar" to "أخرى")))))
        assertTrue(PenaltyOptionRules.isLocked(PenaltyOption(name = "OTHERS")))
        assertFalse(PenaltyOptionRules.isLocked(PenaltyOption(title = LocalizedText(mapOf("en" to "Other duties")))))
    }

    @Test
    fun anOptionIsListedWithItsPresetAmount() {
        val option = PenaltyOption(title = LocalizedText(mapOf("en" to "Late", "ar" to "تأخير")), amount = 15.0)
        assertEquals("Late (15.00)", option.pickerLabel("en"))
        assertEquals("تأخير (15.00)", option.pickerLabel("ar"))
        assertEquals("15.00", option.formattedAmount)
        assertEquals("—", PenaltyOption().formattedAmount)
    }

    // The add form

    private fun draft(type: AccountType = AccountType.SITE_SUPERVISOR) = PenaltyDraft(
        requiresLocation = type != AccountType.COMPANY,
        canChooseWorkforce = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE,
        workforce = TaskWorkforce.EMPLOYEES,
        today = LocalDate.of(2026, 12, 2),
    )

    private fun complete(draft: PenaltyDraft) = draft.copy(
        site = SiteOption(id = "s-1"),
        person = PenaltyPerson("g-1", "Ali"),
        option = PenaltyOption(id = "o-1"),
        amount = "15.00",
        comments = "Late again",
    )

    @Test
    fun aPenaltyIsForADayFromTheFirstOfLastMonthToToday() {
        val draft = draft()
        assertEquals(LocalDate.of(2026, 11, 1), draft.earliestDate)
        assertEquals(LocalDate.of(2026, 11, 1), draft.withDate(LocalDate.of(2026, 11, 1)).date)
        assertEquals(draft.today, draft.withDate(LocalDate.of(2026, 10, 31)).date)
        assertEquals(draft.today, draft.withDate(LocalDate.of(2026, 12, 3)).date)
    }

    @Test
    fun anotherSiteOrKindOfPersonPicksThePersonAgain() {
        val filled = complete(draft(AccountType.COMPANY))
        assertEquals("g-1", filled.withSite(SiteOption(id = "s-1")).person?.id)
        assertNull(filled.withSite(SiteOption(id = "s-2")).person)
        val supervisors = filled.withWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        assertNull(supervisors.site)
        assertNull(supervisors.person)
        assertEquals("a site supervisor cannot switch", TaskWorkforce.EMPLOYEES, complete(draft()).withWorkforce(TaskWorkforce.SITE_SUPERVISORS).workforce)
    }

    @Test
    fun theFieldsComeFirst_thenTheLocation() {
        val empty = draft()
        assertEquals(PenaltyFormProblem.FIELDS, empty.problem())
        assertEquals(PenaltyAmountError.REQUIRED, empty.amountError)
        assertEquals(PenaltyCommentError.REQUIRED, empty.commentError)
        assertEquals(PenaltyCommentError.TOO_SHORT, empty.copy(comments = "late").commentError)
        assertEquals(PenaltyFormProblem.LOCATION, complete(empty).problem())
        assertNull(complete(empty).copy(position = DevicePosition(29.37, 47.97)).problem())
        assertNull("the company is not asked where it is", complete(draft(AccountType.COMPANY)).problem())
    }

    @Test
    fun theFieldsAreCompleteWithoutTheLocation_soSubmitTriesToSendAndAsksForIt() {
        assertFalse(draft().fieldsComplete)
        assertFalse(complete(draft()).copy(comments = "late").fieldsComplete)
        assertFalse(complete(draft()).copy(person = null).fieldsComplete)
        assertTrue("the location is checked once the form is sent", complete(draft()).fieldsComplete)
    }

    @Test
    fun theRequestCarriesTheDayTheKindAndTheImages_andTheLocationForAllButTheCompany() {
        val located = complete(draft()).copy(position = DevicePosition(29.37, 47.97))
        val image = PenaltyAttachmentBody(path = "image/a.jpg", fileUrl = "image/a.jpg", name = "a.jpg", size = 10, type = "image/jpeg")
        val body = located.request(listOf(image))!!
        assertEquals(
            Json.parseToJsonElement(
                """{"guardId":"g-1","comments":"Late again","penaltyAmount":15.0,"penaltyOptionId":"o-1","latitude":29.37,"longitude":47.97,
                    "date":"2026-12-02","siteId":"s-1","assigneeUserType":5,
                    "attachments":[{"path":"image/a.jpg","fileUrl":"image/a.jpg","name":"a.jpg","size":10,"type":"image/jpeg"}]}""",
            ),
            Json.parseToJsonElement(ApiJson.encodeToString(PenaltyCreateBody.serializer(), body)),
        )
        val company = complete(draft(AccountType.COMPANY)).copy(position = DevicePosition(1.0, 2.0)).request(emptyList())!!
        assertNull(company.latitude)
        assertNull(company.attachments)
        assertNull(draft().request(emptyList()))
    }

    // Reading penalties

    @Test
    fun aPenaltyIsReadFromEitherShapeTheServerSends() {
        val populated = ApiJson.decodeFromString(
            Penalty.serializer(),
            """{"_id":"p-1","guardId":{"_id":"g-1","name":"Ali","mobile":"+965 5000"},"siteManagementId":"s-1","siteName":"Tower",
                "penaltyOptionId":{"_id":"o-1","title":{"en":"Late"},"amount":"15"},"sitePenaltyAmount":"15",
                "location":{"type":"Point","coordinates":[47.97,29.37]},
                "attachments":[{"fileUrl":"image/a.jpg","name":"a.jpg"},{"path":"image/b.jpg"},"odd"],"status":2}""",
        )
        assertEquals("Ali", populated.personName)
        assertEquals("s-1", populated.site?.id)
        assertEquals("Tower", populated.siteDisplayName)
        assertEquals("Late", populated.penaltyOption?.displayName("en"))
        assertEquals(15.0, populated.penaltyAmount!!, 0.0)
        assertEquals(29.37 to 47.97, populated.place)
        assertEquals(listOf("image/a.jpg", "image/b.jpg"), populated.attachments.map { it.key })

        val bare = ApiJson.decodeFromString(Penalty.serializer(), """{"_id":"p-2","guardId":"g-2","guardName":"Sara","penaltyOptionId":"o-2","latitude":1.5,"longitude":2.5}""")
        assertEquals("g-2", bare.guard?.id)
        assertEquals("Sara", bare.personName)
        assertNull(bare.penaltyOption)
        assertEquals(1.5 to 2.5, bare.place)
    }

    @Test
    fun theRecordsKeepWhatTheListsShowed_andForgetItWithTheSession() = kotlinx.coroutines.runBlocking {
        val records = PenaltyRecords()
        records.remember(Penalty(id = "p-1"))
        records.remember(PenaltyOption(id = "o-1"))
        assertEquals("p-1", records.penalty("p-1")?.id)
        assertEquals("o-1", records.option("o-1")?.id)
        records.markChanged()
        assertEquals(1, records.version.value)
        records.onSessionEnded()
        assertNull(records.penalty("p-1"))
        assertNull(records.option("o-1"))
    }

    @Test
    fun aDecidedPenalty_isHandedToTheList_whileAnyOtherChangeLoadsItAgain() {
        val records = PenaltyRecords()
        val approved = Penalty(id = "p-1", status = 2)
        val revoked = Penalty(id = "p-2", status = 4)
        assertEquals(emptyList<Penalty>(), records.changesAfter(0))

        records.markChanged(approved)
        records.markChanged(revoked)
        assertEquals(2, records.version.value)
        assertEquals(listOf(approved, revoked), records.changesAfter(0))
        assertEquals(listOf(revoked), records.changesAfter(1))
        assertEquals(emptyList<Penalty>(), records.changesAfter(2))

        // A new penalty cannot be patched in.
        records.markChanged()
        assertNull(records.changesAfter(1))
        records.markChanged(approved)
        assertEquals(listOf(approved), records.changesAfter(3))

        // Changes older than those kept cannot be told apart: the list loads again.
        repeat(25) { records.markChanged(approved) }
        assertNull(records.changesAfter(3))
        assertEquals(listOf(approved), records.changesAfter(records.version.value - 1))
    }
}
