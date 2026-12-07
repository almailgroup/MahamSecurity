package solutions.maham.core.repository

import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.employee.EmployeeDraft
import solutions.maham.core.employee.EmployeePresentAddress
import solutions.maham.core.employee.EmployeeQuery
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.LeaveBalanceOverride
import solutions.maham.core.model.FileBody
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.profile.Gender
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of the employees, the employee types and an account's new password, against a scripted server. */
class EmployeeRepositoryTest {

    private val server = MockWebServer()
    private lateinit var employees: EmployeeRepository
    private lateinit var passwords: AccountPasswordRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        employees = DefaultEmployeeRepository(client)
        passwords = DefaultAccountPasswordRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    // Employees

    @Test
    fun theList_sendsThePageAndEveryFilter_andDropsRowsWithoutAnId() = runBlocking {
        server.enqueue(ok("""[{"_id":"g-1","name":"Omar","guard":{"guardNumber":"E-7","siteManagementId":"s-1"}},{"name":"Nobody"}]""", total = 12))
        server.enqueue(ok("[]"))

        val page = employees.employees(2, 10, EmployeeQuery(search = " omar ", isActive = 1, siteId = "s-1", employeeTypeId = "t-1", expiredOnly = true))
        employees.employees(1, 10, EmployeeQuery(search = "  ", siteId = ""))

        server.takeRequest().run {
            assertEquals("/api/gaurd/guard-list", url.encodedPath)
            assertEquals(
                mapOf(
                    "isPermission" to "true", "page" to "2", "limit" to "10", "search" to "omar", "isActive" to "1",
                    "siteId" to "s-1", "guardTypeId" to "t-1", "isExpire" to "1",
                ),
                url.parameters(),
            )
        }
        assertEquals(listOf("g-1"), page.items.map { it.id })
        assertEquals("E-7", page.items.single().details?.guardNumber)
        assertEquals("s-1", page.items.single().siteId)
        assertEquals(12, page.total)
        assertEquals(mapOf("isPermission" to "true", "page" to "1", "limit" to "10"), server.takeRequest().url.parameters())
    }

