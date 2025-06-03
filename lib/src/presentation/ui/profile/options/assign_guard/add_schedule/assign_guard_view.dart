import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/logic/assign_guard_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/logic/assign_guard_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AssignGuardView extends StatelessWidget {
  final ScheduleResponseData? args;

  const AssignGuardView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AssignGuardState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.scheduleCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.scheduleUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AssignGuardCubit(
            args: args,
            guardRepository: RepositoryProvider.of(context),
            companyRepository: RepositoryProvider.of(context),
            shiftingRepository: RepositoryProvider.of(context),
            instructionRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<AssignGuardCubit, AssignGuardState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AssignGuardView(),
      ),
    );
  }
}

class _AssignGuardView extends StatefulWidget {
  const _AssignGuardView();

  @override
  State<_AssignGuardView> createState() => _AssignGuardViewState();
}

class _AssignGuardViewState extends State<_AssignGuardView> {
  @override
  void initState() {
    // TODO: implement initState
    final cubit = context.read<AssignGuardCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getGuardList();
      cubit.getSiteList();
    });
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final state = context.read<AssignGuardCubit>().state;

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AssignGuardCubit, AssignGuardState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !isValid
                      ? null
                      : () async {
                        if (state.args?.moduleType == FormActionType.add.value) {
                          await context.read<AssignGuardCubit>().addSchedule();
                        } else {
                          await context.read<AssignGuardCubit>().updateSchedule();
                        }
                      },
              child: Text(
                state.args?.moduleType == FormActionType.add.value ? localizations.create : localizations.edit,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title:
            state.args?.moduleType == FormActionType.add.value
                ? AppLocalizations.of(context).addSchedule
                : AppLocalizations.of(context).updateSchedule,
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
                      child: BlocBuilder<AssignGuardCubit, AssignGuardState>(
                        builder: (context, state) {
                          return Form(child: AssignGuardForm(args: state.args ?? const ScheduleResponseData()));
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
