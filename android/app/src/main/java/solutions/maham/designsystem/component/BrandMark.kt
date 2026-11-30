package solutions.maham.designsystem.component

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import solutions.maham.R

/** The MAHAM mark. The near-black original disappears on a dark screen, so dark mode gets the light one. */
@Composable
fun BrandMark(modifier: Modifier = Modifier, size: Dp = 96.dp) {
    val onDark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    Image(
        painter = painterResource(if (onDark) R.drawable.logo_maham_light else R.drawable.logo_maham),
        contentDescription = stringResource(R.string.app_name),
        modifier = modifier.size(size),
    )
}