    @Test
    fun oneEmployee_isReadWithItsJoinedRecords() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"g-1","name":"Omar","isActive":1,"guardType":"t-9","siteDetails":{"_id":"s-1","name":"Gate"},
                |"guard":{"weekOffDays":[5,6],"leavePolicyId":"lp-1","experience":"4"},
                |"guardDocuments":[{"_id":"d-1","fileUrl":"document/a.pdf","name":"a.pdf"}],
                |"leavePolicyDetails":{"_id":"lp-1","policyName":"Standard"}}
                """.trimMargin(),
            ),
        )

        val employee = employees.employee("g-1")

        server.takeRequest().run {
            assertEquals("/api/gaurd/get-guard", url.encodedPath)
            assertEquals(mapOf("guardId" to "g-1"), url.parameters())
        }
        assertTrue(employee.isActiveEmployee)
        assertEquals("a type named by its id alone is kept", "t-9", employee.employeeType?.id)
        assertEquals("Gate", employee.site?.name)
        assertEquals(listOf(5, 6), employee.details?.weekOffDays)
        assertEquals(4, employee.details?.experience)
        assertEquals("lp-1", employee.leavePolicyId)
        assertEquals("Standard", employee.leavePolicy?.policyName)
        assertEquals(listOf("document/a.pdf"), employee.documents.map { it.fileUrl })
    }

    @Test
    fun aNewEmployee_sendsThePasswordAndNoId_andAChangeTheIdAndTheRemovedFiles() = runBlocking {
        repeat(2) { server.enqueue(ok("{}")) }
        val draft = EmployeeDraft(
            name = "Omar Ali",
            email = "omar@example.com",
            mobile = "+965 55512345",
            password = "Secret#12",
            gender = Gender.MALE,
            dateOfBirth = LocalDate.of(1990, 5, 1),
            height = "180",
            weight = "80.5",
            employeeTypeId = "t-1",
            joinDate = LocalDate.of(2026, 1, 4),
            address = "Block 1",
            country = "Kuwait",
            countryId = "c-1",
            presentAddress = EmployeePresentAddress(fullAddress = "Block 2", country = "Kuwait", countryId = "c-1"),
            nationalityId = "c-1",
            civilId = "123456789012",
            civilIdExpiry = LocalDate.of(2030, 1, 1),
            siteId = "s-1",
            leavePolicyId = "lp-1",
            weekOffDays = listOf(5, 6),
            notes = "",
            newDocuments = listOf(FileBody.uploaded("document/a.pdf", "a.pdf", 2048, "document")),
        )

        employees.create(draft)
        employees.update("g-1", draft.copy(password = null, employeeNumber = "E-7", removedDocumentIds = listOf("d-1")))

        val shared = """
            "name":"Omar Ali","email":"omar@example.com","mobile":"+965 55512345","gender":"male",
            "dateOfBirth":"1990-05-01","height":"180","weight":"80.5","guardType":"t-1","joinDate":"2026-01-04",
            "address":"Block 1","country":"Kuwait","countryId":"c-1","nationality":"c-1","siteManagementId":"s-1",
            "leavePolicyId":"lp-1","weekOffDays":[5,6],"assetReturnEnabled":false,"notes":"",
            "presentAddress":{"fullAddress":"Block 2","country":"Kuwait","state":"","city":""},"presentAddressCountryId":"c-1",
            "civilId":"123456789012","civilIdExpiryDate":"2030-01-01",
            "guardDocument":[{"path":"document/a.pdf","fileUrl":"document/a.pdf","name":"a.pdf","size":2048,"type":"document"}]
        """.trimIndent()
        server.takeRequest().run {
            assertCall("POST", "/api/gaurd/add-guard")
            assertBody("""{$shared,"password":"Secret#12"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/gaurd/update-guard")
            assertBody(
                """{$shared,"guardId":"g-1","guardNumber":"E-7","removeDocument":["d-1"],
                |"passportNumber":null,"passportExpiryDate":null,"drivingLicence":null,"drivingLicenceExpiryDate":null}
                """.trimMargin(),
            )
        }
    }

    @Test
    fun theStepsOfAnEmployee_useTheirPaths() = runBlocking {
        repeat(3) { server.enqueue(ok("{}")) }

        employees.delete("g-1")
        employees.toggleStatus("g-1")
        employees.sendDocumentNotification("g-1")

        server.takeRequest().run {
            assertEquals("DELETE", method)
            assertEquals("/api/gaurd/delete-guard", url.encodedPath)
            assertEquals(mapOf("guardId" to "g-1"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("PATCH", method)
            assertEquals("/api/gaurd/guard-status", url.encodedPath)
            assertEquals(mapOf("guardId" to "g-1"), url.parameters())
        }
        server.takeRequest().run {
            assertCall("POST", "/api/gaurd/send-manual-notification")
            assertBody("""{"guardId":"g-1"}""")
        }
    }

    // Employee types

    @Test
    fun theTypes_arePaged_orReadWhole() = runBlocking {
        server.enqueue(ok("""[{"_id":"t-1","title":"Guard","isActive":1},{"title":"No id"}]""", total = 3))
        server.enqueue(ok("""[{"_id":"t-2","title":"Driver","isActive":1}]"""))

        val page = employees.types(1, 10, " gua ", 2)
        val all = employees.allTypes(1)

        server.takeRequest().run {
            assertEquals("/api/gaurd/get-guard-types", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "page" to "1", "limit" to "10", "search" to "gua", "isActive" to "2"), url.parameters())
        }
        assertEquals(listOf("t-1"), page.items.map { it.id })
        assertEquals(3, page.total)
        assertEquals("the whole list has no page", mapOf("isPermission" to "true", "isActive" to "1"), server.takeRequest().url.parameters())
        assertEquals(listOf("Driver"), all.map { it.title })
    }

    @Test
    fun theStepsOfAType_useTheirPathsAndBodies() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }

        employees.createType("Night guard")
        employees.renameType(EmployeeType(id = "t-1", title = "Guard", isActive = 2), "Day guard")
        employees.deleteType("t-1")
        employees.toggleType("t-1")

        server.takeRequest().run {
            assertCall("POST", "/api/gaurd/add-guard-type")
            assertBody("""{"title":"Night guard"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/gaurd/update-guard-type")
            assertBody("""{"_id":"t-1","title":"Day guard","isActive":2}""")
        }
        server.takeRequest().run {
            assertCall("DELETE", "/api/gaurd/delete-guard-type")
            assertBody("""{"_id":"t-1"}""")
        }
        server.takeRequest().run {
            assertEquals("PATCH", method)
            assertEquals("/api/gaurd/active-guard-types", url.encodedPath)
            assertEquals(mapOf("guardTypeId" to "t-1"), url.parameters())
        }
    }

    // The lists of the form

    @Test
    fun theListsOfTheForm_comeFromTheirPaths() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1","name":"Gate","isActive":1},{"_id":"s-2","name":"Tower","isActive":2},{"name":"x"}]"""))
        server.enqueue(ok("""[{"_id":"lp-1","policyName":"Standard"}]"""))
        server.enqueue(ok("""[{"_id":"st-1","name":"Hawalli"}]"""))
        server.enqueue(ok("""[{"_id":"ci-1","name":"Salmiya"}]"""))
        server.enqueue(ok("""{"guardAssetReturnEnabled":true}"""))

        val sites = employees.sites()
        val policies = employees.leavePolicies()
        val states = employees.states("c-1")
        val cities = employees.cities("st-1")
        val defaults = employees.formDefaults()

        server.takeRequest().run {
            assertEquals("/api/site/site-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true"), url.parameters())
        }
        assertEquals(listOf(true, false), sites.map { it.isActiveSite })
        assertEquals("/api/company-leave-policy/company-get-leave-policies", server.takeRequest().url.encodedPath)
        assertEquals(listOf("Standard"), policies.map { it.policyName })
        server.takeRequest().run {
            assertEquals("/api/countries/list-states", url.encodedPath)
            assertEquals(mapOf("country_id" to "c-1"), url.parameters())
        }
        assertEquals(listOf("Hawalli"), states.map { it.name })
        server.takeRequest().run {
            assertEquals("/api/countries/list-cities", url.encodedPath)
            assertEquals(mapOf("state_id" to "st-1"), url.parameters())
        }
        assertEquals(listOf("Salmiya"), cities.map { it.name })
        assertEquals("/api/setting/v2/get-setting", server.takeRequest().url.encodedPath)
        assertEquals(true, defaults.assetReturnEnabled)
    }

    @Test
    fun theSelfieReminderSettings_readTheCompanyDefaultAndTheSiteOverrides() = runBlocking {
        val settings = """{"companyDefaults":{"selfieReminderEnabled":false},
            |"siteOverrides":[{"siteId":"s-1","selfieReminderEnabled":true},{"siteId":"s-2"}]}""".trimMargin()
        server.enqueue(ok(settings))
        server.enqueue(ok(settings))

        val read = employees.selfieReminderSettings(skipsPermission = true)
        employees.selfieReminderSettings(skipsPermission = false)

        server.takeRequest().run {
            assertEquals("/api/setting/selfie-reminder", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true"), url.parameters())
        }
        assertEquals(emptyMap<String, String?>(), server.takeRequest().url.parameters())
        assertFalse(read.isEnabled)
        assertTrue(read.isEnabledAt("s-1"))
        assertFalse("an override without a value falls back to the default", read.isEnabledAt("s-2"))
    }

    @Test
    fun aChangeOfLeavePolicy_isChecked_previewed_andConfirmedWithTheDays() = runBlocking {
        server.enqueue(ok("""{"canChange":true}"""))
        server.enqueue(
            ok(
                """{"newPolicyName":"Senior","oldLeaveSummary":[{"leaveCode":"AL","leaveName":"Annual","allocated":30,"taken":4}],
                |"newLeaveBalances":[{"leaveCode":"AL","leaveName":"Annual","leaveType":1,"allocatedDays":35}]}
                """.trimMargin(),
            ),
        )
        server.enqueue(ok("{}"))

        val check = employees.leavePolicyChangeCheck("g-1")
        val preview = employees.previewLeavePolicyChange("g-1", "lp-2")
        employees.confirmLeavePolicyChange("g-1", "lp-2", listOf(LeaveBalanceOverride("AL", 35.0), LeaveBalanceOverride("SL", 2.5)))

        server.takeRequest().run { assertCall("GET", "/api/gaurd/g-1/leave-policy/can-change") }
        assertEquals(true, check.canChange)
        server.takeRequest().run {
            assertCall("PUT", "/api/gaurd/g-1/leave-policy/change")
            assertBody("""{"newPolicyId":"lp-2"}""")
        }
        assertEquals("Senior", preview.newPolicyName)
        assertEquals(4.0, preview.currentSummary.single().taken)
        assertEquals(35.0, preview.newBalances.single().allocatedDays)
        server.takeRequest().run {
            assertCall("POST", "/api/gaurd/g-1/leave-policy/confirm")
            assertBody("""{"newPolicyId":"lp-2","leaveBalanceOverrides":[{"leaveCode":"AL","allocatedDays":35},{"leaveCode":"SL","allocatedDays":2.5}]}""")
        }
    }

    @Test
    fun aRefusedChangeCheck_readsTheReason() = runBlocking {
        server.enqueue(ok("""{"canChange":false,"reason":"PENDING_LEAVES"}"""))

        val check = employees.leavePolicyChangeCheck("g-1")

        assertEquals(false, check.canChange)
        assertEquals("PENDING_LEAVES", check.reason)
    }

    // Password

    @Test
    fun aNewPassword_isSentForTheUser() = runBlocking {
        server.enqueue(ok("{}"))

        passwords.resetPassword("u-1", "Secret#12", "Secret#12")

        server.takeRequest().run {
            assertCall("POST", "/api/user/auth/reset-user-password")
            assertBody("""{"userId":"u-1","newPassword":"Secret#12","confirmPassword":"Secret#12"}""")
        }
    }

    @Test
    fun aRefusal_isThrownWithTheServersMessage() {
        server.enqueue(jsonResponse(400, """{"error":"Email already exists"}"""))

        val failure = failureOf<ApiException.Http> { employees.create(EmployeeDraft(name = "Omar")) }

        assertEquals(400, failure.status)
        assertEquals("Email already exists", failure.serverMessage)
    }

    @Test
    fun aTypeWithoutAnId_isNotRenamed() = runBlocking {
        server.enqueue(ok("{}"))

        employees.renameType(EmployeeType(title = "Guard"), "Day guard")
        employees.toggleType("t-1")

        assertEquals("the first request is the toggle", "/api/gaurd/active-guard-types", server.takeRequest().url.encodedPath)
        assertEquals(1, server.requestCount)
    }
}
