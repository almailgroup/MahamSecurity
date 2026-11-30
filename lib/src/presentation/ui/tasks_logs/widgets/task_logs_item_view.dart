// import 'package:common_extensions/common_extensions.dart';
// import 'package:flutter/material.dart';
// import 'package:gap/gap.dart';
// import 'package:go_router/go_router.dart';
// import 'package:security_saas/src/app/routes/routes.dart';
// import 'package:security_saas/src/core/core.dart';
// import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
// import 'package:security_saas/src/localization/localization.dart';
// import 'package:security_saas/src/presentation/components/components.dart';
// import 'package:security_saas/src/presentation/resources/resources.dart';
// import 'package:security_saas/src/utils/enum.dart';
//
// class TaskLogsItemView extends StatelessWidget {
//  final ScheduleTaskResponse data;
//  final bool isDetail;
//  final void Function()? onAttachNotesDocuments;
//  final void Function()? onTap;
//  final bool? isGuardCheckIn;
//
//  const TaskLogsItemView({
//    super.key,
//    required this.data,
//    this.isDetail = false,
//    this.onAttachNotesDocuments,
//    this.onTap,
//    this.isGuardCheckIn,
//  });
//
//  @override
//  Widget build(BuildContext context) {
//    final colorScheme = context.colorScheme;
//    final textTheme = context.textTheme;
//    final l10n = context.localizations;
//    final timezone = AppEnvironment.fromDartEnvironment().timeZone;
//
//    final taskStatusColor = TasksStatus.values.firstWhereOrNull((element) => element.value == data.status?.value)?.color;
//
//    return GestureDetector(
//      onTap: onTap,
//      child: CommonCard(
//        borderRadius: ShapeBorderRadius.medium,
//        color: colorScheme.surfaceContainerHighest,
//        child: Column(
//          mainAxisSize: MainAxisSize.min,
//          crossAxisAlignment: CrossAxisAlignment.start,
//          children: [
//            Padding(
//              padding: PaddingValue.medium,
//              child: Column(
//                crossAxisAlignment: CrossAxisAlignment.start,
//                children: [
//                  Row(
//                    spacing: Spacing.small,
//                    crossAxisAlignment: CrossAxisAlignment.start,
//                    children: [
//                      Expanded(
//                        child: Column(
//                          crossAxisAlignment: CrossAxisAlignment.start,
//                          spacing: Spacing.xMedium,
//                          children: [
//                            if (data.task?.title != null)
//                              Text(data.task!.title!.capitalize, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
//                            if (data.task?.resolvedAssigneeName.isNotEmpty ?? false) ...[
//                              Row(
//                                children: [
//                                  SvgImageFromAsset(
//                                    (data.task?.isSiteAssignee ?? false) ? SvgIcons.icnSite : SvgIcons.icnProfile,
//                                    height: 14,
//                                    color: colorScheme.onSurface.applyOpacity(0.55),
//                                  ),
//                                  const Gap(Spacing.xSmall),
//                                  Expanded(
//                                    child: Text(
//                                      data.task!.resolvedAssigneeName.capitalize,
//                                      style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.55)),
//                                    ),
//                                  ),
//                                ],
//                              ),
//                            ],
//                            Wrap(
//                              spacing: Spacing.small,
//                              children: [
//                                if (data.type != null)
//                                  TaskBadgeTile(
//                                    label: data.type!.getLocalizedValue(),
//                                    color: colorScheme.primary,
//                                  ),
//                                if (data.task?.priority != null)
//                                  TaskBadgeTile(
//                                    label: data.task!.priority!.getLocalizedValue(),
//                                    color: data.task!.priority!.color,
//                                  ),
//                              ],
//                            ),
//                          ],
//                        ),
//                      ),
//                      if (isDetail && data.status != TasksStatus.completed) ...[
//                        GestureDetector(
//                          onTap: onAttachNotesDocuments,
//                          child: SvgImageFromAsset(SvgIcons.icnAdd, height: 22, color: colorScheme.onSurface),
//                        ),
//                      ],
//                    ],
//                  ),
//                ],
//              ),
//            ),
//            const CommonDivider(paddingSize: Spacing.none),
//            Padding(
//              padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
//              child: Row(
//                children: [
//                  Expanded(
//                    child: ScheduleTimeColumn(
//                      label: l10n.startDateTitle.replaceAll(':', ''),
//                      date: data.startDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '-',
//                    ),
//                  ),
//                  Container(
//                    width: 1,
//                    height: 30,
//                    color: colorScheme.outlineVariant,
//                    margin: const EdgeInsets.symmetric(horizontal: Spacing.medium),
//                  ),
//                  Expanded(
//                    child: ScheduleTimeColumn(
//                      label: l10n.endDateTitle.replaceAll(':', ''),
//                      date: data.endDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '-',
//                      alignEnd: true,
//                    ),
//                  ),
//                ],
//              ),
//            ),
//            const CommonDivider(paddingSize: Spacing.none),
//            Padding(
//              padding: PaddingValue.normal,
//              child: Row(
//                children: [
//                  Expanded(
//                    child: _StatusTile(
//                      label: l10n.statusTitle.replaceAll(':', ''),
//                      statusLabel: data.status?.name ?? '-',
//                      statusColor: taskStatusColor,
//                    ),
//                  ),
//                  const Gap(Spacing.small),
//                  Expanded(
//                    child: _StatusTile(
//                      label: l10n.approvalStatus,
//                      statusLabel: (data.isApproved ?? TaskApprovalStatus.pending).getLocalizedValue(),
//                      statusColor: (data.isApproved ?? TaskApprovalStatus.pending).color,
//                    ),
//                  ),
//                ],
//              ),
//            ),
//            if (isDetail) ...[
//              if (data.task?.description?.isNotEmpty ?? false) ...[
//                const CommonDivider(paddingSize: Spacing.none),
//                Padding(
//                  padding: PaddingValue.normal,
//                  child: Column(
//                    crossAxisAlignment: CrossAxisAlignment.stretch,
//                    children: [
//                      Text(
//                        l10n.description,
//                        style: textTheme.labelSmall?.copyWith(
//                          color: colorScheme.onSurface.applyOpacity(0.45),
//                          fontWeight: FontWeight.w600,
//                        ),
//                      ),
//                      const Gap(Spacing.xSmall),
//                      Text(
//                        data.task!.description!,
//                        style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
//                      ),
//                    ],
//                  ),
//                ),
//              ],
//              if (data.notes?.isNotEmpty ?? false) ...[
//                const CommonDivider(paddingSize: Spacing.none),
//                Padding(
//                  padding: PaddingValue.normal,
//                  child: Column(
//                    crossAxisAlignment: CrossAxisAlignment.stretch,
//                    children: [
//                      Text(l10n.notes, style: textTheme.labelMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.45), fontWeight: FontWeight.w600)),
//                      const Gap(Spacing.small),
//                      ListView.separated(
//                        physics: const NeverScrollableScrollPhysics(),
//                        shrinkWrap: true,
//                        itemCount: data.notes!.length,
//                        separatorBuilder: (context, index) => const Gap(Spacing.small),
//                        itemBuilder: (context, index) {
//                          final note = data.notes![index];
//                          return Container(
//                            width: double.infinity,
//                            padding: const EdgeInsets.all(Spacing.small),
//                            decoration: BoxDecoration(
//                              color: colorScheme.onSurface.applyOpacity(0.04),
//                              borderRadius: ShapeBorderRadius.small,
//                            ),
//                            child: Column(
//                              crossAxisAlignment: CrossAxisAlignment.start,
//                              children: [
//                                if (note.addedAt != null) ...[
//                                  Text(
//                                    note.addedAt!.convertUtcToZone(timezone, 'MMM d, yyyy - hh:mm a'),
//                                    style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.45)),
//                                  ),
//                                  const Gap(Spacing.xSmall),
//                                ],
//                                Text(
//                                  note.text ?? '',
//                                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
//                                ),
//                              ],
//                            ),
//                          );
//                        },
//                      ),
//                    ],
//                  ),
//                ),
//              ],
//              if (data.taskDocuments?.isNotEmpty ?? false) ...[
//                const CommonDivider(paddingSize: Spacing.none),
//                const Gap(Spacing.small),
//                Padding(
//                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
//                  child: Row(
//                    children: [
//                      const Expanded(child: CommonDivider(paddingSize: Spacing.none, endIndent: 10)),
//                      Text(l10n.taskDocuments, style: context.textTheme.labelMedium),
//                      const Expanded(child: CommonDivider(paddingSize: Spacing.none, indent: 10)),
//                    ],
//                  ),
//                ),
//                const Gap(Spacing.xSmall),
//                Padding(
//                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
//                  child: GridView.builder(
//                    physics: const NeverScrollableScrollPhysics(),
//                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
//                      crossAxisCount: 4,
//                      crossAxisSpacing: Spacing.small,
//                      mainAxisSpacing: Spacing.small,
//                    ),
//                    shrinkWrap: true,
//                    itemBuilder: (context, index) {
//                      return GestureDetector(
//                        onTap: () {
//                          onTapFile(
//                            mediaMessage: data.taskDocuments?[index].fileUrl ?? '',
//                            context: context,
//                            videoBaseUrl: AppEnvironment.fromDartEnvironment().imageBaseUrl,
//                          );
//                        },
//                        child: NetworkImageBuilder(
//                          height: 30,
//                          width: 30,
//                          borderRadius: ShapeBorderRadius.small,
//                          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.taskDocuments?[index].fileUrl}',
//                          placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder),
//                        ),
//                      );
//                    },
//                    itemCount: data.taskDocuments?.length ?? 0,
//                  ),
//                ),
//                const Gap(Spacing.normal),
//              ],
//              if (data.scheduledTaskDocuments?.isNotEmpty ?? false) ...[
//                const CommonDivider(paddingSize: Spacing.none),
//                const Gap(Spacing.small),
//                Padding(
//                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
//                  child: Row(
//                    children: [
//                      const Expanded(child: CommonDivider(paddingSize: Spacing.none, endIndent: 10)),
//                      Text(l10n.employeeAttachDocument, style: context.textTheme.labelMedium),
//                      const Expanded(child: CommonDivider(paddingSize: Spacing.none, indent: 10)),
//                    ],
//                  ),
//                ),
//                const Gap(Spacing.xSmall),
//                Padding(
//                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
//                  child: GridView.builder(
//                    physics: const NeverScrollableScrollPhysics(),
//                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
//                      crossAxisCount: 4,
//                      crossAxisSpacing: Spacing.small,
//                      mainAxisSpacing: Spacing.small,
//                    ),
//                    shrinkWrap: true,
//                    itemBuilder: (context, index) {
//                      return GestureDetector(
//                        onTap: () {
//                          onTapFile(
//                            mediaMessage: data.scheduledTaskDocuments?[index].fileUrl ?? '',
//                            context: context,
//                            videoBaseUrl: AppEnvironment.fromDartEnvironment().imageBaseUrl,
//                          );
//                        },
//                        child: NetworkImageBuilder(
//                          height: 30,
//                          width: 30,
//                          borderRadius: ShapeBorderRadius.small,
//                          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.scheduledTaskDocuments?[index].fileUrl}',
//                          placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder),
//                        ),
//                      );
//                    },
//                    itemCount: data.scheduledTaskDocuments?.length ?? 0,
//                  ),
//                ),
//                const Gap(Spacing.normal),
//              ],
//            ],
//          ],
//        ),
//      ),
//    );
//  }
// }
