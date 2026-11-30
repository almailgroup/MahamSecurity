package solutions.maham.testing

import android.app.Application
import android.content.ComponentName
import androidx.activity.ComponentActivity
import androidx.annotation.StringRes
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.core.app.ApplicationProvider
import org.junit.Rule
import org.junit.rules.RuleChain
import org.junit.rules.TestRule
import org.junit.rules.TestWatcher
import org.junit.runner.Description
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * Base of the tests that draw composables on the JVM. They run in a bare activity and a bare
 * application, so nothing of the real start-up (Hilt, the Keystore, AppCompat) takes part.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
abstract class ScreenTest {

    val compose = createAndroidComposeRule<ComponentActivity>()

    // The compose rule starts a plain ComponentActivity, which the app's manifest does not
    // declare. Declaring it for the test here keeps it out of the debug APK.
    private val hostActivity = object : TestWatcher() {
        override fun starting(description: Description) {
            val application = ApplicationProvider.getApplicationContext<Application>()
            shadowOf(application.packageManager)
                .addActivityIfNotPresent(ComponentName(application.packageName, ComponentActivity::class.java.name))
        }
    }

    @get:Rule
    val rules: TestRule = RuleChain.outerRule(hostActivity).around(compose)

    /** The system back button or gesture. */
    fun pressBack() {
        compose.waitForIdle()
        compose.runOnUiThread { compose.activity.onBackPressedDispatcher.onBackPressed() }
    }

    /** Whether a screen would handle back itself; if not, the system closes the app. */
    fun backIsHandled(): Boolean {
        compose.waitForIdle()
        return compose.runOnUiThread<Boolean> { compose.activity.onBackPressedDispatcher.hasEnabledCallbacks() }
    }

    fun string(@StringRes id: Int): String = ApplicationProvider.getApplicationContext<Application>().getString(id)

    /** A string with arguments. Kept apart, because formatting a plain string trips over a stray percent sign. */
    fun string(@StringRes id: Int, vararg args: Any): String =
        ApplicationProvider.getApplicationContext<Application>().getString(id, *args)
}
