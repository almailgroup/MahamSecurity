package solutions.maham.feature.roles

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.serialization.Serializable
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.RoleHubEntry
import solutions.maham.core.role.RoleRules
import solutions.maham.core.role.StaffMember
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.feature.employees.EmployeePasswordRoute
import solutions.maham.feature.settings.TwoFactorSetupRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.RolePermissionRoute

/** `/home/profile/role-permission/supervisor-list`: the company's staff accounts. */
@Serializable data object StaffListRoute

/** `/home/profile/role-permission/role-list` */
@Serializable data object RoleListRoute

/** `.../role-list/add-role`: "Add Role", or "Edit Role" of [roleId], whose name the list knows. */
@Serializable
data class RoleFormRoute(val roleId: String? = null, val roleName: String? = null) {
    companion object {
        fun of(role: CompanyRole?): RoleFormRoute = RoleFormRoute(role?.id, role?.roleName)
    }
}

/**
 * `.../supervisor-list/add-supervisor`: "Add Member", or "Edit Member" of [staffId]. A change
 * carries the account as its card showed it, as the Flutter list hands it over.
 */
@Serializable
data class StaffFormRoute(
    val staffId: String? = null,
    val name: String? = null,
    val email: String? = null,
    val mobile: String? = null,
    val roleId: String? = null,
    val roleName: String? = null,
) {
    val input: StaffFormInput?
        get() = staffId?.let { StaffFormInput(it, name, email, mobile, roleId, roleName) }

    companion object {
        fun of(member: StaffMember?): StaffFormRoute = if (member?.id == null) {
            StaffFormRoute()
        } else {
            StaffFormRoute(member.id, member.name, member.email, member.mobile, member.role?.id, member.role?.roleName)
        }
    }
}

/**
 * Role & Permission: the hub, the role list and form, and the staff list and form. The profile
 * menu opens `RolePermissionRoute`. A staff account's new password goes through the employees'
 * password screens, which serve every account the company makes.
 */
class RolesFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltRoleViewModels)

    internal fun register(app: FeatureRegistry, viewModels: RoleViewModels) {
        app.signedInScreens {
            screen<RolePermissionRoute> {
                RolePermissionScreen(
                    viewModel = viewModels.hub(),
                    onBack = { navigator.back() },
                    onOpen = { entry ->
                        when (entry) {
                            RoleHubEntry.STAFF_LIST -> navigator.open(StaffListRoute)
                            RoleHubEntry.ROLE_LIST -> navigator.open(RoleListRoute)
                        }
                    },
                )
            }
            screen<RoleListRoute> {
                RoleListScreen(
                    viewModel = viewModels.roles(),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(RoleFormRoute.of(it)) },
                )
            }
            screen<RoleFormRoute> { route ->
                RoleFormScreen(viewModel = viewModels.roleForm(route), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<StaffListRoute> {
                StaffListScreen(
                    viewModel = viewModels.staff(),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(StaffFormRoute.of(it)) },
                    onOpenTwoFactorSetup = { navigator.open(TwoFactorSetupRoute) },
                    onOpenPasswordReset = { navigator.open(EmployeePasswordRoute(it.userId, it.name)) },
                )
            }
            screen<StaffFormRoute> { route ->
                StaffFormScreen(viewModel = viewModels.staffForm(route), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
        }
    }
}

/** "Role & Permission" (Flutter `RolePermissionView`): the rows the user may open; null when neither. */
@HiltViewModel
class RolePermissionViewModel @Inject constructor(sessionManager: SessionManager) : ViewModel() {

    val entries: StateFlow<List<RoleHubEntry>?> = sessionManager.state.map(::entriesOf)
        .stateIn(viewModelScope, SharingStarted.Eagerly, entriesOf(sessionManager.state.value))

    private fun entriesOf(session: SessionState): List<RoleHubEntry>? {
        val access = Access.of(session)
        return if (access.allows(RoleRules.HUB)) RoleRules.hubEntries(access) else null
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface RoleViewModels {
    @Composable fun hub(): RolePermissionViewModel

    @Composable fun roles(): RoleListViewModel

    @Composable fun roleForm(route: RoleFormRoute): RoleFormViewModel

    @Composable fun staff(): StaffListViewModel

    @Composable fun staffForm(route: StaffFormRoute): StaffFormViewModel
}

private object HiltRoleViewModels : RoleViewModels {
    @Composable override fun hub(): RolePermissionViewModel = hiltViewModel()

    @Composable override fun roles(): RoleListViewModel = hiltViewModel()

    @Composable
    override fun roleForm(route: RoleFormRoute): RoleFormViewModel =
        hiltViewModel<RoleFormViewModel, RoleFormViewModel.Factory> { it.create(route.roleId, route.roleName) }

    @Composable override fun staff(): StaffListViewModel = hiltViewModel()

    @Composable
    override fun staffForm(route: StaffFormRoute): StaffFormViewModel =
        hiltViewModel<StaffFormViewModel, StaffFormViewModel.Factory> { it.create(route.input) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class RolesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: RolesFeature): AppFeature
}
