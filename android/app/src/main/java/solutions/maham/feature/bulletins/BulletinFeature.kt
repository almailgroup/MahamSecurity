package solutions.maham.feature.bulletins

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ManageAnnouncementsRoute
import solutions.maham.navigation.ManageNewsRoute
import solutions.maham.navigation.MyAnnouncementsRoute
import solutions.maham.navigation.MyNewsRoute
import solutions.maham.navigation.NavResultEffect
import solutions.maham.navigation.ScreenScope

/**
 * `/home/news/add-news` and `/home/announcements/add-announcement`: the form of a new item, or of
 * the one in [bulletinJson].
 *
 * @property isAnnouncement which of the two lists the item belongs to.
 * @property bulletinJson the item being changed, as the list read it, in JSON. The server has no
 *   request for one item, so the form starts from what the list showed.
 */
@Serializable
data class BulletinFormRoute(val isAnnouncement: Boolean, val bulletinJson: String? = null) {
    val kind: BulletinKind
        get() = if (isAnnouncement) BulletinKind.ANNOUNCEMENT else BulletinKind.NEWS
}

/** The result the form hands back to the list when it saved an item. */
internal const val BULLETIN_SAVED = "solutions.maham.bulletin.saved"

/**
 * News and announcements: one reader with the tabs "News" and "Announcements" for every account
 * type, from the profile menu ("My News", "My Announcements"), the guard's Home and an
 * "announcement created" notification; for a company and its roles also
 * the company's own items ("Create News", "Create Announcement") with the form that makes and
 * changes them.
 */
class BulletinFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltBulletinViewModels)

    internal fun register(app: FeatureRegistry, viewModels: BulletinViewModels) {
        app.signedInScreens {
            // One reader with two tabs; each way in opens it on its own tab.
            screen<MyNewsRoute> {
                BulletinReaderScreen(initial = BulletinKind.NEWS, viewModelOf = { viewModels.mine(it) }, onBack = { navigator.back() })
            }
            screen<MyAnnouncementsRoute> {
                BulletinReaderScreen(initial = BulletinKind.ANNOUNCEMENT, viewModelOf = { viewModels.mine(it) }, onBack = { navigator.back() })
            }
            screen<ManageNewsRoute> { CompanyList(BulletinKind.NEWS, viewModels) }
            screen<ManageAnnouncementsRoute> { CompanyList(BulletinKind.ANNOUNCEMENT, viewModels) }
            screen<BulletinFormRoute> { route ->
                BulletinFormScreen(
                    viewModel = viewModels.form(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.backWithResult(BULLETIN_SAVED, true) },
                )
            }
        }
    }

    @Composable
    private fun ScreenScope.CompanyList(kind: BulletinKind, viewModels: BulletinViewModels) {
        val viewModel = viewModels.company(kind)
        NavResultEffect<Boolean>(BULLETIN_SAVED) { saved -> if (saved) viewModel.refresh() }
        CompanyBulletinsScreen(
            viewModel = viewModel,
            onBack = { navigator.back() },
            onOpenForm = { json -> navigator.open(BulletinFormRoute(isAnnouncement = kind == BulletinKind.ANNOUNCEMENT, bulletinJson = json)) },
        )
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface BulletinViewModels {
    @Composable fun mine(kind: BulletinKind): MyBulletinsViewModel

    @Composable fun company(kind: BulletinKind): CompanyBulletinsViewModel

    @Composable fun form(route: BulletinFormRoute): BulletinFormViewModel
}

private object HiltBulletinViewModels : BulletinViewModels {
    // Keyed by the kind: the reader keeps the lists of both tabs.
    @Composable
    override fun mine(kind: BulletinKind): MyBulletinsViewModel =
        hiltViewModel<MyBulletinsViewModel, MyBulletinsViewModel.Factory>(key = "mine-$kind") { it.create(kind) }

    @Composable
    override fun company(kind: BulletinKind): CompanyBulletinsViewModel =
        hiltViewModel<CompanyBulletinsViewModel, CompanyBulletinsViewModel.Factory> { it.create(kind) }

    @Composable
    override fun form(route: BulletinFormRoute): BulletinFormViewModel =
        hiltViewModel<BulletinFormViewModel, BulletinFormViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class BulletinModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: BulletinFeature): AppFeature
}
