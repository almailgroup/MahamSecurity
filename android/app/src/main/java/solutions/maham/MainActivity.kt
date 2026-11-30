package solutions.maham

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject
import kotlinx.coroutines.launch
import solutions.maham.core.settings.LanguageManager
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.MahamApp

/**
 * The only activity. It is recreated when the language or the theme changes, which is how
 * AppCompat applies both at once; everything a screen keeps in a ViewModel or in
 * `rememberSaveable`, and the navigation back stack, survive that.
 */
@AndroidEntryPoint
class MainActivity : AppCompatActivity() {

    @Inject
    lateinit var languageManager: LanguageManager

    @Inject
    lateinit var features: FeatureRegistry

    override fun onCreate(savedInstanceState: Bundle?) {
        // The bar icons follow the night mode AppCompat has applied to this activity, which is
        // the app's own theme setting and not necessarily the device's.
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        // AppCompat knows the app's language only once an activity exists. This is also where a
        // change made in the system's per-app language settings arrives, because that
        // recreates the activity.
        lifecycleScope.launch { languageManager.syncWithPlatform() }
        setContent { MahamApp(features) }
    }
}
