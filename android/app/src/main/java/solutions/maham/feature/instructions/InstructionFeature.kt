package solutions.maham.feature.instructions

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.network.ApiJson
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.InstructionListRoute

/**
 * `/home/profile/instruction/add-instruction`: "Add Instruction", or "Edit Instruction" of the
 * instruction in [instructionJson], as the list read it. The server has no request for one
 * instruction, so the form starts from what the list showed.
 */
@Serializable
data class InstructionFormRoute(val instructionJson: String? = null)

/**
 * Instructions: the "Instruction" tab of the company's accounts, the same list from the profile
 * menu (also for a site supervisor, who reads their sites'), and the form with its rich text.
 */
class InstructionFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltInstructionViewModels)

    internal fun register(app: FeatureRegistry, viewModels: InstructionViewModels) {
        app.tab(MainDestination.INSTRUCTION) { navigator ->
            InstructionListScreen(
                viewModel = viewModels.list(),
                onBack = null,
                onOpenForm = { navigator.open(InstructionFormRoute(it?.let(::encodeInstruction))) },
            )
        }
        app.signedInScreens {
            screen<InstructionListRoute> {
                InstructionListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(InstructionFormRoute(it?.let(::encodeInstruction))) },
                )
            }
            screen<InstructionFormRoute> { route ->
                InstructionFormScreen(
                    viewModel = viewModels.form(route.instructionJson?.let(::decodeInstruction)),
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
        }
    }
}

internal fun encodeInstruction(instruction: Instruction): String = ApiJson.encodeToString(Instruction.serializer(), instruction)

internal fun decodeInstruction(json: String): Instruction? = try {
    ApiJson.decodeFromString(Instruction.serializer(), json)
} catch (_: SerializationException) {
    null
} catch (_: IllegalArgumentException) {
    null
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface InstructionViewModels {
    @Composable fun list(): InstructionListViewModel

    @Composable fun form(edited: Instruction?): InstructionFormViewModel
}

private object HiltInstructionViewModels : InstructionViewModels {
    @Composable override fun list(): InstructionListViewModel = hiltViewModel()

    @Composable
    override fun form(edited: Instruction?): InstructionFormViewModel =
        hiltViewModel<InstructionFormViewModel, InstructionFormViewModel.Factory> { it.create(edited) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class InstructionModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: InstructionFeature): AppFeature
}
