import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';

class TaskListItemView extends StatelessWidget {
  const TaskListItemView({
    super.key,
    required this.data,
    required this.onDeleteTap,
    required this.onEditTap,
    this.showEditButton = true,
    this.showDeleteButton = true,
  });

  final TaskResponseData data;
  final VoidCallback onDeleteTap;
  final VoidCallback onEditTap;
  final bool showEditButton;
  final bool showDeleteButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final dateFormat = DateFormat('MMM d, yyyy');

    final dateRange =
        (data.startDate != null && data.endDate != null)
            ? '${dateFormat.format(data.startDate!.toLocal())} - ${dateFormat.format(data.endDate!.toLocal())}'
            : '';

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          padding: PaddingValue.normal.copyWith(bottom: Spacing.none),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CircleAvatar(
                    radius: 24,
                    backgroundColor: colorScheme.primary,
                    child: SvgImageFromAsset.square(SvgIcons.calendar, size: 24, color: colorScheme.onPrimary),
                  ),
                  const Gap(Spacing.normal),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (data.title != null)
                          Text(data.title!, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                        if (data.description?.isNotEmpty ?? false) ...[
                          const Gap(Spacing.xSmall),
                          ReadMoreText(
                            '${data.description}',
                            trimMode: TrimMode.Line,
                            trimLines: 2,
                            trimCollapsedText: AppLocalizations.of(context).readMore,
                            trimExpandedText: AppLocalizations.of(context).readLess,
                            style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                            moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                          ),
                        ],
                        if (dateRange.isNotEmpty) ...[
                          const Gap(Spacing.xSmall),
                          Text(dateRange, style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant)),
                        ],
                        if (data.guard?.name?.isNotEmpty ?? false) ...[
                          const Gap(Spacing.xSmall),
                          Text(
                            context.localizations.assignedTo('${data.guard!.name}'),
                            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                          ),
                          const Gap(Spacing.xSmall),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
              if ((data.taskDocument?.isNotEmpty ?? false) || data.description?.isNotEmpty == true) ...[
                if (showEditButton || showDeleteButton) const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showDeleteButton)
                      Expanded(
                        child: CommonTileButton(
                          onTap: onDeleteTap,
                          text: context.localizations.delete,
                          color: colorScheme.error,
                        ),
                      ),
                    if (showEditButton && showDeleteButton)
                      const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),

                    if (showEditButton)
                      Expanded(
                        child: CommonTileButton(
                          onTap: onEditTap,
                          text: context.localizations.edit,
                          color: AppColors.green,
                        ),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class TaskListItemShimmer extends StatelessWidget {
  const TaskListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          padding: EdgeInsets.only(
            top: Spacing.normal,
            left: Spacing.normal,
            right: Spacing.normal,
            bottom: Spacing.none,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  IconShimmer(size: 48), // avatar shimmer
                  Gap(Spacing.normal),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        TextShimmer(width: 120), // Title
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 200), // Description
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 140), // Date range
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 160), // Guard name
                        Gap(Spacing.xSmall),
                      ],
                    ),
                  ),
                ],
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 48))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 48))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverTaskList extends StatelessWidget {
  const SliverTaskList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onDeleteTask(BuildContext context, {required VoidCallback onTap}) async {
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
