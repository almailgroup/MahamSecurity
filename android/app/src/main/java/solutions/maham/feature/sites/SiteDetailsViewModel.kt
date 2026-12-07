package solutions.maham.feature.sites

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.IOException
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Instant
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.export.PictureFileStore
import solutions.maham.core.repository.SiteRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteModule
import solutions.maham.core.site.SiteQrCode
import solutions.maham.core.site.SiteQrRules
import solutions.maham.core.site.SiteRules
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.filled

sealed interface SiteDetailsEvent {
    /** One of the site's lists, opened on the site. */
    data class OpenModule(val module: SiteModule, val siteId: String, val siteName: String?) : SiteDetailsEvent
}

/**
 * @property site the site as last read; the screen shows it while it is read again.
 * @property showsQrCode the QR card and its buttons: the company, and a role with `site_qr`.
 * @property qrKey what the code holds; null until a key a scanner takes is known.
 * @property generatedAt when the code was made, else when the site was last changed.
 * @property isConfirmingRegenerate "Regenerate Site QR Code" waits for its answer.
 */
data class SiteDetailsUiState(
    val canView: Boolean = false,
    val title: String? = null,
    val site: Site? = null,
    val loading: Boolean = false,
    val error: Throwable? = null,
    val showsQrCode: Boolean = false,
    val qrKey: String? = null,
    val generatedAt: Instant? = null,
    val isRegenerating: Boolean = false,
    val isSavingQr: Boolean = false,
    val isConfirmingRegenerate: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    /** "07 Dec 2026, 03:45 PM", in the company's time zone. */
    val generatedAtText: String?
        get() = generatedAt?.let { SiteQrRules.generatedAtText(it, zone) }

    val canDownload: Boolean
        get() = qrKey != null && !isSavingQr

    val canRegenerate: Boolean
        get() = showsQrCode && site != null && !isRegenerating
}

/**
 * "Site Details" (Flutter `SiteDetailView`): the site's contact and position, its check-in QR
 * code, and the site's own lists. The site and its code are read with `GET /site/get-site`,
 * which sends the code to the company and to roles with `site_qr` only.
 *
 * @param siteName the name the list showed, the title until the site is read.
 */
@HiltViewModel(assistedFactory = SiteDetailsViewModel.Factory::class)
class SiteDetailsViewModel @AssistedInject constructor(
    @Assisted("siteId") private val siteId: String,
    @Assisted("siteName") private val siteName: String?,
    private val repository: SiteRepository,
    private val pictures: PictureFileStore,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("siteId") siteId: String, @Assisted("siteName") siteName: String?): SiteDetailsViewModel
    }

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<SiteDetailsEvent>(Channel.BUFFERED)

    val events: Flow<SiteDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<SiteDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.canView) load()
        // A site changed on its form or given a new password elsewhere is read again.
        viewModelScope.launch { changes.version.drop(1).collect { if (state.value.canView) load() } }
    }

    private fun describe(session: SessionState, local: Local): SiteDetailsUiState {
        val access = Access.of(session)
        val site = local.site
        return SiteDetailsUiState(
            canView = access.allows(SiteRules.VIEW),
            title = site?.name.filled() ?: siteName.filled(),
            site = site,
            loading = local.loading,
            error = local.error,
            showsQrCode = access.allows(SiteRules.QR_CODE),
            qrKey = local.code?.takeIf { it.isScannable }?.key,
            generatedAt = local.generatedAt,
            isRegenerating = local.isRegenerating,
            isSavingQr = local.isSavingQr,
            isConfirmingRegenerate = local.isConfirmingRegenerate,
            zone = CompanyTime.zoneOf(session.user),
        )
    }

    /** The site shown stays on screen while it is read again; only a failed first read replaces it. */
    fun load() {
        if (siteId.isEmpty() || local.value.loading) return
        local.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                val site = repository.site(siteId)
                local.update { now ->
                    // A code made on this screen is newer than the one the site was read with.
                    val code = now.code?.takeIf { now.regenerated } ?: site.qrKey.filled()?.let { SiteQrCode(it, site.qrGeneratedAt) }
                    val generatedAt = if (now.regenerated) now.generatedAt else SiteQrRules.generatedAt(code, site, time.now())
                    now.copy(site = site, code = code, generatedAt = generatedAt)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                if (local.value.site == null) local.update { it.copy(error = failure) } else messenger.showError(failure)
            } finally {
                local.update { it.copy(loading = false) }
            }
        }
    }

    // QR code

    /** The old code stops working at once, so the user is asked first. */
    fun askToRegenerate() {
        if (state.value.canRegenerate) local.update { it.copy(isConfirmingRegenerate = true) }
    }

    fun dismissRegenerate() {
        if (!local.value.isRegenerating) local.update { it.copy(isConfirmingRegenerate = false) }
    }

    fun regenerate() {
        if (!state.value.canRegenerate) return
        local.update { it.copy(isRegenerating = true) }
        viewModelScope.launch {
            try {
                val answer = repository.regenerateQr(siteId)
                val code = SiteQrCode(answer.qrKey.orEmpty().trim(), answer.generatedAt)
                if (!code.isScannable) {
                    messenger.show(uiText(R.string.no_data_found), MessageKind.ERROR)
                    return@launch
                }
                local.update { it.copy(code = code, generatedAt = code.generatedAt ?: time.now(), regenerated = true) }
                messenger.showSuccess(uiText(R.string.qr_regenerated_success))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isRegenerating = false, isConfirmingRegenerate = false) }
            }
        }
    }

    /**
     * Saves the code the screen drew as a PNG, named as the Flutter app names it, and opens it.
     * [png] is null when the code could not be drawn.
     */
    fun saveQrCode(png: ByteArray?) {
        if (!state.value.canDownload) return
        if (png == null) {
            messenger.show(uiText(R.string.no_data_found), MessageKind.ERROR)
            return
        }
        val name = SiteQrRules.fileName(local.value.site?.name ?: siteName, time.now())
        local.update { it.copy(isSavingQr = true) }
        viewModelScope.launch {
            try {
                // The Flutter app opens the saved picture at once.
                val opened = pictures.savePng(png, name)
                messenger.showSuccess(uiText(R.string.file_downloaded_successfully))
                if (!opened) messenger.reportFileUnavailable()
            } catch (_: IOException) {
                messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
            } finally {
                local.update { it.copy(isSavingQr = false) }
            }
        }
    }

    // Opening

    fun open(module: SiteModule) {
        if (!state.value.canView || siteId.isEmpty()) return
        eventChannel.trySend(SiteDetailsEvent.OpenModule(module, siteId, state.value.title))
    }

    /**
     * @property regenerated a code was made on this screen; reading the site again keeps it.
     */
    private data class Local(
        val site: Site? = null,
        val loading: Boolean = false,
        val error: Throwable? = null,
        val code: SiteQrCode? = null,
        val generatedAt: Instant? = null,
        val regenerated: Boolean = false,
        val isRegenerating: Boolean = false,
        val isSavingQr: Boolean = false,
        val isConfirmingRegenerate: Boolean = false,
    )
}
