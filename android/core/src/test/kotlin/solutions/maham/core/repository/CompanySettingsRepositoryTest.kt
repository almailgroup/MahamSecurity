package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.companysettings.CommonSettingField
import solutions.maham.core.companysettings.CompanySettingsDraft
import solutions.maham.core.companysettings.SelfieReminderConfiguration
import solutions.maham.core.companysettings.SelfieReminderSiteOverride
import solutions.maham.core.companysettings.SelfieReminderValues
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of the company, common and selfie reminder settings, against a scripted server. */
class CompanySettingsRepositoryTest {

    private val server = MockWebServer()
    private lateinit var repository: CompanySettingsRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultCompanySettingsRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String) = encryptedResponse("""{"message":"ok","data":$data}""")

    @Test
    fun theCompanyDetails_areReadWithTheirIds_andSavedLeavingOutWhatIsMissing() = runBlocking {
        server.enqueue(
            ok(
                """{"companyName":"Falcon","address":{"fullAddress":"Block 4","country":"Kuwait","zipCode":"13001"},
                |"countryId":{"_id":"c-1","name":"Kuwait"},"stateId":"s-1","attendanceTimezone":"Asia/Kuwait","logo":"logo/a.svg"}
                """.trimMargin(),
            ),
        )
        server.enqueue(ok("null"))
        server.enqueue(ok("{}"))

        val settings = repository.companySettings()
        assertEquals("Falcon", settings.companyName)
        assertEquals("c-1", settings.countryId)
        assertEquals("13001", settings.address?.zipCode)
        assertTrue(settings.isRecord)
        assertFalse(repository.companySettings().isRecord)
        repository.saveCompanySettings(
            CompanySettingsDraft(companyName = "Falcon", address = "Block 4", country = "Kuwait", countryId = "c-1", zipCode = "13001", logo = ""),
        )

        server.takeRequest().assertCall("GET", "/api/company/get-company-settings")
        server.takeRequest()
        server.takeRequest().run {
            assertCall("POST", "/api/company/create-company-settings")
            assertBody("""{"companyName":"Falcon","address":"Block 4","country":"Kuwait","countryId":"c-1","zipcode":"13001","logo":""}""")
        }
    }

    @Test
    fun theCommonSettings_sendEveryNumberAndTheHiddenOnesAsRead() = runBlocking {
        server.enqueue(ok("""{"days":"3","lateCheckInTime":10,"earlyCheckInTime":"15","guardAssetReturnEnabled":"true"}"""))
        server.enqueue(ok("{}"))

        val loaded = repository.commonSettings()
        assertEquals(15, loaded.earlyCheckInTime)
        assertEquals(true, loaded.guardAssetReturnEnabled)
        assertEquals(2880, CommonSettingField.LEAVE_ESCALATION_THRESHOLD.valueIn(loaded))
        val texts = CommonSettingField.entries.associateWith { "30" } + (CommonSettingField.EARLY_CHECK_IN to "abc")
        repository.saveCommonSettings(CommonSettingField.draft(loaded, texts, applyTo = 1, assetReturn = false, leavePolicyVisible = true))

        server.takeRequest().assertCall("GET", "/api/setting/v2/get-setting")
        server.takeRequest().run {
            assertCall("POST", "/api/setting/add-update-setting")
            val minutes = CommonSettingField.entries.filter { it != CommonSettingField.EARLY_CHECK_IN }.joinToString(",") { """"${it.key}":30""" }
            assertBody(
                """{"type":1,"days":3,"applyTo":1,"guardAssetReturnEnabled":false,"guardLeavePolicyVisible":true,
                |"lateCheckInTime":10,"earlyCheckOutTime":0,"earlyCheckInTime":0,$minutes}
                """.trimMargin(),
            )
        }
    }

    @Test
    fun theSelfieReminders_putTheCompanysNumbersAtTheTopAndTheSitesBeside() = runBlocking {
        server.enqueue(
            ok(
                """{"companyDefaults":{"selfieReminderEnabled":true,"selfieReminderCount":"3"},
                |"siteOverrides":[{"siteId":"site-1","selfieReminderEnabled":false,"selfieActionTimeoutMinutes":10},{"siteId":""},"odd"]}
                """.trimMargin(),
            ),
        )
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))
        server.enqueue(ok("""[{"_id":"site-1","name":"Harbour"},{"name":"No id"}]"""))

        val loaded = repository.selfieReminders()
        assertTrue(loaded.companyValues.isEnabled)
        assertEquals(3, loaded.companyValues.reminderCount)
        assertEquals(listOf("site-1"), loaded.sites.map { it.siteId })
        assertNull(loaded.sites.single().reminderCount)
        repository.saveSelfieReminders(
            SelfieReminderConfiguration(
                SelfieReminderValues(enabled = true, reminderCount = 4, actionTimeoutMinutes = 10, warningUploadMinutes = 15, resendCooldownMinutes = 30),
                listOf(SelfieReminderSiteOverride.of("site-1", SelfieReminderValues(enabled = false, reminderCount = 2))),
            ),
        )
        repository.saveSelfieReminders(SelfieReminderConfiguration(SelfieReminderValues(enabled = false)))
        assertEquals(listOf("site-1"), repository.sites().map { it.id })

        server.takeRequest().assertCall("GET", "/api/setting/selfie-reminder")
        server.takeRequest().run {
            assertCall("PUT", "/api/setting/selfie-reminder")
            assertBody(
                """{"selfieReminderEnabled":true,"selfieReminderCount":4,"selfieActionTimeoutMinutes":10,"selfieWarningUploadMinutes":15,
                |"selfieReminderResendCooldownMinutes":30,"siteOverrides":[{"siteId":"site-1","selfieReminderEnabled":false,"selfieReminderCount":2}]}
                """.trimMargin(),
            )
        }
        server.takeRequest().assertBody("""{"selfieReminderEnabled":false}""")
        server.takeRequest().assertCall("GET", "/api/site/site-list?page=0&limit=0")
    }
}
