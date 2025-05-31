import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_slidable/flutter_slidable.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class GuardTypeItemShimmer extends StatelessWidget {
  const GuardTypeItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const TransparentCard(
          shape: BorderRadius.all(RadiusValues.medium),
          margin: EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
          child: ListTile(
            leading: IconShimmer(),
            contentPadding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
            titleAlignment: ListTileTitleAlignment.titleHeight,
            title: TextShimmer(),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextShimmer(width: 100),
                Gap(Spacing.xSmall),
                TextShimmer(width: 140),
                Gap(Spacing.xSmall),
                TextShimmer(width: 120),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class SliverGuardTypeList extends StatelessWidget {
  const SliverGuardTypeList({super.key, required this.itemCount, required this.itemBuilder});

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

class GuardTypeList extends StatelessWidget {
  const GuardTypeList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      bottom: false,
      child: ListView.separated(
        padding: const EdgeInsetsDirectional.only(top: Spacing.large),
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class GuardTypeView extends StatelessWidget {
  const GuardTypeView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    required this.isActiveBool,
    required this.textTheme,
    required this.colorScheme,
    required this.l10n,
  });

  final GuardType data;
  final VoidCallback onTapEdit;
  final void Function(bool newValue) onTapActiveInactive;
  final VoidCallback onTapDelete;
  final bool isActiveBool;

  final TextTheme textTheme;
  final ColorScheme colorScheme;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium),
      child: Slidable(
        endActionPane: ActionPane(
          motion: const ScrollMotion(),
          dragDismissible: false,
          extentRatio: 0.25,
          children: [
            SlidableAction(
              onPressed: (_) async {
                if (!isActiveBool) {
                  showErrorMessage(context: context, content: l10n.pleaseActiveGuardTypeToDelete);
                  context.pop();
                  return;
                }
                await onDeleteSite(l10n: l10n, context: context, onTap: onTapDelete);
              },
              backgroundColor: context.colorScheme.error,
              foregroundColor: context.colorScheme.onPrimary,

              label: l10n.delete,
              spacing: 4,
              padding: const EdgeInsets.all(Spacing.xSmall),
              borderRadius: const BorderRadius.only(topRight: Radius.circular(12), bottomRight: Radius.circular(12)),
            ),
            const Gap(Spacing.large),
          ],
        ),
        child: Card(
          margin: const EdgeInsets.symmetric(vertical: 8),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Spacing.normal)),
          elevation: 1,
          child: Padding(
            padding: const EdgeInsets.all(Spacing.small),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 24,
                  backgroundColor: colorScheme.primary,
                  child: SvgImageFromAsset.square(SvgIcons.icnGuardType, size: 44, color: colorScheme.surface),
                ),
                const Gap(12),

                Expanded(
                  flex: 2,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(data.title ?? '', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Icon(
                            Icons.circle,
                            size: 10,
                            color: isActiveBool ? StatusColor.of(context).success : context.colorScheme.error,
                          ),
                          const Gap(4),
                          Text(
                            isActiveBool ? ActiveStatus.active.title : ActiveStatus.inactive.title,
                            style: context.textTheme.bodyMedium?.copyWith(
                              color:
                                  isActiveBool
                                      ? StatusColor.of(context).success.applyOpacity(0.6)
                                      : colorScheme.error.applyOpacity(0.6),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),

                Align(
                  alignment: Alignment.centerRight,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: IconButton(onPressed: onTapEdit, icon: Icon(Icons.edit, color: colorScheme.primary)),
                  ),
                ),

                /// active or inactive switch
                Align(
                  alignment: Alignment.centerRight,
                  child: Switch(
                    value: isActiveBool,
                    onChanged: onTapActiveInactive,
                    thumbColor: WidgetStatePropertyAll(colorScheme.onPrimary),
                    activeTrackColor: colorScheme.primary,
                    inactiveTrackColor: AppColors.offWhiteColor,
                    trackOutlineColor: WidgetStatePropertyAll(colorScheme.surfaceTint),
                    padding: EdgeInsets.zero,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteSite({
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
        description: l10n.deleteMarkOrNote,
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

Future<void> onActiveInActiveGuardType({
  required BuildContext context,
  required VoidCallback onTap,
  required bool isActive,
  required AppLocalizations l10n,
}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: isActive ? l10n.inactiveGuardType : l10n.activeGuardType,
        description: l10n.activeInactiveGuardDesc(isActive ? l10n.inactiveGuardType : l10n.activeGuardType),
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

class GuardTypeShimmer extends StatelessWidget {
  const GuardTypeShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const Padding(
          padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
          child: CommonCard(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Padding(
                  padding: EdgeInsets.all(Spacing.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      IconShimmer(),
                      Gap(Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [TextShimmer(width: 120), TextShimmer(width: 90)],
                        ),
                      ),
                      Expanded(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            TextShimmer(width: 60),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                TextShimmer(width: 60, style: TextStyle(fontSize: 30)),
                                TextShimmer(width: 60, style: TextStyle(fontSize: 30)),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/*
  Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Edit Button
                        Expanded(
                          child: Container(
                            decoration: BoxDecoration(
                              border: Border.all(color: colorScheme.primary),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: TextButton(
                              style: ButtonStyle(overlayColor: WidgetStatePropertyAll(colorScheme.surfaceTint)),
                              onPressed: onTapEdit,
                              child: Text(
                                l10n.edit,
                                style: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                              ),
                            ),
                          ),
                        ),
                        const Gap(8),
                        // Delete Button
                        Expanded(
                          child: Container(
                            decoration: BoxDecoration(
                              border: Border.all(color: colorScheme.error),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: TextButton(
                              style: ButtonStyle(overlayColor: WidgetStatePropertyAll(colorScheme.surfaceTint)),
                              onPressed:
                                  isActiveBool
                                      ? onTapDelete
                                      : () {
                                        showErrorMessage(
                                          context: context,
                                          content: l10n.pleaseActiveGuardTypeToDelete,
                                        );
                                      },
                              child: Text(
                                l10n.delete,
                                style: textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
 */
