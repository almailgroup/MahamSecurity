package solutions.maham.designsystem.component

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.WriterException
import com.google.zxing.common.BitMatrix
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import java.io.ByteArrayOutputStream

/**
 * A QR code, drawn dark on a white square in both themes, because scanners read a light code
 * on a dark ground badly. Draws nothing for text a QR code cannot hold.
 */
@Composable
fun QrCodeImage(content: String, description: String, modifier: Modifier = Modifier, size: Dp = 220.dp) {
    val matrix = remember(content) { QrCodes.encode(content) } ?: return
    Box(
        modifier = modifier
            .size(size)
            .background(Color.White, RoundedCornerShape(12.dp))
            .padding(12.dp)
            .semantics { contentDescription = description },
    ) {
        Canvas(modifier = Modifier.size(size - 24.dp)) {
            val cell = this.size.width / matrix.width
            for (y in 0 until matrix.height) {
                for (x in 0 until matrix.width) {
                    if (matrix[x, y]) {
                        // A hair wider than the cell, so that neighbouring cells leave no seam.
                        drawRect(Color.Black, topLeft = Offset(x * cell, y * cell), size = Size(cell + 0.5f, cell + 0.5f))
                    }
                }
            }
        }
    }
}

object QrCodes {

    /** Pixels per cell of a saved code, sharp enough to print. */
    private const val PNG_CELL = 20

    /** The white margin around a saved code, in cells: the quiet zone scanners need on paper or another screen. */
    private const val PNG_MARGIN_CELLS = 4

    // The Flutter codes use the highest error correction, which survives a scratched or dim screen.
    fun encode(content: String): BitMatrix? = try {
        QRCodeWriter().encode(
            content,
            BarcodeFormat.QR_CODE,
            0,
            0,
            mapOf(EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.H, EncodeHintType.MARGIN to 0),
        )
    } catch (_: WriterException) {
        null
    } catch (_: IllegalArgumentException) {
        null
    }

    /** The code as a PNG, black on white with a white margin; null for text a QR code cannot hold. */
    fun png(content: String): ByteArray? {
        val matrix = encode(content) ?: return null
        val margin = PNG_MARGIN_CELLS * PNG_CELL
        val width = matrix.width * PNG_CELL + margin * 2
        val height = matrix.height * PNG_CELL + margin * 2
        val pixels = IntArray(width * height) { WHITE }
        for (y in 0 until matrix.height) {
            for (x in 0 until matrix.width) {
                if (!matrix[x, y]) continue
                for (row in 0 until PNG_CELL) {
                    val start = (margin + y * PNG_CELL + row) * width + margin + x * PNG_CELL
                    pixels.fill(BLACK, start, start + PNG_CELL)
                }
            }
        }
        val bitmap = Bitmap.createBitmap(pixels, width, height, Bitmap.Config.ARGB_8888)
        return try {
            ByteArrayOutputStream().use { stream ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
                stream.toByteArray()
            }
        } finally {
            bitmap.recycle()
        }
    }

    private const val WHITE = 0xFFFFFFFF.toInt()
    private const val BLACK = 0xFF000000.toInt()
}
