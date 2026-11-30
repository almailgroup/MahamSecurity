import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/logic/add_task_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/logic/add_task_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddTaskView extends StatelessWidget {
  final TaskResponseData? args;

  const AddTaskView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddTaskState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.taskCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.taskUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddTaskCubit(
        args: args,
        guardRepository: RepositoryProvider.of(context),
        siteSupervisorRepository: RepositoryProvider.of(context),
        amazonRepository: RepositoryProvider.of(context),
        taskRepository: RepositoryProvider.of(context),
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddTaskCubit, AddTaskState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddTaskView(),
      ),
    );
  }
}

class _AddTaskView extends StatefulWidget {
  const _AddTaskView();

  @override
  State<_AddTaskView> createState() => _AddTaskViewState();
}

class _AddTaskViewState extends State<_AddTaskView> {
  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final state = context.read<AddTaskCubit>().state;
    final isAddMode = state.args?.moduleType == FormActionType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.taskMainAdd.key : RolePermissionEnum.taskMainUpdate.key,
      title: isAddMode ? localizations.addTask : localizations.editTask,
      child: Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddTaskCubit, AddTaskState, ({bool isValid, bool isSubmitting})>(
          selector: (state) => (isValid: state.isValid, isSubmitting: state.isSubmitting),
          builder: (context, formState) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !formState.isValid || formState.isSubmitting
                  ? null
                  : () async {
                      if (state.args?.moduleType == FormActionType.add.value) {
                        await context.read<AddTaskCubit>().addTask();
                      } else {
                        await context.read<AddTaskCubit>().updateTask();
                      }
                    },
              child: formState.isSubmitting
                  ? SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: context.colorScheme.onPrimary),
                    )
                  : Text(
                      state.args?.moduleType == FormActionType.add.value ? localizations.create : localizations.update,
                      style: TextStyle(color: context.colorScheme.onPrimary),
                    ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title: state.args?.moduleType == FormActionType.add.value ? localizations.addTask : localizations.editTask,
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
                      child: Form(child: AddTaskForm(args: state.args ?? const TaskResponseData())),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
}
