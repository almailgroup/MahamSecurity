import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../logic/user_profile.dart';

export 'filter_task_dialog.dart';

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
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final l10n = context.localizations;

    final currentDate = getTimezoneCurrentDate(timezone);
    final currentDay = DateTime(currentDate.year, currentDate.month, currentDate.day);

    final endTaskDate = data.endDate!.toCompanyTimeZone(timezone);
    final endDay = DateTime(endTaskDate.year, endTaskDate.month, endTaskDate.day);
    bool endDateIsFutureDate = !endDay.isBefore(currentDay);
    final taskType = TaskType.values
        .firstWhereOrNull((element) => element.value == data.type?.value)
        ?.getLocalizedValue();
    bool isGuardActive = data.guard?.isActive == ActiveStatus.active.value;
    // TODO: Temporarily assuming task is active if data.isActive is null because the backend currently does not return this field.
    bool isTaskActive = data.isActive == null || data.isActive == ActiveStatus.active.value;

    final isDeleteVisible = showDeleteButton;
    final isEditVisible = showEditButton && endDateIsFutureDate && isGuardActive && isTaskActive;
    final scheduleLabel = _scheduleLabelInCompanyTimezone(
      label: data.scheduleLabel,
      schedule: data.scheduleObj,
      timezone: timezone,
    );
    final isScheduleDeleted = data.scheduleObj?.isDeleted == 1;
    final showScheduleLabel = scheduleLabel != null && scheduleLabel.isNotEmpty;
    final showGuardInactive = data.guard != null && !isGuardActive;
    final showScheduleDetails = showScheduleLabel || isScheduleDeleted || showGuardInactive;

    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.taskScheduledList.key);

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: colorScheme.primary.applyOpacity(0.1),
                      child: SvgImageFromAsset.square(SvgIcons.icnCalendar, size: 24, color: colorScheme.primary),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (data.title != null)
                            Text(data.title!, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                          if (data.resolvedAssigneeName.isNotEmpty) ...[
                            const Gap(Spacing.xSmall),
                            Row(
                              children: [
                                SvgImageFromAsset(
                                  data.isSiteAssignee ? SvgIcons.icnSite : SvgIcons.icnProfile,
                                  height: 14,
                                  color: colorScheme.onSurface.applyOpacity(0.55),
                                ),
                                const Gap(Spacing.xSmall),
                                Expanded(
                                  child: Text(
                                    data.resolvedAssigneeName.capitalize,
                                    style: textTheme.bodySmall?.copyWith(
                                      color: colorScheme.onSurface.applyOpacity(0.55),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                          if (data.type != null || data.priority != null || data.status != null) ...[
                            const Gap(Spacing.xSmall),
                            Wrap(
                              spacing: Spacing.small,
                              runSpacing: Spacing.small,
                              children: [
                                if (data.type != null) TaskBadgeTile(label: taskType ?? '', color: colorScheme.primary),
                                if (data.priority != null)
                                  TaskBadgeTile(label: data.priority!.getLocalizedValue(), color: data.priority!.color),
                                if (data.status != null)
                                  TaskBadgeTile(
                                    label: data.status!.getLocalizedValue(),
                                    color: data.status == ActiveStatus.active
                                        ? AppColors.greenColor
                                        : AppColors.redColor,
                                  ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    if (canView)
                      GestureDetector(
                        onTap: () =>
                            context.push('${context.currentPath}/task-details', extra: TaskDetailsArgs(id: data.id)),
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            SvgImageFromAsset(SvgIcons.icnInfo, color: context.colorScheme.onPrimaryContainer),
                            if (data.isCreatedByUser(userData?.id) && (data.pendingApprovalCount ?? 0) > 0)
                              PositionedDirectional(
                                top: -6,
                                end: -8,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                                  constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: colorScheme.error,
                                    borderRadius: ShapeBorderRadius.large,
                                  ),
                                  child: Text(
                                    (data.pendingApprovalCount ?? 0) > 99 ? '99+' : '${data.pendingApprovalCount}',
                                    style: textTheme.labelSmall?.copyWith(
                                      color: colorScheme.onError,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 9,
                                      height: 1.1,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  children: [
                    Expanded(
                      child: ScheduleTimeColumn(
                        label: l10n.startDateTitle.replaceAll(':', ''),
                        date: data.startDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '-',
                        alignEnd: false,
                      ),
                    ),
                    Container(
                      width: 1,
                      height: 30,
                      color: colorScheme.outlineVariant,
                      margin: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                    ),
                    Expanded(
                      child: ScheduleTimeColumn(
                        label: l10n.endDateTitle.replaceAll(':', ''),
                        date: data.endDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '-',
                        alignEnd: true,
                      ),
                    ),
                  ],
                ),
              ),
              if (showScheduleDetails) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: PaddingValue.normal,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (showScheduleLabel) ...[
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SvgImageFromAsset(
                              SvgIcons.icnShift,
                              height: 14,
                              color: colorScheme.onSurface.applyOpacity(0.55),
                            ),
                            const Gap(Spacing.xSmall),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    l10n.schedule,
                                    style: textTheme.labelSmall?.copyWith(
                                      color: colorScheme.onSurface.applyOpacity(0.45),
                                      fontWeight: FontWeight.w600,
                                      fontSize: 10,
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                  const Gap(2),
                                  Text(
                                    scheduleLabel,
                                    style: textTheme.bodySmall?.copyWith(
                                      color: colorScheme.onSurface.applyOpacity(0.75),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ],
                      if (isScheduleDeleted || showGuardInactive) ...[
                        if (showScheduleLabel) const Gap(Spacing.small),
                        Wrap(
                          spacing: Spacing.small,
                          runSpacing: Spacing.xSmall,
                          children: [
                            if (isScheduleDeleted)
                              TaskBadgeTile(label: '${l10n.delete} ${l10n.schedule}', color: colorScheme.error),
                            if (showGuardInactive)
                              TaskBadgeTile(label: l10n.inactiveEmployee, color: colorScheme.error),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ],
              if (data.taskDocument?.isNotEmpty ?? false) ...[
                Padding(
                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(child: CommonDivider(paddingSize: Spacing.none, endIndent: 10)),
                      Text(l10n.documents, style: context.textTheme.bodySmall),
                      const Expanded(child: CommonDivider(paddingSize: Spacing.none, indent: 10)),
                    ],
                  ),
                ),
                const Gap(Spacing.small),
                Padding(
                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
                  child: GridView.builder(
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 4,
                      crossAxisSpacing: Spacing.small,
                      mainAxisSpacing: Spacing.small,
                    ),
                    shrinkWrap: true,
                    itemBuilder: (context, index) {
                      return GestureDetector(
                        onTap: () {
                          onTapFile(
                            mediaMessage: data.taskDocument?[index].fileUrl ?? '',
                            context: context,
                            videoBaseUrl: AppEnvironment.fromDartEnvironment().imageBaseUrl,
                          );
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            border: Border.all(color: colorScheme.outline.applyOpacity(0.4)),
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: NetworkImageBuilder(
                            height: 30,
                            width: 30,
                            borderRadius: ShapeBorderRadius.small,
                            imageUrl:
                                '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.taskDocument?[index].fileUrl}',
                            placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder),
                          ),
                        ),
                      );
                    },
                    itemCount: data.taskDocument?.length ?? 0,
                  ),
                ),
                const Gap(Spacing.normal),
              ],

              if (isDeleteVisible || isEditVisible) const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  if (isDeleteVisible)
                    Expanded(
                      child: CommonTileButton(
                        onTap: onDeleteTap,
                        text: context.localizations.delete,
                        color: colorScheme.error,
                      ),
                    ),
                  if (isEditVisible && isDeleteVisible) const CommonVerticalDivider(),

                  if (isEditVisible)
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
          ),
        ),
      ),
    );
  }
}

/// Rebuilds the schedule line from stored UTC day boundaries in the company timezone.
String? _scheduleLabelInCompanyTimezone({
  required String? label,
  required TaskScheduleObj? schedule,
  required String timezone,
}) {
  final raw = label?.trim();
  final from = schedule?.fromDate;
  final to = schedule?.toDate;
  if (from == null || to == null) {
    return raw == null || raw.isEmpty ? null : raw;
  }

  final fromText = from.convertUtcToZone(timezone, 'dd-MM-yyyy');
  final toText = to.convertUtcToZone(timezone, 'dd-MM-yyyy');
  final siteName = schedule?.siteName?.trim();
  final resolvedSite = (siteName != null && siteName.isNotEmpty)
      ? siteName
      : (raw != null && raw.contains('|') ? raw.split('|').first.trim() : '');

  if (resolvedSite.isEmpty) {
    return '$fromText to $toText';
  }
  return '$resolvedSite | $fromText to $toText';
}

class TaskListItemShimmer extends StatelessWidget {
  const TaskListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: EdgeInsetsGeometry.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(), // avatar shimmer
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
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 48))),
                  CommonVerticalDivider(),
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
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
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
