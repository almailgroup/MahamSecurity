import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class RoleItemShimmer extends StatelessWidget {
  const RoleItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Expanded(
                      child: Row(children: [IconShimmer(size: 40), Gap(Spacing.normal), TextShimmer(width: 100)]),
                    ),
                    TextShimmer(width: 70),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverRoleList extends StatelessWidget {
  const SliverRoleList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class RoleItemView extends StatelessWidget {
  const RoleItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    required this.isActiveBool,
    this.showDeleteButton = true,
    this.showEditButton = true,
  });

  final RoleListResponse data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;
  final bool isActiveBool;
  final bool showDeleteButton;
  final bool showEditButton;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    return ConstrainedBox(
      constraints: LayoutConstraints.medium,
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
        child: CommonCard(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.normal,
                  end: Spacing.normal,
                  top: Spacing.normal,
                  bottom: Spacing.normal,
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    CircleAvatar(
                      radius: 20,
                      backgroundColor: colorScheme.primary,
                      child: SvgImageFromAsset.square(SvgIcons.icnGuardType, size: 24, color: colorScheme.surface),
                    ),
                    const SizedBox(width: Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  data.roleName ?? '',
                                  style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w500),
                                ),
                              ),
                              const Gap(Spacing.xSmall),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.start,
                                children: [
                                  Container(
                                    height: 8,
                                    width: 8,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color:
                                          data.status == ActiveStatus.active.value
                                              ? StatusColor.of(context).success
                                              : colorScheme.error,
                                    ),
                                  ),
                                  const Gap(Spacing.xSmall),
                                  Text(
                                    data.status == ActiveStatus.active.value
                                        ? (ActiveStatus.active.title)
                                        : (ActiveStatus.inactive.title),
                                    style: textTheme.bodyMedium?.copyWith(
                                      color:
                                          data.status == ActiveStatus.active.value
                                              ? StatusColor.of(context).success.applyOpacity(0.6)
                                              : colorScheme.error.applyOpacity(0.6),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapActiveInactive,
                      child: Text(
                        data.status == ActiveStatus.active.value
                            ? (ActiveStatus.inactive.title)
                            : (ActiveStatus.active.title),
                        style: textTheme.bodyMedium?.copyWith(
                          color: data.status == 1 ? colorScheme.error : StatusColor.of(context).success,
                        ),
                      ),
                    ),
                  ),
                  if (showEditButton) ...[
                    const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onTapEdit,
                        child: Text(l10n.edit, style: textTheme.bodyMedium?.copyWith(color: colorScheme.primary)),
                      ),
                    ),
                  ],
                  if (showDeleteButton) ...[
                    const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed:
                            () => onDeleteRole(
                              l10n: l10n,
                              context: context,
                              onTap: onTapDelete,
                              /*data.status == ActiveStatus.active.value
                              ? () => onDeleteRole(l10n: l10n, context: context, onTap: onTapDelete)
                              : () => showErrorMessage(context: context, content: l10n.pleaseActiveRoleToDelete*/
                            ),
                        child: Text(l10n.delete, style: textTheme.bodyMedium?.copyWith(color: colorScheme.error)),
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteRole({
  required VoidCallback onTap,
  required BuildContext context,
  required AppLocalizations l10n,
}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: l10n.delete,
        description: l10n.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(l10n.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onActiveInActiveRole({
  required BuildContext context,
  required VoidCallback onTap,
  required bool isActive,
  required AppLocalizations l10n,
}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: isActive ? l10n.inactiveRole : l10n.activeRole,
        description: isActive ? l10n.inactiveRoleDesc : l10n.activeRoleDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(isActive ? l10n.inActive : l10n.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}
