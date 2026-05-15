import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/guard_entry_form.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class GuardEntryScreen extends StatelessWidget {
  final GuardResponseData? args;

  const GuardEntryScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, GuardEntryState state) {
    if (state.loadingStatus case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.guardCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.guardUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardEntryCubit(
        args: args,
        userRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<GuardEntryCubit, GuardEntryState>(
        listenWhen: (prev, curr) => prev.loadingStatus != curr.loadingStatus,
        listener: _onStatusChanged,
        child: const _GuardEntryView(),
      ),
    );
  }
}

class _GuardEntryView extends StatefulWidget {
  const _GuardEntryView();

  @override
  State<_GuardEntryView> createState() => _GuardEntryViewState();
}

class _GuardEntryViewState extends State<_GuardEntryView> {
  @override
  void initState() {
    final cubit = context.read<GuardEntryCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (cubit.args?.moduleType == FormActionType.edit.value) {
        await cubit.getGuardData();
      }
      await cubit.getCountryList();
      await cubit.getGuardTypeData();
    });

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<GuardEntryCubit>().state;
    final localizations = context.localizations;
    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
          builder: (context, state) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !state.isValid
                  ? null
                  : () async {
                      if (state.args?.moduleType == FormActionType.add.value) {
                        await context.read<GuardEntryCubit>().submitEntry(context);
                      } else {
                        await context.read<GuardEntryCubit>().onUpdateGuard(context);
                      }
                    },
              child: Text(
                state.args?.moduleType == FormActionType.add.value ? localizations.create : localizations.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title: state.args?.moduleType == FormActionType.add.value ? localizations.addGuard : localizations.editGuard,
      ),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.forms,
                      child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
                        buildWhen: (prev, curr) => prev.guardDataStatus != curr.guardDataStatus,
                        builder: (context, state) {
                          return Form(
                            key: ValueKey(state.args?.name ?? 'new'),
                            child: GuardEntryForm(args: state.args ?? GuardResponseData()),
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
