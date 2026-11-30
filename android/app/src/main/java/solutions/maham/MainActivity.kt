package solutions.maham

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.lifecycle.lifecycleScope
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject
import kotlinx.coroutines.launch
import solutions.maham.core.settings.LanguageManager

@AndroidEntryPoint
class MainActivity : AppCompatActivity() {

    @Inject
    lateinit var languageManager: LanguageManager

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        // AppCompat knows the app's language only once an activity exists. This is also where a
        // change made in the system's per-app language settings arrives, because that
        // recreates the activity.
        lifecycleScope.launch { languageManager.syncWithPlatform() }
        setContent {
            MaterialTheme {
                Text("MAHAM")
            }
        }
    }
}
