import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class RolePermissionView extends StatelessWidget {
  const RolePermissionView({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.rolePermission),
      body: Padding(
        padding: PaddingValue.large,
        child: Column(
          children: [
            CommonCard(
              color: colorScheme.surfaceContainerHighest,
              child: ListTile(
                onTap: () {
                  context.push('${context.currentPath}/supervisor-list');
                },
                title: Text(l10n.supervisorList, style: textTheme.titleMedium),
                trailing: SvgImageFromAsset(SvgIcons.icnArrowForward, color: colorScheme.onSurface),
              ),
            ),
            const Gap(Spacing.medium),
            CommonCard(
              color: colorScheme.surfaceContainerHighest,
              child: ListTile(
                onTap: () => context.push('${context.currentPath}/role-list'),
                title: Text(l10n.roleList, style: textTheme.titleMedium),
                trailing: SvgImageFromAsset(SvgIcons.icnArrowForward, color: colorScheme.onSurface),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
