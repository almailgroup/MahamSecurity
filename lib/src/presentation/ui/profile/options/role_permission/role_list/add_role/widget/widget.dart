import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class RoleForm extends StatefulWidget {
  const RoleForm({super.key});

  @override
  State<RoleForm> createState() => _RoleFormState();
}

class _RoleFormState extends State<RoleForm> {
  late final TextEditingController _nameController;

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final state = context.read<AddRoleBloc>().state;
    _nameController = TextEditingController(text: state.roleName.value);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final textTheme = context.textTheme;

    return AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InputFieldDecoration(
            labelText: localizations.roleName,
            child: BlocSelector<AddRoleBloc, AddRoleState, ExtraInput>(
              selector: (state) => state.roleName,
              builder: (context, roleName) {
                return CommonTextField(
                  controller: _nameController,
                  hintText: localizations.pleaseEnterRoleName,
                  onChanged: (value) => context.read<AddRoleBloc>().add(OnChangeRoleName(value)),
                  errorText: roleName.getErrorMessage(context),
                );
              },
            ),
          ),
          const Gap(Spacing.medium),
          BlocSelector<
            AddRoleBloc,
            AddRoleState,
            ({Map<String, List<Map<String, dynamic>>>? permissionListResponse, bool isSelectAll})
          >(
            selector: (state) => (permissionListResponse: state.permissionListResponse, isSelectAll: state.isSelectAll),
            builder: (context, state) {
              if (state.permissionListResponse?.isEmpty ?? true) return const SizedBox();
              return Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Checkbox(
                    value: state.isSelectAll,
                    onChanged: (value) {
                      context.read<AddRoleBloc>().add(OnSelectAllPermission());
                    },
                  ),
                  Text(localizations.selectAllPermission),
                ],
              );
            },
          ),

          const Gap(Spacing.medium),
          BlocSelector<
            AddRoleBloc,
            AddRoleState,
            ({Map<String, List<Map<String, dynamic>>>? permissionListResponse, List<String> selectPermissionList})
          >(
            selector:
                (state) => (
                  permissionListResponse: state.permissionListResponse,
                  selectPermissionList: state.selectPermissionList,
                ),
            builder: (context, state) {
              if (state.permissionListResponse?.isEmpty ?? true) return const SizedBox();
              return ListView(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                children:
                    state.permissionListResponse!.entries.map((entry) {
                      String module = entry.key;
                      List<Map<String, dynamic>> items = entry.value;

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(module, style: textTheme.titleLarge),
                          Wrap(
                            spacing: Spacing.small,
                            runSpacing: Spacing.none,
                            children:
                                items.map((item) {
                                  String showName = item['showName'] as String;
                                  String id = item['_id'] as String;
                                  bool isSelected = state.selectPermissionList.contains(id);
                                  return Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Checkbox(
                                        value: isSelected,
                                        onChanged: (value) {
                                          context.read<AddRoleBloc>().add(OnChangeSelectPermission(id));
                                        },
                                      ),
                                      Text(showName),
                                    ],
                                  );
                                }).toList(),
                          ),
                        ],
                      );
                    }).toList(),
              );
            },
          ),
        ],
      ),
    );
  }
}
