package solutions.maham.feature.auth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.network.ApiException
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.EntryScreen
import solutions.maham.navigation.FeatureRegistry

class AuthFeatureTest {

    @Test
    fun `the feature supplies all three entry screens, so a fresh install starts on the intro`() {
        val registry = FeatureRegistry.of(listOf(AuthFeature()))

        EntryScreen.entries.forEach { assertNotNull(it.name, registry.entryScreen(it)) }
        assertEquals(AppRoute.Intro, registry.entryFor(AppRoute.Intro))
        assertEquals(AppRoute.SignIn, registry.entryFor(AppRoute.SignIn))
    }

    @Test
    fun `every 403 is worded as an inactive account`() {
        val inactive = uiText(R.string.your_account_is_currently_inactive_please_contact_support_to_reactivate)

        assertEquals(inactive, httpFailure(403, "Company package expired").toAuthMessage())
        assertEquals(inactive, httpFailure(403).toAuthMessage())
    }

    @Test
    fun `other refusals keep the server's words`() {
        assertEquals(uiText("User not found"), httpFailure(404, "User not found").toAuthMessage())
        assertEquals(uiText("Too many requests. Try again later."), httpFailure(429, "Too many requests. Try again later.").toAuthMessage())
        assertEquals(uiText(R.string.unknown_error_title), httpFailure(400).toAuthMessage())
        assertEquals(
            uiText("Password is required"),
            ApiException.Http(status = 422, serverMessage = null, fieldErrors = mapOf("password" to "Password is required"))
                .toAuthMessage(),
        )
    }

    @Test
    fun `failures without a server answer use the shared texts, and an ended session shows nothing`() {
        assertEquals(uiText(R.string.internet_error_description), ApiException.NoConnection().toAuthMessage())
        assertEquals(uiText(R.string.timeout_error_message), ApiException.Timeout().toAuthMessage())
        assertEquals(uiText(R.string.server_error_description), httpFailure(503).toAuthMessage())
        assertNull(ApiException.SessionEnded().toAuthMessage())
    }
}
