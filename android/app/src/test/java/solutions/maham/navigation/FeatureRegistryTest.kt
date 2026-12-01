package solutions.maham.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Test
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.MainDestination

class FeatureRegistryTest {

    private val content: ScreenContent = {}

    @Test
    fun `nothing is registered until a feature registers it`() {
        val registry = FeatureRegistry.of(emptyList())

        EntryScreen.entries.forEach { assertNull(registry.entryScreen(it)) }
        MainDestination.entries.forEach { assertNull(registry.tab(it)) }
    }

    @Test
    fun `what runs while signed in is kept in the order the features add it`() {
        val first: ScreenContent = {}
        val second: ScreenContent = {}
        val registry = FeatureRegistry.of(
            listOf(AppFeature { app -> app.whileSignedIn(first) }, AppFeature { app -> app.whileSignedIn(second) }),
        )

        assertEquals(listOf(first, second), registry.signedInEffects())
        assertEquals(emptyList<ScreenContent>(), FeatureRegistry.of(emptyList()).signedInEffects())
    }

    @Test
    fun `every feature is asked to register, and what it registers is found again`() {
        val home: ScreenContent = {}
        val signIn: ScreenContent = {}
        val registry = FeatureRegistry.of(
            listOf(
                AppFeature { app -> app.tab(MainDestination.HOME, home) },
                AppFeature { app -> app.entryScreen(EntryScreen.SIGN_IN, signIn) },
            ),
        )

        assertSame(home, registry.tab(MainDestination.HOME))
        assertSame(signIn, registry.entryScreen(EntryScreen.SIGN_IN))
        assertNull(registry.tab(MainDestination.SETTING))
        assertNull(registry.entryScreen(EntryScreen.INTRO))
    }

    @Test
    fun `a tab cannot be registered by two features`() {
        val first = AppFeature { app -> app.tab(MainDestination.HOME, content) }
        val second = AppFeature { app -> app.tab(MainDestination.HOME, content) }

        val failure = assertThrows(IllegalStateException::class.java) { FeatureRegistry.of(listOf(first, second)) }

        assertEquals("The tab HOME is registered twice.", failure.message)
    }

    @Test
    fun `an entry screen cannot be registered by two features`() {
        val feature = AppFeature { app ->
            app.entryScreen(EntryScreen.SIGN_IN, content)
            app.entryScreen(EntryScreen.SIGN_IN, content)
        }

        assertThrows(IllegalStateException::class.java) { FeatureRegistry.of(listOf(feature)) }
    }

    @Test
    fun `the entry screens stand for the session's own routes`() {
        assertEquals(
            listOf(AppRoute.Intro, AppRoute.SignIn, AppRoute.TwoFactorChallenge),
            EntryScreen.entries.map { it.route },
        )
    }

    @Test
    fun `without an intro feature the intro is skipped`() {
        val registry = FeatureRegistry.of(emptyList())

        assertEquals(AppRoute.SignIn, registry.entryFor(AppRoute.Intro))
    }

    @Test
    fun `with an intro feature the intro is shown`() {
        val registry = FeatureRegistry.of(listOf(AppFeature { app -> app.entryScreen(EntryScreen.INTRO, content) }))

        assertNotNull(registry.entryScreen(EntryScreen.INTRO))
        assertEquals(AppRoute.Intro, registry.entryFor(AppRoute.Intro))
    }

    @Test
    fun `every other route is shown as the session asks`() {
        val registry = FeatureRegistry.of(emptyList())

        listOf(AppRoute.Launch, AppRoute.SignIn, AppRoute.TwoFactorChallenge, AppRoute.Main).forEach { route ->
            assertEquals(route, registry.entryFor(route))
        }
    }
}
