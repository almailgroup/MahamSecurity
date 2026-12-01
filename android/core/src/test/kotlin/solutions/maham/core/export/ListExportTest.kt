package solutions.maham.core.export

import java.time.LocalDateTime
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Test

class ListExportTest {

    @Test
    fun theFormatsAreSentAsTheServerCountsThem() {
        assertEquals(1, ExportFormat.EXCEL.value)
        assertEquals(2, ExportFormat.PDF.value)
        assertEquals("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ExportFormat.EXCEL.mimeType)
        assertEquals("application/pdf", ExportFormat.PDF.mimeType)
    }

    @Test
    fun aFileIsNamedByItsListAndTheMomentItWasSaved() {
        val at = LocalDateTime.of(2026, 11, 2, 9, 5, 7)

        assertEquals("attendance-list-report-20261102090507.xlsx", exportFileName("attendance-list-report", ExportFormat.EXCEL, at))
        assertEquals("attendance-list-report-20261102090507.pdf", exportFileName("attendance-list-report", ExportFormat.PDF, at))
    }

    @Test
    fun theNameKeepsLatinDigitsInEveryLanguage() {
        val previous = Locale.getDefault()
        try {
            Locale.setDefault(Locale.forLanguageTag("ar-KW-u-nu-arab"))

            assertEquals("x-20261231235959.pdf", exportFileName("x", ExportFormat.PDF, LocalDateTime.of(2026, 12, 31, 23, 59, 59)))
        } finally {
            Locale.setDefault(previous)
        }
    }
}
