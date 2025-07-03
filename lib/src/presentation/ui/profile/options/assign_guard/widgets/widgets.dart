import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

Widget iconTextRow({required IconData icon, required String text, required Color color, required Color textColor}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.center,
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
    required this.onTapCancel,
    this.showEditButton = true,
    this.showDeleteButton = true,
  });

  final ScheduleResponseData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback onTapCancel;
  final bool showEditButton;
  final bool showDeleteButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    CancelStatus status = CancelStatus.values.firstWhere((e) => e.value == data.isCancel);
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
                      if (status == CancelStatus.cancel) ...[
                        const Gap(Spacing.small),
                        Container(
                          decoration: BoxDecoration(
                            borderRadius: ShapeBorderRadius.small,
                            color: colorScheme.error.applyOpacity(0.2),
                          ),
                          padding: PaddingValue.xSmall,
                          child: Text(
                            status.title,
                            style: context.textTheme.labelSmall?.copyWith(color: colorScheme.error),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(localizations.siteDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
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
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(localizations.shiftDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                      iconTextRow(
                        icon: Icons.sunny,
                        text: data.shift?.shiftName ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.access_time_outlined,
                        text: '${convertTo12HourFormat(data.shift?.startTime ?? '')}-${convertTo12HourFormat(data.shift?.endTime ?? '')}',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.calendar_month_outlined,
                        text:
                            '${data.fromDate?.toLocalString('yyyy-MM-dd') ?? ''} To ${data.toDate?.toLocalString('yyyy-MM-dd') ?? ''}',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                    ],
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showEditButton)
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
                    if (showDeleteButton && showEditButton)
                      const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    if (showDeleteButton)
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
                    if (showDeleteButton || showEditButton)
                      const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onTapCancel,
                        child: Text(
                          status == CancelStatus.cancel
                              ? AppLocalizations.of(context).active
                              : AppLocalizations.of(context).cancel,
                          style: context.textTheme.bodyMedium?.copyWith(
                            color: status == CancelStatus.cancel ? StatusColor.of(context).success : colorScheme.error,
                          ),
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
        child: const CommonCard(
          child: Column(
            children: [
              /// Guard Section Shimmer
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    IconShimmer(size: 50),
                    // CircleAvatar shimmer (radius 30 = 60px diameter)
                    Gap(Spacing.medium),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140), // Guard name
                          Gap(Spacing.xSmall),
                          _IconTextRowShimmer(), // Guard mobile
                        ],
                      ),
                    ),
                    // Optional cancel status shimmer
                    Gap(Spacing.small),
                    _CancelStatusShimmer(),
                  ],
                ),
              ),

              /// Site Details Section Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 80), // "Site Details" title
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Site name
                    _IconTextRowShimmer(), // Site mobile
                  ],
                ),
              ),

              /// Shift Details Section Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 85), // "Shift Details" title
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Shift name
                    _IconTextRowShimmer(), // Shift time
                  ],
                ),
              ),

              /// Action Buttons Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 40)), // Edit button
                    ),
                  ),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 50)), // Delete button
                    ),
                  ),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 50)), // Cancel/Active button
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Helper widget for icon + text row shimmer
class _IconTextRowShimmer extends StatelessWidget {
  const _IconTextRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconShimmer(size: 20), // Icon shimmer
          Gap(Spacing.xSmall),
          TextShimmer(width: 100), // Text shimmer
        ],
      ),
    );
  }
}

/// Helper widget for cancel status badge shimmer
class _CancelStatusShimmer extends StatelessWidget {
  const _CancelStatusShimmer();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: Colors.grey.applyOpacity(0.2)),
      padding: PaddingValue.xSmall,
      child: const TextShimmer(width: 60), // Cancel status text
    );
  }
}

Future<void> onCancelSchedule(BuildContext context, {required VoidCallback onTap, required CancelStatus status}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(
          status == CancelStatus.cancel ? LottieFiles.success : LottieFiles.cancel,
          fit: BoxFit.cover,
        ),
        title: status == CancelStatus.cancel ? localizations.active : localizations.cancel,
        description: localizations.cancelScheduleDesc(
          status == CancelStatus.cancel ? localizations.active.toLowerCase() : localizations.cancel.toLowerCase(),
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.noLabel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.yesLabel),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onDeleteSchedule(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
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
