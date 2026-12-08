package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.role.RoleQuery
import solutions.maham.core.role.StaffDraft
import solutions.maham.core.role.StaffQuery
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of roles and staff accounts, against a scripted server. */
class RoleRepositoryTest {

    private val server = MockWebServer()
    private lateinit var repository: RoleRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultRoleRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    @Test
    fun theRoleList_skipsTheListCheck_sendsStatusAsStatus_andDropsRowsWithoutAnId() = runBlocking {
        server.enqueue(ok("""[{"_id":"r-1","roleName":"Desk","status":1},{"roleName":"Nobody"}]""", total = 3))

        val page = repository.roles(2, 10, RoleQuery(search = " desk ", status = 2))

        server.takeRequest().run {
            assertEquals("/api/role/list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "page" to "2", "limit" to "10", "search" to "desk", "status" to "2"), url.parameters())
        }
        assertEquals(listOf("r-1"), page.items.map { it.id })
        assertTrue(page.items.single().isActiveRole)
        assertEquals(3, page.total)
    }

    @Test
    fun everyRole_isAskedWithoutPaging() = runBlocking {
        server.enqueue(ok("""[{"_id":"r-1","roleName":"Desk","status":1},{"_id":"r-2","roleName":"Old","status":2}]"""))

        val roles = repository.allRoles()

        assertEquals(mapOf("isPermission" to "true", "page" to "0", "limit" to "0"), server.takeRequest().url.parameters())
        assertEquals(listOf("r-1", "r-2"), roles.map { it.id })
    }

    @Test
    fun theCatalogue_keepsEachModule_inTheOrderOfItsOldestPermission() = runBlocking {
        server.enqueue(
            ok(
                """{"Site":[{"_id":"64b000000000000000000003","permissionName":"site_list","showName":"Site list"},
                |{"_id":"64b000000000000000000004","permissionName":"site_add","showName":"Add site"}],
                |"Employee":[{"_id":"64a000000000000000000001","permissionName":"employee_list","showName":"Employee list"}],
                |"Empty":[],"Broken":[{"showName":"No id"}]}
                """.trimMargin(),
            ),
        )

        val catalog = repository.permissionCatalog()

        server.takeRequest().run { assertCall("GET", "/api/permission/list") }
        assertEquals(listOf("Employee", "Site"), catalog.groups.map { it.name })
        assertEquals(listOf("Site list", "Add site"), catalog.groups[1].permissions.map { it.showName })
        assertEquals("site_add", catalog.groups[1].permissions[1].permissionName)
        assertEquals(3, catalog.allIds.size)
    }

    @Test
    fun aRolesDetails_giveTheIdsItHolds_andAMissingRoleHoldsNone() = runBlocking {
        server.enqueue(ok("""{"hasSubAdmin":false,"allPermission":{"_id":"r-1","roleName":"Desk","status":1,"permissions":[{"_id":"p-1","permissionName":"site_list"},{"_id":"p-2"}]}}"""))
        server.enqueue(ok("""{"hasSubAdmin":false,"allPermission":[]}"""))

        val details = repository.roleDetails("r-1")
        val missing = repository.roleDetails("r-9")

        server.takeRequest().run { assertCall("GET", "/api/role/details?id=r-1") }
        assertEquals(listOf("p-1", "p-2"), details.permissionIds)
        assertEquals("Desk", details.roleName)
        assertTrue(missing.permissionIds.isEmpty())
    }

    @Test
    fun rolesAreCreatedChangedSwitchedAndDeleted() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }

        repository.createRole("Desk", listOf("p-1", "p-2"))
        repository.updateRole("r-1", "Front desk", listOf("p-2"))
        repository.toggleRoleStatus("r-1")
        repository.deleteRole("r-1")

        server.takeRequest().run {
            assertCall("POST", "/api/role/add")
            assertBody("""{"roleName":"Desk","permissionIds":["p-1","p-2"]}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/role/edit")
            assertBody("""{"roleId":"r-1","roleName":"Front desk","permissionIds":["p-2"]}""")
        }
        server.takeRequest().run { assertCall("PUT", "/api/role/update-status?id=r-1") }
        server.takeRequest().run { assertCall("DELETE", "/api/role/delete?id=r-1") }
    }

    @Test
    fun theStaffList_readsThePopulatedRole_orABareRoleId() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"u-1","name":"Lina","email":"lina@example.com","mobile":"+965 55512345","isActive":1,"roleId":{"_id":"r-1","roleName":"Desk"}},
                |{"_id":"u-2","name":"Omar","isActive":2,"roleId":"r-2"},{"name":"Nobody"}]
                """.trimMargin(),
                total = 2,
            ),
        )

        val page = repository.staff(1, 10, StaffQuery(search = "lina", isActive = 1))

        assertEquals(
            mapOf("page" to "1", "limit" to "10", "search" to "lina", "isActive" to "1"),
            server.takeRequest().url.parameters(),
        )
        assertEquals(listOf("u-1", "u-2"), page.items.map { it.id })
        assertEquals("Desk", page.items[0].role?.roleName)
        assertEquals("r-2", page.items[1].role?.id)
        assertFalse(page.items[1].isActiveMember)
    }

    @Test
    fun aNewAccountSendsItsPassword_aChangeNeverDoes() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }
        val draft = StaffDraft(name = "Lina", email = "lina@example.com", mobile = "+965 55512345", roleId = "r-1", password = "Secret#12")

        repository.createStaff(draft)
        repository.updateStaff("u-1", draft)
        repository.toggleStaffStatus("u-1")
        repository.deleteStaff("u-1")

        server.takeRequest().run {
            assertCall("POST", "/api/role/add-sub-admin")
            assertBody("""{"name":"Lina","email":"lina@example.com","mobile":"+965 55512345","password":"Secret#12","roleId":"r-1"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/role/update-sub-admin")
            assertBody("""{"id":"u-1","name":"Lina","email":"lina@example.com","mobile":"+965 55512345","roleId":"r-1"}""")
        }
        server.takeRequest().run { assertCall("PATCH", "/api/role/update-sub-admin-status?id=u-1") }
        server.takeRequest().run { assertCall("DELETE", "/api/role/delete-sub-admin?id=u-1") }
    }
}
