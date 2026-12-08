package solutions.maham.core.asset

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetAssignmentRef
import solutions.maham.core.model.AssetPhoto
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiJson
import solutions.maham.core.session.Access
import solutions.maham.core.task.LocalFile

class AssetRulesTest {

    private fun rights(type: AccountType, vararg permissions: Permission, user: User? = null) =
        AssetRights.of(Access(type, permissions.map { it.key }.toSet()), user)

    private val pool = Asset(id = "a-1", status = 1, isActive = 1)
    private val atSite = Asset(id = "a-2", status = 3, isActive = 1, currentSiteId = "s-1", currentSupervisorId = "sv-1")
    private val withEmployee = Asset(
        id = "a-3",
        status = 4,
        isActive = 1,
        currentGuardId = "g-1",
        currentSiteIds = listOf("s-1"),
        activeAssignment = AssetAssignmentRef(batchId = "b-1", level = 2, batchStatus = 2),
    )

    // Who may do what

    @Test
    fun theCompanyHasEveryButton_onWhatEachAssetAllows() {
        val company = rights(AccountType.COMPANY)
        assertEquals(
            listOf(AssetAction.VIEW_DETAILS, AssetAction.HISTORY, AssetAction.EDIT, AssetAction.ASSIGN, AssetAction.DELETE),
            company.listActions(pool),
        )
        assertEquals(
            listOf(AssetAction.VIEW_DETAILS, AssetAction.HISTORY, AssetAction.EDIT, AssetAction.RETURN, AssetAction.REASSIGN),
            company.listActions(withEmployee),
        )
        assertEquals(
            listOf(AssetAction.HISTORY, AssetAction.EDIT, AssetAction.ASSIGN, AssetAction.TOGGLE, AssetAction.DELETE),
            company.detailActions(pool),
        )
        assertTrue(company.canToggle(pool))
        assertFalse(company.canToggle(atSite))
    }

    @Test
    fun aCompanyRoleNeedsTheKeyOfEachStep() {
        val reader = rights(AccountType.COMPANY_ROLE, Permission.ASSET_LIST)
        assertTrue(reader.canView)
        assertEquals(emptyList<AssetAction>(), reader.listActions(pool))
        val viewer = rights(AccountType.COMPANY_ROLE, Permission.ASSET_LIST, Permission.ASSET_VIEW, Permission.ASSET_ASSIGN)
        assertEquals(listOf(AssetAction.VIEW_DETAILS, AssetAction.HISTORY, AssetAction.ASSIGN), viewer.listActions(pool))
        assertTrue(viewer.canReassign)
    }

    @Test
    fun aSiteSupervisorGivesSiteAssetsToEmployees_andCannotManageThem() {
        val site = rights(AccountType.SITE_SUPERVISOR)
        assertFalse(site.canAdd || site.canUpdate || site.canDelete || site.canViewHistory)
        assertEquals(listOf(AssetAction.VIEW_DETAILS, AssetAction.ASSIGN, AssetAction.RETURN), site.listActions(atSite))
        assertEquals(listOf(AssetAction.VIEW_DETAILS, AssetAction.RETURN, AssetAction.REASSIGN), site.listActions(withEmployee))
        assertFalse("an asset with the site shows no state to its supervisor", site.showsStatus(atSite))
        assertTrue(site.showsStatus(withEmployee))
        assertFalse(site.filtersBySite)
    }

    @Test
    fun aGuardHandsOnTheirAsset_andReturnsItOnlyWhenAllowed() {
        val held = withEmployee.copy(serverCanReturn = true)
        val guard = rights(AccountType.GUARD)
        assertTrue(guard.canView)
        assertFalse(guard.canOpen || guard.canFilter || guard.showsActiveState)
        assertEquals(listOf(AssetAction.REASSIGN), guard.listActions(held))

        val allowed = rights(AccountType.GUARD, user = User(accountType = AccountType.GUARD, guardDetails = solutions.maham.core.model.GuardDetails(assetReturnEnabled = true)))
        assertTrue(allowed.canEmployeeReturn)
        assertEquals(listOf(AssetAction.RETURN, AssetAction.REASSIGN), allowed.listActions(held))
        assertEquals(listOf(AssetAction.REASSIGN), allowed.listActions(held.copy(serverCanReturn = false)))
    }

    // Returns and moves

    @Test
    fun anAssetGoesBackFromTheStepItWasGivenWith() {
        assertFalse(pool.canReturn)
        assertTrue("a site asset without a known step goes back from its site", atSite.canReturn)
        assertFalse(atSite.copy(activeAssignment = AssetAssignmentRef(batchId = "b-1", level = 2, batchStatus = 2)).canReturn)
        assertTrue(atSite.copy(activeAssignment = AssetAssignmentRef(batchId = "b-1", level = 1)).canReturn)
        assertTrue(withEmployee.canReturn)
        assertFalse(withEmployee.copy(activeAssignment = AssetAssignmentRef(batchId = "b-1", level = 2, batchStatus = 4)).canReturn)
        assertFalse(withEmployee.copy(activeAssignment = null).canReturn)
    }

