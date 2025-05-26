import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Widget iconTextRow({required IconData icon, required String text, required Color color, required Color textColor}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: color),
        const Gap(Spacing.small),
        Expanded(child: Text(text, style: TextStyle(color: textColor))),
      ],
    ),
  );
}

class SliverGuardList extends StatelessWidget {
  const SliverGuardList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      // minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class GuardItemView extends StatelessWidget {
  const GuardItemView({super.key, required this.data, required this.onTapEdit, required this.onTapDelete});

  final GuardResponseData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            padding: PaddingValue.medium,
            child: Column(
              spacing: Spacing.small,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Spacing.normal,
                  children: [
                    CircleAvatar(
                      radius: 30,
                      backgroundColor: Colors.blueAccent,
                      child: SvgImageFromAsset.square(SvgIcons.visitor, size: 24, color: colorScheme.surface),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(data.name ?? '', style: context.textTheme.titleMedium),
                          CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                          iconTextRow(
                            icon: Icons.phone,
                            text: data.mobile ?? '',
                            color: colorScheme.primary,
                            textColor: colorScheme.onSurfaceVariant,
                          ),
                          iconTextRow(
                            icon: Icons.email,
                            text: data.email ?? '',
                            color: colorScheme.primary,
                            textColor: colorScheme.onSurfaceVariant,
                          ),
                          iconTextRow(
                            icon: Icons.info,
                            text: (data.guard?.notes ?? '').toString(),
                            color: colorScheme.primary,
                            textColor: colorScheme.onSurfaceVariant,
                          ),
                          iconTextRow(
                            icon: Icons.access_time,
                            text: (data.guard?.joinDate ?? DateTime.now()).toLocalString('yyyy-MM-dd'),
                            color: colorScheme.primary,
                            textColor: colorScheme.onSurfaceVariant,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const CommonDivider(paddingSize: Spacing.none),

                Row(
                  children: [
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onTapEdit,
                        child: Text(
                          AppLocalizations.of(context).edit,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                        ),
                      ),
                    ),
                    const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onTapDelete,
                        child: Text(
                          AppLocalizations.of(context).delete,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class GuardItemShimmer extends StatelessWidget {
  const GuardItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: CommonCard(
            child: ListTile(
              leading: IconShimmer(),
              titleAlignment: ListTileTitleAlignment.titleHeight,
              title: TextShimmer(),
              subtitle: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextShimmer(width: 100),
                  Gap(4),
                  TextShimmer(width: 140),
                  Gap(4),
                  TextShimmer(width: 120),
                  Gap(4),
                  TextShimmer(width: 120),
                  Gap(4),
                  TextShimmer(width: 120),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteGuard(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteGuardDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onEditGuard(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: 'Edit',
        description: 'Are you sure want to edit?',
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: const Text('Edit'),
              ),
            ),
          ],
        ),
      );
    },
  );
}

