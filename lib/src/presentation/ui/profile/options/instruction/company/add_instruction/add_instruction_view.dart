import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/logic/add_instruction_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/add_instruction_state.dart';

class AddInstructionView extends StatelessWidget {
  final AddInstructionArgs? args;

  const AddInstructionView({super.key, required this.args});

  Future<void> _onAddInstruction(BuildContext context, AddInstructionState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      args?.moduleType == InstructionActionType.add.value
          ? showSuccessMessage(context: context, content: AppLocalizations.of(context).instructionCreatedSuccessfully)
          : showSuccessMessage(context: context, content: AppLocalizations.of(context).instructionUpdatedSuccessfully);
      if (context.mounted) context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AddInstructionCubit(
            args: args,
            companyRepository: RepositoryProvider.of(context),
            instructionRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<AddInstructionCubit, AddInstructionState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onAddInstruction,
        child: const _AddInstructionView(),
      ),
    );
  }
}

class _AddInstructionView extends StatefulWidget {
  const _AddInstructionView();

  @override
  State<_AddInstructionView> createState() => _AddInstructionViewState();
}

class _AddInstructionViewState extends State<_AddInstructionView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AddInstructionCubit>().getSitesList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<AddInstructionCubit>().state;
    final localizations = context.localizations;
    return Scaffold(
      bottomNavigationBar: BlocSelector<AddInstructionCubit, AddInstructionState, bool>(
        selector: (state) => state.isValid && state.selectSite != null,
        builder: (context, isValid) {
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !isValid
                      ? null
                      : () {
                        if (state.args?.moduleType == InstructionActionType.add.value) {
                          context.read<AddInstructionCubit>().onAddInstruction();
                        } else {
                          context.read<AddInstructionCubit>().onUpdateInstruction();
                        }
                      },
              child: Text(
                state.args?.moduleType == AddSiteType.add.value
                    ? localizations.create
                    : localizations.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            ),
          );
        },
      ),
      appBar: CustomAppBar(
        title:
            state.args?.moduleType == AddSiteType.add.value
                ? localizations.addInstruction
                : localizations.editInstruction,
      ),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocBuilder<AddInstructionCubit, AddInstructionState>(
          builder: (context, state) {
            return AddInstructionForm(title: state.title.value, description: state.description.value);
          },
        ),
      ),
    );
  }
}