    @Test
    fun whoMayMoveWhichAsset() {
        assertTrue(atSite.showsReassign(siteActor = false, companyActor = true))
        assertFalse(atSite.showsReassign(siteActor = true, companyActor = false))
        assertTrue(withEmployee.showsReassign(siteActor = true, companyActor = false))
        assertFalse(withEmployee.copy(isActive = 2).showsReassign(siteActor = false, companyActor = true))
    }

    @Test
    fun theHolderIsTheEmployee_elseTheSupervisor_elseTheSite_elseThePool() {
        assertEquals(AssetHolder.Named("Ali"), Asset(currentGuardName = "Ali", currentSupervisorName = "Sam").holder)
        assertEquals(AssetHolder.Named("Tower"), Asset(currentSupervisorName = " ", currentSiteName = "Tower").holder)
        assertEquals(AssetHolder.CompanyPool, Asset().holder)
    }

    // Texts

    @Test
    fun namesSerialsAndCategoriesFollowTheFlutterPatterns() {
        assertEquals(AssetTextError.REQUIRED, AssetTextRules.nameError("  "))
        assertEquals(AssetTextError.TOO_SHORT, AssetTextRules.nameError("A"))
        assertEquals(AssetTextError.TOO_LONG, AssetTextRules.nameError("A".repeat(51)))
        assertEquals(AssetTextError.FORMAT, AssetTextRules.nameError("Radio #1"))
        assertNull(AssetTextRules.nameError("راديو 1"))
        assertNull(AssetTextRules.serialError("SN-12/A_3.0"))
        assertEquals(AssetTextError.FORMAT, AssetTextRules.serialError("SN 12"))
        assertNull(AssetTextRules.categoryError("Safety gear"))
        assertEquals(AssetTextError.FORMAT, AssetTextRules.categoryError("Gear & tools"))
        assertTrue(AssetTextRules.notesTooLong("x".repeat(256)))
    }

    // The add and edit form

    @Test
    fun theFormSendsTheKeptPhotosAndTheNewOnes_andClearsAnEmptiedDescription() {
        val stored = AssetPhoto(name = "old.jpg", path = "asset/old.jpg", type = "image/jpeg", size = 3)
        val draft = AssetDraft.edit(
            Asset(id = "a-1", name = "Radio", serialNumber = "SN-1", categoryRef = solutions.maham.core.model.AssetCategoryRef(id = "c-1"), condition = 3, description = "Old", photos = listOf(stored)),
        ).copy(description = " ", photos = listOf(AssetFormPhoto.Stored(stored), AssetFormPhoto.Picked(LocalFile("/p/new.png", "new.png", "image/png", 9))))
        assertEquals(AssetCondition.DAMAGED, draft.condition)
        assertTrue(draft.isValid)
        assertEquals(1, draft.pickedFiles.size)
        val body = draft.body(
            listOf(
                UploadedAssetPhoto(name = "new.png", fileUrl = "asset/new.png", fileType = "image/png", fileSize = 9, thumbnail = "asset/thumbnail/new.png"),
                UploadedAssetPhoto(name = "scan.pdf", fileUrl = "asset/scan.pdf", fileType = "application/pdf", fileSize = 7),
            ),
        )
        assertEquals(
            Json.parseToJsonElement(
                """{"name":"Radio","serialNumber":"SN-1","category":"c-1","condition":3,"description":null,
                    "photos":[{"name":"old.jpg","fileUrl":"asset/old.jpg","fileType":"image/jpeg","fileSize":3},
                              {"name":"new.png","fileUrl":"asset/new.png","fileType":"image/png","fileSize":9,"thumbnail":"asset/thumbnail/new.png"},
                              {"name":"scan.pdf","fileUrl":"asset/scan.pdf","fileType":"application/pdf","fileSize":7}]}""",
            ),
            body,
        )
        assertFalse(AssetDraft.add().copy(name = "Radio", serialNumber = "SN-1").isValid)
        assertEquals(AssetCondition.GOOD, AssetDraft.add().condition)
    }

    // The assign form

    @Test
    fun theFormOpensWhereTheAssetIs() {
        assertEquals(AssetAssignTarget.EMPLOYEE, AssetAssignDraft.start(siteActor = true, reassign = false, preset = null).target)
        val moveEmployee = AssetAssignDraft.start(siteActor = false, reassign = true, preset = withEmployee)
        assertEquals(AssetAssignTarget.EMPLOYEE, moveEmployee.target)
        assertEquals("s-1", moveEmployee.siteId)
        val giveSite = AssetAssignDraft.start(siteActor = false, reassign = false, preset = atSite)
        assertEquals(AssetAssignTarget.SUPERVISOR, giveSite.target)
        assertEquals("s-1", giveSite.siteId)
        assertNull(AssetAssignDraft.start(siteActor = false, reassign = false, preset = pool).siteId)
        assertEquals(listOf("a-1"), AssetAssignDraft.start(siteActor = false, reassign = false, preset = pool).assetIds)
    }

