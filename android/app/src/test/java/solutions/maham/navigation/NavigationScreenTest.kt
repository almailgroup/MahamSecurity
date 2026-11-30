package solutions.maham.navigation

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isSelectable
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import kotlinx.serialization.Serializable
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

@Serializable
data class SiteRoute(val siteId: String)

@Serializable
data object UnbuiltRoute

@Serializable
data object SecondStepRoute

@Serializable
data object LastStepRoute

class NavigationScreenTest : ScreenTest() {

    private var navigation by mutableStateOf(MainNavigationState())
    private var entry by mutableStateOf<AppRoute>(AppRoute.SignIn)
    private var twoFactorCancelled = 0
    private val messenger = AppMessenger()

    private fun signInAs(type: AccountType) {
        navigation = MainNavigationState(MainDestination.forAccountType(type))
    }

    private fun showSignedIn(features: FeatureRegistry) {
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(
                    navigation = navigation,
                    features = features,
                    onSelectTab = { destination ->
                        val offered = destination in navigation.destinations
                        if (offered) navigation = navigation.copy(selected = destination)
                        offered
                    },
                    onBackOnShell = { navigation = navigation.copy(selected = MainDestination.HOME) },
                    messages = messages,
                )
            }
        }
    }

    private fun showSignedOut(features: FeatureRegistry) {
        compose.setContent {
            MahamTheme {
                SignedOutNavHost(
                    entry = features.entryFor(entry),
                    features = features,
                    onCancelTwoFactor = {
                        twoFactorCancelled++
                        entry = AppRoute.SignIn
                    },
                    messages = remember { SnackbarHostState() },
                )
            }
        }
    }

    /** The bottom bar item with [label]; the same word can also be the title of the screen above. */
    private fun tab(@StringRes label: Int): SemanticsNodeInteraction =
        compose.onNode(hasText(string(label)) and isSelectable())

    /** A home tab that opens two routes and shows what a pushed screen hands back. */
    private val homeFeature = AppFeature { app ->
        app.tab(MainDestination.HOME) { navigator ->
            var picked by rememberSaveable { mutableStateOf("nothing") }
            NavResultEffect<String>("picked") { picked = it }
            Column {
                Text("home, picked $picked")
                Button(onClick = { navigator.open(SiteRoute("42")) }) { Text("open site") }
                Button(onClick = { navigator.open(UnbuiltRoute) }) { Text("open unbuilt") }
            }
        }
    }

    private val siteFeature = AppFeature { app ->
        app.signedInScreens {
            screen<SiteRoute> { route ->
                Column {
                    Text("site ${route.siteId}")
                    Button(onClick = { navigator.backWithResult("picked", "site ${route.siteId}") }) { Text("pick") }
                    Button(onClick = { navigator.selectTab(MainDestination.SETTING) }) { Text("to settings") }
                    Button(onClick = { navigator.back() }) { Text("leave") }
                }
            }
        }
    }

    @Test
    fun `a guard gets four tabs and every unbuilt one shows the shared screen under its name`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(emptyList()))

        listOf(R.string.home, R.string.taskslogs, R.string.shift, R.string.setting).forEach { tab(it).assertIsDisplayed() }
        tab(R.string.home).assertIsSelected()
        tab(R.string.instruction).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.feature_unavailable_message)).assertIsDisplayed()

        tab(R.string.shift).performClick()

        assertEquals(MainDestination.SHIFT, navigation.selected)
        tab(R.string.shift).assertIsSelected()
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
    }

    @Test
    fun `a company gets shifting and instruction in place of tasks and shift`() {
        signInAs(AccountType.COMPANY)
        showSignedIn(FeatureRegistry.of(emptyList()))

        tab(R.string.shifting).assertIsDisplayed()
        tab(R.string.instruction).assertIsDisplayed()
        tab(R.string.taskslogs).assertDoesNotExist()
    }

    @Test
    fun `a registered tab replaces the shared screen, and only on its own tab`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature)))

        compose.onNodeWithText("home, picked nothing").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertDoesNotExist()

        tab(R.string.setting).performClick()

        compose.onNodeWithText("home, picked nothing").assertDoesNotExist()
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
    }

    @Test
    fun `a pushed screen receives its arguments, covers the bar and hands a result back`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature, siteFeature)))

        compose.onNodeWithText("open site").performClick()

        compose.onNodeWithText("site 42").assertIsDisplayed()
        tab(R.string.setting).assertDoesNotExist()

        compose.onNodeWithText("pick").performClick()

        compose.onNodeWithText("home, picked site 42").assertIsDisplayed()
        tab(R.string.setting).assertIsDisplayed()
    }

    @Test
    fun `a route nobody has registered opens the shared screen, and back returns`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature)))

        compose.onNodeWithText("open unbuilt").performClick()

        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
        compose.onNodeWithText("open unbuilt").assertDoesNotExist()

        compose.onNodeWithContentDescription(string(R.string.go_back)).performClick()

        compose.onNodeWithText("open unbuilt").assertIsDisplayed()
    }

    @Test
    fun `a pushed screen can send the user to a tab`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature, siteFeature)))
        compose.onNodeWithText("open site").performClick()

        compose.onNodeWithText("to settings").performClick()

        compose.onNodeWithText("site 42").assertDoesNotExist()
        assertEquals(MainDestination.SETTING, navigation.selected)
        tab(R.string.setting).assertIsSelected()
    }

    @Test
    fun `the back button on another tab selects home`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature)))
        tab(R.string.setting).performClick()

        pressBack()

        compose.onNodeWithText("home, picked nothing").assertIsDisplayed()
    }

    @Test
    fun `on the home tab the back button is left to the system`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature)))

        assertFalse(backIsHandled())
    }

    @Test
    fun `a message is shown on the shell and on a pushed screen`() {
        signInAs(AccountType.GUARD)
        showSignedIn(FeatureRegistry.of(listOf(homeFeature, siteFeature)))

        messenger.show(uiText(R.string.no_data_found))
        compose.onNodeWithText(string(R.string.no_data_found)).assertIsDisplayed()

        compose.onNodeWithText("open site").performClick()
        compose.onNodeWithText("site 42").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.no_data_found)).assertIsDisplayed()
    }

    @Test
    fun `signed out without a sign-in feature shows nothing of the shell`() {
        val features = FeatureRegistry.of(listOf(AppFeature { app -> app.entryScreen(EntryScreen.SIGN_IN) { Text("sign in") } }))
        showSignedOut(features)

        compose.onNodeWithText("sign in").assertIsDisplayed()
        tab(R.string.home).assertDoesNotExist()
    }

    @Test
    fun `the challenge covers sign-in while the session asks for it, and back cancels it`() {
        val features = FeatureRegistry.of(listOf(AppFeature { app -> app.entryScreen(EntryScreen.SIGN_IN) { Text("sign in") } }))
        showSignedOut(features)

        entry = AppRoute.TwoFactorChallenge
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
        compose.onNodeWithText("sign in").assertDoesNotExist()

        pressBack()

        assertEquals(1, twoFactorCancelled)
        compose.onNodeWithText("sign in").assertIsDisplayed()
    }

    @Test
    fun `a registered challenge is shown, and the session leaving it removes it`() {
        val features = FeatureRegistry.of(
            listOf(
                AppFeature { app ->
                    app.entryScreen(EntryScreen.SIGN_IN) { Text("sign in") }
                    app.entryScreen(EntryScreen.TWO_FACTOR) { Text("enter code") }
                },
            ),
        )
        showSignedOut(features)

        entry = AppRoute.TwoFactorChallenge
        compose.onNodeWithText("enter code").assertIsDisplayed()

        entry = AppRoute.SignIn
        compose.onNodeWithText("sign in").assertIsDisplayed()
        compose.onNodeWithText("enter code").assertDoesNotExist()
        assertEquals(0, twoFactorCancelled)
    }

    @Test
    fun `the intro is replaced by sign-in, so that back does not return to it`() {
        entry = AppRoute.Intro
        val features = FeatureRegistry.of(
            listOf(
                AppFeature { app ->
                    app.entryScreen(EntryScreen.INTRO) { Text("intro") }
                    app.entryScreen(EntryScreen.SIGN_IN) { Text("sign in") }
                },
            ),
        )
        showSignedOut(features)
        compose.onNodeWithText("intro").assertIsDisplayed()

        entry = AppRoute.SignIn

        compose.onNodeWithText("sign in").assertIsDisplayed()
        compose.onNodeWithText("intro").assertDoesNotExist()
        assertFalse(backIsHandled())
    }

    @Test
    fun `without an intro feature a fresh install starts on sign-in`() {
        entry = AppRoute.Intro
        val features = FeatureRegistry.of(listOf(AppFeature { app -> app.entryScreen(EntryScreen.SIGN_IN) { Text("sign in") } }))
        showSignedOut(features)

        compose.onNodeWithText("sign in").assertIsDisplayed()
    }

    @Test
    fun `a signed-out feature can push its own screens over sign-in`() {
        val features = FeatureRegistry.of(
            listOf(
                AppFeature { app ->
                    app.entryScreen(EntryScreen.SIGN_IN) { navigator ->
                        Button(onClick = { navigator.open(SiteRoute("reset")) }) { Text("forgot password") }
                    }
                    app.signedOutScreens { screen<SiteRoute> { route -> Text("screen ${route.siteId}") } }
                },
            ),
        )
        showSignedOut(features)

        compose.onNodeWithText("forgot password").performClick()

        compose.onNodeWithText("screen reset").assertIsDisplayed()
    }

    /** A flow of three steps over sign-in, the shape of the password reset. */
    private val flowFeature = AppFeature { app ->
        app.entryScreen(EntryScreen.SIGN_IN) { navigator ->
            Button(onClick = { navigator.open(SiteRoute("first")) }) { Text("start flow") }
        }
        app.signedOutScreens {
            screen<SiteRoute> { route ->
                Column {
                    Text("step ${route.siteId}")
                    Button(onClick = { navigator.open(SecondStepRoute) }) { Text("next") }
                }
            }
            screen<SecondStepRoute> {
                Column {
                    Text("step second")
                    Button(onClick = { navigator.replace(LastStepRoute) }) { Text("replace") }
                    Button(onClick = { navigator.backToRoot() }) { Text("finish") }
                }
            }
            screen<LastStepRoute> { Text("step third") }
        }
    }

    @Test
    fun `a replaced screen is not returned to`() {
        showSignedOut(FeatureRegistry.of(listOf(flowFeature)))
        compose.onNodeWithText("start flow").performClick()
        compose.onNodeWithText("next").performClick()
        compose.onNodeWithText("step second").assertIsDisplayed()

        compose.onNodeWithText("replace").performClick()
        compose.onNodeWithText("step third").assertIsDisplayed()

        pressBack()

        compose.onNodeWithText("step first").assertIsDisplayed()
    }

    @Test
    fun `the end of a signed-out flow returns to sign-in, where back closes the app`() {
        showSignedOut(FeatureRegistry.of(listOf(flowFeature)))
        compose.onNodeWithText("start flow").performClick()
        compose.onNodeWithText("next").performClick()

        compose.onNodeWithText("finish").performClick()

        compose.onNodeWithText("start flow").assertIsDisplayed()
        assertFalse(backIsHandled())
    }

    @Test
    fun `the end of a signed-in flow returns to the shell`() {
        signInAs(AccountType.GUARD)
        val features = FeatureRegistry.of(
            listOf(
                homeFeature,
                AppFeature { app ->
                    app.signedInScreens {
                        screen<SiteRoute> { route ->
                            Column {
                                Text("site ${route.siteId}")
                                Button(onClick = { navigator.open(UnbuiltRoute) }) { Text("deeper") }
                            }
                        }
                        screen<UnbuiltRoute> { Button(onClick = { navigator.backToRoot() }) { Text("finish") } }
                    }
                },
            ),
        )
        showSignedIn(features)
        compose.onNodeWithText("open site").performClick()
        compose.onNodeWithText("deeper").performClick()

        compose.onNodeWithText("finish").performClick()

        compose.onNodeWithText("home, picked nothing").assertIsDisplayed()
        tab(R.string.home).assertIsDisplayed()
    }
}
