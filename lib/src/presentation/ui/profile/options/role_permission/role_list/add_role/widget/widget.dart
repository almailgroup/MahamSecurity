import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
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
                  CustomCheckBox(
                    value: state.isSelectAll,
                    onPress: () {
                      context.read<AddRoleBloc>().add(OnSelectAllPermission());
                    },
                    label: localizations.selectAllPermission,
                  ),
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
            selector: (state) => (
              permissionListResponse: state.permissionListResponse,
              selectPermissionList: state.selectPermissionList,
            ),
            builder: (context, state) {
              if (state.permissionListResponse?.isEmpty ?? true) return const SizedBox();
              return ListView(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                children: state.permissionListResponse!.entries.map((entry) {
                  String module = entry.key;
                  List<Map<String, dynamic>> items = entry.value;

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (items.length > 1)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(module, style: textTheme.titleLarge),
                            Checkbox(
                              value: items.every((item) => state.selectPermissionList.contains(item['_id'])),
                              side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                              activeColor: context.colorScheme.primary,
                              checkColor: context.colorScheme.onPrimary,
                              onChanged: (value) {
                                context.read<AddRoleBloc>().add(
                                  OnToggleModuleSelection(module: module, isSelected: value ?? false),
                                );
                              },
                            ),
                          ],
                        )
                      else
                        Padding(
                          padding: const EdgeInsetsGeometry.only(bottom: Spacing.medium, top: Spacing.medium),
                          child: Text(module, style: textTheme.titleLarge),
                        ),
                      Wrap(
                        spacing: Spacing.normal,
                        runSpacing: Spacing.normal,
                        children: items.map((item) {
                          String showName = item['showName'] as String;
                          String id = item['_id'] as String;
                          bool isSelected = state.selectPermissionList.contains(id);
                          return Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              CustomCheckBox(
                                value: isSelected,
                                onPress: () {
                                  context.read<AddRoleBloc>().add(OnChangeSelectPermission(id));
                                },
                                label: showName,
                              ),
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

class CustomCheckBox extends StatelessWidget {
  final VoidCallback onPress;
  final bool value;
  final String label;
  final TextStyle? style;
  final double? spacing;

  const CustomCheckBox({
    super.key,
    required this.onPress,
    required this.value,
    required this.label,
    this.style,
    this.spacing,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      splashColor: Colors.transparent,
      onTap: onPress,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            height: 18,
            width: 18,
            decoration: BoxDecoration(
              color: value ? context.colorScheme.primary : Colors.transparent,
              borderRadius: BorderRadius.circular(Spacing.xSmall),
              border: Border.all(color: value ? Colors.transparent : context.colorScheme.onPrimaryContainer, width: 1),
            ),
            alignment: Alignment.center,
            child: value ? SvgImageFromAsset(SvgIcons.icnTick, color: context.colorScheme.onPrimary) : null,
          ),
          Gap(spacing ?? Spacing.xSmall),
          Text(label, style: style ?? context.textTheme.bodyMedium),
        ],
      ),
    );
  }
}
