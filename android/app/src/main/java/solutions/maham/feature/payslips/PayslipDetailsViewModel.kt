package solutions.maham.feature.payslips

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.IOException
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.Payslip
import solutions.maham.core.network.ApiException
import solutions.maham.core.payroll.PayslipPeriods
import solutions.maham.core.repository.PayslipRepository
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

sealed interface PayslipContent {
    data object Loading : PayslipContent

    data class Failed(val error: Throwable) : PayslipContent

    /** The month has no salary record. */
    data object Empty : PayslipContent

    data class Loaded(val payslip: Payslip) : PayslipContent
}

/**
 * @property canDownload the download button shows once there is a payslip.
 * @property isDownloading the PDF is being fetched; the button waits for it.
 */
data class PayslipDetailsUiState(
    val month: Int,
    val year: Int,
    val content: PayslipContent = PayslipContent.Loading,
    val isDownloading: Boolean = false,
) {
    val canDownload: Boolean
        get() = content is PayslipContent.Loaded
}

/**
 * The payslip of one month of the signed-in guard or site supervisor, and its PDF, which is
 * saved in the phone's Downloads and opened.
 */
@HiltViewModel(assistedFactory = PayslipDetailsViewModel.Factory::class)
class PayslipDetailsViewModel @AssistedInject constructor(
    @Assisted private val route: PayslipDetailsRoute,
    private val repository: PayslipRepository,
    private val files: ExportFileStore,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: PayslipDetailsRoute): PayslipDetailsViewModel
    }

    private val current = MutableStateFlow(PayslipDetailsUiState(month = route.month, year = route.year))

    val state: StateFlow<PayslipDetailsUiState> = current.asStateFlow()

    init {
        load()
    }

    fun retry() = load()

    private fun load() {
        current.update { it.copy(content = PayslipContent.Loading) }
        viewModelScope.launch {
            val content = try {
                repository.payslip(route.month, route.year)?.let(PayslipContent::Loaded) ?: PayslipContent.Empty
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                PayslipContent.Failed(failure)
            }
            current.update { it.copy(content = content) }
        }
    }

    /**
     * Downloads the PDF, saves it, says so and opens it. Any failure is reported as "Download
     * failed.", as in the Flutter app. One download at a time.
     */
    fun download() {
        val now = current.value
        if (!now.canDownload || now.isDownloading) return
        current.update { it.copy(isDownloading = true) }
        viewModelScope.launch {
            try {
                val bytes = repository.downloadPayslip(route.subjectId.orEmpty(), route.month, route.year)
                val file = files.save(bytes, PayslipPeriods.fileName(time.now()), ExportFormat.PDF)
                messenger.showSuccess(uiText(R.string.transaction_invoice_downloaded))
                if (!files.open(file)) messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: ApiException.SessionEnded) {
                // The app is on its way to sign-in; there is nothing to say.
            } catch (_: ApiException) {
                messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
            } catch (_: IOException) {
                messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
            } finally {
                current.update { it.copy(isDownloading = false) }
            }
        }
    }
}
