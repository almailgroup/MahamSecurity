import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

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
    final dateRange = (data.startDate != null && data.endDate != null)
        ? '${data.startDate!.convertUtcToZone(timezone, 'MMM d, yyyy')} - ${data.endDate!.convertUtcToZone(timezone, 'MMM d, yyyy')}'
        : '';
    bool startDateIsFutureDate = data.startDate!.toCompanyTimeZone(timezone).isAfter(getTimezoneCurrentDate(timezone));
    bool endDateIsFutureDate = data.endDate!.toCompanyTimeZone(timezone).isAfter(getTimezoneCurrentDate(timezone));
    final taskType = TaskType.values
        .firstWhereOrNull((element) => element.value == data.type?.value)
        ?.name
        .toLowerCase()
        .capitalize;
    bool isGuardActive = data.guard?.isActive == ActiveStatus.active.value;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsetsGeometry.only(
                  left: Spacing.normal,
                  right: Spacing.normal,
                  top: Spacing.normal,
                  bottom: Spacing.medium,
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnTask),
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
                              trimCollapsedText: l10n.readMore,
                              trimExpandedText: l10n.readLess,
                              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                              moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                            ),
                          ],
                          if (dateRange.isNotEmpty) ...[
                            const Gap(Spacing.xSmall),
                            Text(dateRange, style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface)),
                          ],
                          if (data.guard?.name?.isNotEmpty ?? false) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              context.localizations.assignedTo('${data.guard!.name}'),
                              style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                            ),
                          ],
                          if (data.type != null) ...[
                            const Gap(Spacing.xSmall),
                            Row(
                              children: [
                                Text(
                                  '${l10n.taskType}:',
                                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                ),
                                Text('$taskType', style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface)),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    GestureDetector(
                      onTap: () =>
                          context.push('${context.currentPath}/task-details', extra: TaskDetailsArgs(id: data.id)),
                      child: SvgImageFromAsset(SvgIcons.icnInfo, color: context.colorScheme.primary),
                    ),
                  ],
                ),
              ),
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
              if (showEditButton || showDeleteButton) const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  if (showDeleteButton && startDateIsFutureDate)
                    Expanded(
                      child: CommonTileButton(
                        onTap: onDeleteTap,
                        text: context.localizations.delete,
                        color: colorScheme.error,
                      ),
                    ),
                  if (showEditButton &&
                      showDeleteButton &&
                      startDateIsFutureDate &&
                      endDateIsFutureDate &&
                      isGuardActive)
                    SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),

                  if (showEditButton && endDateIsFutureDate && isGuardActive)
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

class TaskListItemShimmer extends StatelessWidget {
  const TaskListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Padding(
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
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  const Expanded(child: Center(child: TextShimmer(width: 48))),
                  SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  const Expanded(child: Center(child: TextShimmer(width: 48))),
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

Future<Map<String, String?>?> filterTaskDialog({
  required BuildContext context,
  required List<String> guardList,
  required String? selectType,
  required String? selectGuard,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required DateTime joinDate,
  required bool isGuard,
}) async {
  final l10n = context.localizations;
  List<String> typeList = TaskType.values.map((e) => e.getLocalizedValue().toLowerCase().capitalize).toList();
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepo.getCompanyTimeZone();
  DateTime now = getTimezoneCurrentDate(timezone);

  return await showDialog<Map<String, String?>>(
    context: context,
    builder: (_) {
      return CustomAlertDialog(
        title: l10n.filter,
        descriptionWidget: Padding(
          padding: const EdgeInsetsGeometry.only(top: Spacing.small + 2),
          child: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              InputFieldDecoration(
                labelText: l10n.selectLeaveType,
                child: CustomDropDown(
                  dropDownPadding: false,
                  items: typeList,
                  value: selectType,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: (value) => selectType = value,
                  hintText: l10n.selectLeaveType,
                ),
              ),
              InputFieldDecoration(
                labelText: l10n.selectGuard,
                child: CustomDropDown(
                  dropDownPadding: false,
                  items: guardList,
                  value: selectGuard,
                  noDataText: l10n.noGuardAvailable,
                  onChanged: (value) => selectGuard = value,
                  hintText: l10n.selectGuard,
                ),
              ),
              Row(
                spacing: Spacing.small,
                children: [
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: fromDateController,
                      builder: (context, value, child) => InputFieldDecoration(
                        labelText: l10n.fromDate,
                        child: CommonTextField(
                          controller: fromDateController,
                          hintText: l10n.select,
                          readOnly: true,
                          suffixIcon: fromDateController.text.isNullOrEmpty
                              ? const Icon(Icons.calendar_month)
                              : IconButton(
                                  icon: const Icon(Icons.close),
                                  onPressed: () => fromDateController.clear(),
                                  onLongPress: () {},
                                ),
                          onTap: () async {
                            await pickDate(
                              context: context,
                              initialDate: fromDateController.text.isNullOrEmpty
                                  ? now
                                  : DateTime.parse(fromDateController.text),
                              controller: fromDateController,
                              firstDate: joinDate,
                              lastDate: now.copyWith(year: now.year + 5),
                              onChanged: (date) {
                                fromDateController.text = date;
                                if (!toDateController.text.isNullOrEmpty) {
                                  if (DateTime.parse(
                                    toDateController.text,
                                  ).isBefore(DateTime.parse(fromDateController.text))) {
                                    toDateController.clear();
                                  }
                                }
                              },
                            );
                          },
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: toDateController,
                      builder: (context, value, child) => InputFieldDecoration(
                        labelText: l10n.toDate,
                        child: CommonTextField(
                          controller: toDateController,
                          hintText: l10n.select,
                          readOnly: true,
                          suffixIcon: toDateController.text.isNullOrEmpty
                              ? const Icon(Icons.calendar_month)
                              : IconButton(
                                  icon: const Icon(Icons.close),
                                  onPressed: () => toDateController.clear(),
                                  onLongPress: () {},
                                ),
                          onTap: () async {
                            final fromDateText = fromDateController.text;
                            DateTime? fromDate;
                            if (fromDateText.isNotEmpty) {
                              try {
                                fromDate = DateFormat('yyyy-MM-dd').parse(fromDateText);
                              } catch (_) {}
                            }
                            await pickDate(
                              context: context,
                              controller: toDateController,
                              initialDate: () {
                                if (toDateController.text.isNullOrEmpty) {
                                  return (fromDate != null && fromDate.isAfter(now)) ? fromDate : now;
                                } else {
                                  return DateTime.parse(toDateController.text);
                                }
                              }(),
                              firstDate: fromDate ?? joinDate,
                              lastDate: now.copyWith(year: now.year + 5),
                              onChanged: (date) => toDateController.text = date,
                            );
                          },
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        action: ElevatedButton(
          onPressed: () async {
            if (context.mounted) {
              context.pop({
                'selectType': selectType,
                'selectGuard': selectGuard,
                'fromDate': fromDateController.text,
                'toDate': toDateController.text,
              });
            }
          },
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(l10n.apply),
        ),
        // description: '------------------------------------',
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );
}
