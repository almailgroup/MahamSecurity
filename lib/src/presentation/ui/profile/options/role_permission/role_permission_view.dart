import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../logic/user_profile/user_profile_bloc.dart';

class RolePermissionView extends StatelessWidget {
  const RolePermissionView({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return PermissionGuard(
      permissionKeys: [
        RolePermissionEnum.supervisorList.key,
        RolePermissionEnum.supervisorRoleList.key,
      ],
      title: l10n.rolePermission,
      child: Scaffold(
        appBar: CustomAppBar(title: l10n.rolePermission),
      body: Padding(
        padding: PaddingValue.large,
        child: Column(
          children: [
            if ({UserType.companyRole}.contains(userType)
                ? (rolePermissionList.contains(RolePermissionEnum.supervisorList.key))
                : true) ...[
              CommonCard(
                color: colorScheme.surfaceContainerHighest,
                child: ListTile(
                  onTap: () {
                    context.push('${context.currentPath}/supervisor-list');
                  },
                  title: Text(l10n.supervisorList, style: textTheme.titleMedium),
                  trailing: SvgImageFromAsset.square(
                    SvgIcons.icnArrowRight,
                    size: 18,
                    color: context.colorScheme.onSurface,
                  ),
                ),
              ),
              const Gap(Spacing.medium),
            ],
            if ({UserType.companyRole}.contains(userType)
                ? (rolePermissionList.contains(RolePermissionEnum.supervisorRoleList.key))
                : true) ...[
              CommonCard(
                color: colorScheme.surfaceContainerHighest,
                child: ListTile(
                  onTap: () => context.push('${context.currentPath}/role-list'),
                  title: Text(l10n.roleList, style: textTheme.titleMedium),
                  trailing: SvgImageFromAsset.square(
                    SvgIcons.icnArrowRight,
                    size: 18,
                    color: context.colorScheme.onSurface,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    ),
  );
}
}
