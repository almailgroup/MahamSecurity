package solutions.maham.feature.launch

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.designsystem.component.BrandMark
import solutions.maham.designsystem.theme.Spacing

/**
 * Shown while the stored session is looked at. Usually gone within a frame or two; with tokens
 * but no stored user it stays until the profile request ends, so it shows that work is going on.
 */
@Composable
fun LaunchScreen(modifier: Modifier = Modifier) {
    val loading = stringResource(R.string.loading)
    Surface(modifier = modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(Spacing.xxLarge, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            BrandMark(size = 120.dp)
            CircularProgressIndicator(
                modifier = Modifier.size(28.dp).semantics { contentDescription = loading },
                strokeWidth = 3.dp,
            )
        }
    }
}
