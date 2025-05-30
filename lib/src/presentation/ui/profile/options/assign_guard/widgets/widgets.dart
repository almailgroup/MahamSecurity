import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/response/schedule.dart';
import 'package:security_saas/src/localization/localization.dart';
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

class SliverScheduleList extends StatelessWidget {
  const SliverScheduleList({super.key, required this.itemCount, required this.itemBuilder});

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

class ScheduleItemView extends StatelessWidget {
  const ScheduleItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
  });

  final ScheduleResponseData data;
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
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    mainAxisAlignment: MainAxisAlignment.center,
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
                          mainAxisAlignment: MainAxisAlignment.start,
                          children: [
                            Text(data.guard?.name ?? '', style: context.textTheme.titleMedium),
                            iconTextRow(
                              icon: Icons.phone,
                              text: data.guard?.mobile ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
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
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.normal,vertical: Spacing.xSmall),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            iconTextRow(
                              icon: Icons.place,
                              text: data.site?.name ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                            iconTextRow(
                              icon: Icons.phone,
                              text: data.site?.mobile ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 60, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.normal,vertical: Spacing.xSmall),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            iconTextRow(
                              icon: Icons.sunny,
                              text: data.shift?.shiftName ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                            iconTextRow(
                              icon: Icons.access_time_outlined,
                              text: '${data.shift?.startTime ?? ''}-${data.shift?.endTime ?? ''}',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                          ],
                        ),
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

class ScheduleItemShimmer extends StatelessWidget {
  const ScheduleItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const Padding(
          padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
          child: CommonCard(
            child: Column(
              children: [
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      IconShimmer(size: 60),
                      Gap(Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            TextShimmer(width: 100),
                            Gap(Spacing.xSmall),
                            TextShimmer(width: 80),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            TextShimmer(width: 120),
                            Gap(Spacing.xSmall),
                            TextShimmer(width: 100),
                          ],
                        ),
                      ),
                    ),
                    SizedBox(height: 60, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            TextShimmer(width: 100),
                            Gap(Spacing.xSmall),
                            TextShimmer(width: 120),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
                CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Center(child: TextShimmer(width: 60)),
                      ),
                    ),
                    SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Center(child: TextShimmer(width: 60)),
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


Future<void> onDeleteSchedule(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteScheduleDesc,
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

Future<void> onEditSchedule(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: localizations.edit,
        description: localizations.editDesc,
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
                child: Text(localizations.edit),
              ),
            ),
          ],
        ),
      );
    },
  );
}