    @Test
    fun aSupervisorGetsPoolAssets_anEmployeePoolOrTheSitesOwn() {
        val other = Asset(id = "a-9", status = 3, isActive = 1, currentSiteId = "s-2")
        val toSupervisor = AssetAssignDraft.start(siteActor = false, reassign = false, preset = null).withSite("s-1")
        assertEquals(AssetStatus.AVAILABLE, toSupervisor.assetStatus)
        assertEquals(listOf("a-1"), toSupervisor.offered(listOf(pool, atSite, other)).map { it.id })
        val toEmployee = toSupervisor.withTarget(AssetAssignTarget.EMPLOYEE)
        assertNull(toEmployee.assetStatus)
        assertEquals(listOf("a-1", "a-2"), toEmployee.offered(listOf(pool, atSite, other)).map { it.id })
        assertFalse(toEmployee.matches(pool.copy(isActive = 2)))

        val site = AssetAssignDraft.start(siteActor = true, reassign = false, preset = null)
        assertEquals(AssetStatus.WITH_SITE, site.assetStatus)
        assertNull("a site supervisor's employees are all of theirs", site.employeeSiteId)
        assertEquals(listOf("a-2", "a-9"), site.offered(listOf(pool, atSite, other)).map { it.id })
    }

    @Test
    fun anotherSiteOrTargetStartsThePeopleAndTheAssetsAgain_exceptTheMovedAsset() {
        val draft = AssetAssignDraft.start(siteActor = false, reassign = false, preset = pool).withSite("s-1").copy(userId = "sv-1")
        assertTrue(draft.withTarget(AssetAssignTarget.EMPLOYEE).assetIds.isEmpty())
        assertNull(draft.withTarget(AssetAssignTarget.EMPLOYEE).userId)
        val moving = AssetAssignDraft.start(siteActor = false, reassign = true, preset = withEmployee)
        assertEquals(listOf("a-3"), moving.withSite("s-2").submittedAssetIds)
        assertEquals(
            "the person who holds the asset is not offered",
            listOf("g-2"),
            moving.offeredPeople(listOf(AssetPerson("g-1", "Ali"), AssetPerson("g-2", "Sara"))).map { it.id },
        )
    }

    @Test
    fun theStepNeedsAssetsASiteAndAPerson_inThatOrder() {
        val empty = AssetAssignDraft.start(siteActor = false, reassign = false, preset = null)
        assertEquals(AssetAssignProblem.ASSETS, empty.problem())
        assertEquals(AssetAssignProblem.SITE, empty.copy(assetIds = listOf("a-1")).problem())
        assertEquals(AssetAssignProblem.PERSON, empty.copy(assetIds = listOf("a-1"), siteId = "s-1").problem())
        assertEquals(AssetAssignProblem.NOTES, empty.copy(notes = "x".repeat(256)).problem())

        val toSupervisor = empty.copy(assetIds = listOf("a-1"), siteId = "s-1", userId = "sv-1", notes = " Handle with care ")
        assertEquals(AssetAssignBody(level = 1, toSiteId = "s-1", toUserId = "sv-1", assetIds = listOf("a-1"), notes = "Handle with care"), toSupervisor.body())
        val moving = AssetAssignDraft.start(siteActor = false, reassign = true, preset = withEmployee).copy(userId = "g-2")
        assertEquals(AssetAssignBody(level = 2, toUserId = "g-2", assetIds = listOf("a-3"), reassign = true), moving.body())
        assertEquals(
            """{"level":2,"toUserId":"g-2","assetIds":["a-3"],"reassign":true}""",
            ApiJson.encodeToString(AssetAssignBody.serializer(), moving.body()!!),
        )
    }

    // Reading assets

    @Test
    fun anAssetIsReadFromEitherShapeTheServerSends() {
        val asset = ApiJson.decodeFromString(
            Asset.serializer(),
            """{"_id":"a-1","category":{"_id":"c-1","title":"Radios"},"currentSiteIds":[{"_id":"s-1","name":"Tower"}],"currentGuardId":"null",
                "activeAssignment":{"batchId":{"_id":"b-1"},"level":"2","batchStatus":2},
                "history":[{"action":"ASSIGN","actorId":{"name":"Omar"},"fromSiteName":"Tower","toGuardId":{"name":"Ali"},"fromStatus":3,"toStatus":4},"odd"],
                "photos":[{"path":"asset/a.jpg","name":"a.jpg"}],"canReturn":true}""",
        )
        assertEquals("c-1", asset.categoryId)
        assertEquals("Radios", asset.categoryTitle)
        assertEquals("s-1", asset.siteId)
        assertNull(asset.guardId)
        assertEquals("b-1", asset.activeAssignment?.batchId)
        assertEquals(2, asset.activeAssignment?.level)
        assertEquals("Omar", asset.history.single().actor)
        assertEquals("Tower → Ali", asset.history.single().movement)
        assertEquals(listOf("asset/a.jpg"), asset.photos.map { it.key })
        assertEquals(true, asset.serverCanReturn)

        val bare = ApiJson.decodeFromString(Asset.serializer(), """{"_id":"a-2","category":"c-2","categoryName":"Keys"}""")
        assertEquals("c-2", bare.categoryId)
        assertEquals("Keys", bare.categoryTitle)
    }
}
