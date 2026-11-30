import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/role_list_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddRoleView extends StatelessWidget {
  const AddRoleView({super.key, this.args});

  final AddRoleArgs? args;

  void _onStatusChanged(BuildContext context, AddRoleState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (state.args?.moduleType == RoleActionType.add.value) {
        showSuccessMessage(context: context, content: AppLocalizations.of(context).roleCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: AppLocalizations.of(context).roleUpdatedSuccessfully);
      }
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddRoleBloc(
        args: args,
        loadingHandler: LoadingDialogHandler(context: context),
        rolePermissionRepository: RepositoryProvider.of(context),
      )..add(FetchPermissionList()),
      child: BlocListener<AddRoleBloc, AddRoleState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: const _AddRoleView(),
      ),
    );
  }
}

class _AddRoleView extends StatelessWidget {
  const _AddRoleView();

  @override
  Widget build(BuildContext context) {
    final state = context.read<AddRoleBloc>().state;
    final localizations = context.localizations;
    final isAddMode = state.args?.moduleType == RoleActionType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.supervisorRoleAdd.key : RolePermissionEnum.supervisorRoleUpdate.key,
      title: isAddMode ? localizations.addRole : localizations.editRole,
      child: Scaffold(
        bottomNavigationBar: BlocSelector<AddRoleBloc, AddRoleState, ({bool isValid, List<String> selectPermissionList})>(
          selector: (state) => (isValid: state.isValid, selectPermissionList: state.selectPermissionList),
          builder: (context, data) {
            return BottomButtonView(
              child: ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: !data.isValid || data.selectPermissionList.isNullOrEmpty
                    ? null
                    : () {
                        if (state.args?.moduleType == RoleActionType.add.value) {
                          context.read<AddRoleBloc>().add(OnAddRole());
                        } else {
                          context.read<AddRoleBloc>().add(OnUpdateRole());
                        }
                      },
                child: Text(
                  state.args?.moduleType == RoleActionType.add.value ? localizations.create : localizations.update,
                  style: TextStyle(color: context.colorScheme.onPrimary),
                ),
              ),
            );
          },
        ),
        appBar: CustomAppBar(
          title: state.args?.moduleType == RoleActionType.add.value ? localizations.addRole : localizations.editRole,
        ),
        body: SingleChildScrollView(
          padding: PaddingValue.large,
          child: BlocBuilder<AddRoleBloc, AddRoleState>(builder: (context, state) => const RoleForm()),
        ),
      ),
    );
  }
}
