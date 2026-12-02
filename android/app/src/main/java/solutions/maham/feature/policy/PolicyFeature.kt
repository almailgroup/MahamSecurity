package solutions.maham.feature.policy

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ManagePoliciesRoute
import solutions.maham.navigation.MyPolicyRoute
import solutions.maham.navigation.NavResultEffect

/**
 * `/home/policy/add-update-policy`: the form of a new policy, or of the one in [policyJson].
 *
 * @property policyJson the policy being changed, as the list read it, in JSON. The server has
 *   no request for one policy, so the form starts from what the list showed.
 */
@Serializable
data class PolicyFormRoute(val policyJson: String? = null)

/** The result the form hands back to the list when it saved a policy. */
internal const val POLICY_SAVED = "solutions.maham.policy.saved"

/**
 * The policies: "My Policy" in Settings for every account type and from a "policy posted"
 * notification, and for a company and its roles the company's own policies ("Create Policy")
 * with the form that makes and changes them.
 */
class PolicyFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltPolicyViewModels)

    internal fun register(app: FeatureRegistry, viewModels: PolicyViewModels) {
        app.signedInScreens {
            screen<MyPolicyRoute> {
                MyPoliciesScreen(viewModel = viewModels.mine(), onBack = { navigator.back() })
            }
            screen<ManagePoliciesRoute> {
                val viewModel = viewModels.company()
                NavResultEffect<Boolean>(POLICY_SAVED) { saved -> if (saved) viewModel.refresh() }
                CompanyPoliciesScreen(
                    viewModel = viewModel,
                    onBack = { navigator.back() },
                    onOpenForm = { policyJson -> navigator.open(PolicyFormRoute(policyJson)) },
                )
            }
            screen<PolicyFormRoute> { route ->
                PolicyFormScreen(
                    viewModel = viewModels.form(route),
                    onBack = { navigator.back() },
                    onSaved = { navigator.backWithResult(POLICY_SAVED, true) },
                )
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface PolicyViewModels {
    @Composable fun mine(): MyPoliciesViewModel

    @Composable fun company(): CompanyPoliciesViewModel

    @Composable fun form(route: PolicyFormRoute): PolicyFormViewModel
}

private object HiltPolicyViewModels : PolicyViewModels {
    @Composable override fun mine(): MyPoliciesViewModel = hiltViewModel()

    @Composable override fun company(): CompanyPoliciesViewModel = hiltViewModel()

    @Composable
    override fun form(route: PolicyFormRoute): PolicyFormViewModel =
        hiltViewModel<PolicyFormViewModel, PolicyFormViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class PolicyModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: PolicyFeature): AppFeature
}
