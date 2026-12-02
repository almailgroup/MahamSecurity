package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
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
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.designsystem.theme.Sizes

/** Offers a list as an Excel or a PDF file; while one is being downloaded, shows that instead. */
@Composable
fun ExportMenuButton(isExporting: Boolean, onExport: (ExportFormat) -> Unit) {
    if (isExporting) {
        val downloading = stringResource(R.string.loading)
        Box(modifier = Modifier.size(Sizes.touchTarget).semantics { contentDescription = downloading }, contentAlignment = Alignment.Center) {
            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
        }
        return
    }
    var expanded by rememberSaveable { mutableStateOf(false) }
    Box {
        IconButton(onClick = { expanded = true }) {
            Icon(painterResource(R.drawable.ic_download), contentDescription = stringResource(R.string.download))
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            ExportFormat.entries.forEach { format ->
                DropdownMenuItem(
                    text = { Text(stringResource(if (format == ExportFormat.EXCEL) R.string.export_format_excel else R.string.export_format_pdf)) },
                    onClick = {
                        expanded = false
                        onExport(format)
                    },
                )
            }
        }
    }
}
