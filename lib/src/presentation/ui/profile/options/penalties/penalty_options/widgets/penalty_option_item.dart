import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class PenaltyOptionItemShimmer extends StatelessWidget {
  const PenaltyOptionItemShimmer({super.key});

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
                  children: [
                    IconShimmer(size: 40),
                    Gap(Spacing.normal),
                    Expanded(child: TextShimmer(width: 140)),
                    TextShimmer(width: 70),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                  CommonVerticalDivider(),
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

class PenaltyOptionItem extends StatelessWidget {
  const PenaltyOptionItem({
    super.key,
    required this.data,
    required this.languageCode,
    required this.onTapView,
    required this.onTapEdit,
    required this.onTapActiveInactive,
    this.showEditButton = true,
    this.showStatusButton = true,
  });

  final PenaltyOptionModel data;
  final String languageCode;
  final VoidCallback onTapView;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final bool showEditButton;
  final bool showStatusButton;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final isActive = data.isActiveStatus;
    final canMutate = !data.isLocked;

    return ConstrainedBox(
      constraints: LayoutConstraints.medium,
      child: GestureDetector(
        onTap: onTapView,
        child: CommonCard(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Row(
                children: [
                  const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnPay),
                  const Gap(Spacing.normal),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          data.localizedName(languageCode),
                          style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w500),
                        ),
                        const Gap(Spacing.xSmall),
                        Text(
                          '${l10n.penaltyOptionAmount}: ${data.formattedAmount}',
                          style: context.textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.xSmall),
                  Row(
                    children: [
                      Container(
                        height: 8,
                        width: 8,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: isActive ? StatusColor.of(context).success : context.colorScheme.error,
                        ),
                      ),
                      const Gap(Spacing.xSmall),
                      Text(
                        isActive ? ActiveStatus.active.getLocalizedValue() : ActiveStatus.inactive.getLocalizedValue(),
                        style: context.textTheme.bodyMedium?.copyWith(
                          color: isActive
                              ? StatusColor.of(context).success.applyOpacity(0.6)
                              : context.colorScheme.error.applyOpacity(0.6),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const CommonDivider(paddingSize: Spacing.none),
            Row(
              children: [
                if (showStatusButton && canMutate)
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapActiveInactive,
                      child: Text(
                        isActive ? ActiveStatus.inactive.getLocalizedValue() : ActiveStatus.active.getLocalizedValue(),
                        style: context.textTheme.bodyMedium?.copyWith(
                          color: isActive ? context.colorScheme.error : StatusColor.of(context).success,
                        ),
                      ),
                    ),
                  )
                else
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapView,
                      child: Text(
                        l10n.viewDetails,
                        style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimaryContainer),
                      ),
                    ),
                  ),
                if (showEditButton && canMutate) ...[
                  CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapEdit,
                      child: Text(
                        l10n.edit,
                        style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimaryContainer),
                      ),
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

Future<void> confirmTogglePenaltyOptionStatus({
  required BuildContext context,
  required AppLocalizations l10n,
  required bool isActive,
  required VoidCallback onTap,
}) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return CustomAlertDialog(
        title: isActive ? l10n.penaltyOptionInactiveTitle : l10n.penaltyOptionActiveTitle,
        description: isActive ? l10n.penaltyOptionInactiveDesc : l10n.penaltyOptionActiveDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => dialogContext.pop(),
                style: ElevatedButtonSecondaryStyle(dialogContext),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(dialogContext),
                child: Text(isActive ? l10n.inActive : l10n.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}
