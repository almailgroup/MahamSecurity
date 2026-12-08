package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes

/**
 * Offers a list as an Excel or a PDF file from a screen's top bar, as "Download" with its icon;
 * while one is being downloaded, shows a spinner instead.
 */
@Composable
fun ExportMenuButton(isExporting: Boolean, onExport: (ExportFormat) -> Unit) {
    if (isExporting) {
        TopBarBusy()
        return
    }
    var expanded by rememberSaveable { mutableStateOf(false) }
    Box {
        TopBarAction(
            icon = painterResource(R.drawable.ic_download),
            label = stringResource(R.string.download),
            onClick = { expanded = true },
        )
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            ExportFormat.entries.forEach { format ->
                MenuItem(
                    text = stringResource(if (format == ExportFormat.EXCEL) R.string.export_format_excel else R.string.export_format_pdf),
                    icon = if (format == ExportFormat.EXCEL) R.drawable.ic_document else R.drawable.ic_pdf,
                    onClick = {
                        expanded = false
                        onExport(format)
                    },
                )
            }
        }
    }
}

/** A spinner in the place of a top bar action while its work runs, as large as the action. */
@Composable
fun TopBarBusy(modifier: Modifier = Modifier) {
    val busy = stringResource(R.string.loading)
    Box(
        modifier = modifier.size(Sizes.touchTarget).semantics { contentDescription = busy },
        contentAlignment = Alignment.Center,
    ) {
        CircularProgressIndicator(modifier = Modifier.size(IconSizes.toolbar), strokeWidth = 2.5.dp)
    }
}

/**
 * One entry of a drop-down menu, at least [Sizes.touchTarget] tall with the label of a
 * button and an icon a little smaller than the words.
 *
 * @param destructive draws the entry in the red of [MahamTheme.destructive].
 */
@Composable
fun MenuItem(text: String, onClick: () -> Unit, icon: Int? = null, destructive: Boolean = false, enabled: Boolean = true) {
    val color = if (destructive) MahamTheme.destructive.content else MaterialTheme.colorScheme.onSurface
    val shown = if (enabled) color else color.copy(alpha = 0.38f)
    val style = MahamTheme.controlType.button
    DropdownMenuItem(
        text = { ControlLabel(text = text, style = style, color = shown, textAlign = TextAlign.Start) },
        onClick = onClick,
        modifier = Modifier.heightIn(min = Sizes.touchTarget),
        enabled = enabled,
        leadingIcon = icon?.let {
            { Icon(painterResource(it), contentDescription = null, modifier = Modifier.size(controlIconSize(style)), tint = shown) }
        },
    )
}
