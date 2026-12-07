package solutions.maham.feature.visitors

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import solutions.maham.designsystem.component.QrCodeImage

/** The QR code of a visitor pass, drawn as every QR code of the app is. */
@Composable
internal fun VisitorPassCode(content: String, description: String, modifier: Modifier = Modifier, size: Dp = 220.dp) {
    QrCodeImage(content = content, description = description, modifier = modifier, size = size)
}
