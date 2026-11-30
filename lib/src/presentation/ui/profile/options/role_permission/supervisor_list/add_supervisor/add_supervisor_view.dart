import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/add_supervisor/logic/add_supervisor_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/add_supervisor/logic/add_supervisor_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/add_supervisor/widget/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddSupervisorScreen extends StatelessWidget {
  final SupervisorResponseData? args;

  const AddSupervisorScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddSupervisorState state) {
    if (state.loadingStatus case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: AppLocalizations.of(context).supervisorCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: AppLocalizations.of(context).supervisorUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddSupervisorCubit(
        args: args,
        rolePermissionRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddSupervisorCubit, AddSupervisorState>(
        listenWhen: (prev, curr) => prev.loadingStatus != curr.loadingStatus,
        listener: _onStatusChanged,
        child: const _AddSupervisorView(),
      ),
    );
  }
}

class _AddSupervisorView extends StatefulWidget {
  const _AddSupervisorView();

  @override
  State<_AddSupervisorView> createState() => _AddSupervisorViewState();
}

class _AddSupervisorViewState extends State<_AddSupervisorView> {
  @override
  void initState() {
    final cubit = context.read<AddSupervisorCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getRoleList();
    });

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<AddSupervisorCubit>().state;
    final localizations = context.localizations;
    final isAddMode = state.args?.moduleType == FormActionType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.supervisorAdd.key : RolePermissionEnum.supervisorUpdate.key,
      title: isAddMode ? localizations.addSupervisor : localizations.editSupervisor,
      child: Scaffold(
        bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddSupervisorCubit, AddSupervisorState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !isValid
                  ? null
                  : () async {
                      if (state.args?.moduleType == FormActionType.add.value) {
                        await context.read<AddSupervisorCubit>().submitEntry();
                      } else {
                        await context.read<AddSupervisorCubit>().onUpdateGuard();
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
        title: state.args?.moduleType == FormActionType.add.value
            ? localizations.addSupervisor
            : localizations.editSupervisor,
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
                      child: Form(child: AddSupervisorForm(args: state.args ?? const SupervisorResponseData())),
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
