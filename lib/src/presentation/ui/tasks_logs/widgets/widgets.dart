import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class SliverTaskList extends StatelessWidget {
  const SliverTaskList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

class TaskLogsItemView extends StatefulWidget {
  final ScheduleTaskResponse data;
  final int tabIndex;
  final void Function(String?)? onChanged;
  final void Function()? onAttachNotesDocuments;
  final bool? isGuardCheckIn;

  const TaskLogsItemView({
    super.key,
    required this.data,
    required this.tabIndex,
    this.onChanged,
    this.onAttachNotesDocuments,
    this.isGuardCheckIn,
  });

  @override
  State<TaskLogsItemView> createState() => _TaskLogsItemViewState();
}

class _TaskLogsItemViewState extends State<TaskLogsItemView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final taskStatusColor = TasksStatus.values
        .firstWhereOrNull((element) => element.value == widget.data.status?.value)
        ?.color;
    final theme = context.textTheme;
    final l10n = context.localizations;
    final filePathList = widget.data.scheduledTaskDocuments?.map((e) => e.fileUrl).toList() ?? [];
    final taskDocument = widget.data.taskDocuments?.map((e) => e.fileUrl).toList() ?? [];
    return CommonCard(
      borderRadius: ShapeBorderRadius.medium,
      color: colorScheme.surfaceContainerHighest,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            height: 5,
            decoration: BoxDecoration(
              color:
                  TasksStatus.values
                      .firstWhereOrNull((element) => element.value == widget.data.status?.value)
                      ?.color
                      ?.applyOpacity(0.6) ??
                  colorScheme.surfaceContainerHighest.applyOpacity(0.7),
              borderRadius: const BorderRadius.only(topLeft: Radius.circular(20), topRight: Radius.circular(20)),
            ),
          ),
          Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  spacing: Spacing.small,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: Spacing.xMedium,
                        children: [
                          Text(widget.data.task?.title ?? '', style: context.textTheme.titleMedium),
                          Text(widget.data.task?.description ?? '', style: context.textTheme.labelMedium),
                        ],
                      ),
                    ),
                    if (widget.tabIndex == TasksReportTabType.tasks.value) ...[
                      GestureDetector(
                        onTap: widget.onAttachNotesDocuments,
                        child: SvgImageFromAsset(SvgIcons.icnAdd, height: 22, color: colorScheme.onSurface),
                      ),
                    ],
                  ],
                ),
                const Gap(Spacing.small),
                if (widget.tabIndex == TasksReportTabType.logs.value) ...[
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Flexible(child: Text('${context.localizations.status}: ', style: context.textTheme.labelMedium)),
                      Expanded(
                        flex: 4,
                        child: Text(
                          widget.data.status?.name ?? '-',
                          style: context.textTheme.labelMedium?.copyWith(color: taskStatusColor),
                        ),
                      ),
                    ],
                  ),
                  if ((widget.data.note ?? '').isNotEmpty) ...[
                    const Gap(Spacing.xSmall),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Flexible(child: Text('${context.localizations.notes}: ', style: context.textTheme.labelMedium)),
                        Expanded(
                          flex: 4,
                          child: ReadMoreText(
                            widget.data.note ?? '',
                            trimMode: TrimMode.Line,
                            trimLines: 2,
                            trimCollapsedText: l10n.readMore,
                            trimExpandedText: l10n.readLess,
                            style: const TextStyle(fontSize: 12),
                            lessStyle: theme.labelLarge?.copyWith(color: colorScheme.primary),
                            moreStyle: theme.labelLarge?.copyWith(color: colorScheme.primary),
                          ),
                        ),
                      ],
                    ),
                  ],
                  if ((widget.data.scheduledTaskDocuments ?? []).isNotEmpty) ...[
                    Row(
                      children: [
                        const Expanded(child: CommonDivider(endIndent: 10)),
                        Text(context.localizations.taskDocuments, style: context.textTheme.labelMedium),
                        const Expanded(child: CommonDivider(indent: 10)),
                      ],
                    ),
                    BuildFileGrid(
                      showUploadFileButton: false,
                      showRemoveImageButton: false,
                      onDocumentTap: (filePath) {
                        context.push('${context.currentPath}/document-view', extra: filePath);
                      },
                      onRemoveFile: (index) {},
                      selectImageList: filePathList,
                      onAddMoreDocuments: () {},
                    ),
                  ],
                ] else ...[
                  if ((widget.data.note ?? '').isNotEmpty) ...[
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Flexible(child: Text('${context.localizations.notes}: ', style: context.textTheme.labelMedium)),
                        Expanded(
                          flex: 4,
                          child: ReadMoreText(
                            widget.data.note ?? '',
                            trimMode: TrimMode.Line,
                            trimLines: 2,
                            trimCollapsedText: l10n.readMore,
                            trimExpandedText: l10n.readLess,
                            style: const TextStyle(fontSize: 12),
                            lessStyle: theme.labelLarge?.copyWith(color: colorScheme.primary),
                            moreStyle: theme.labelLarge?.copyWith(color: colorScheme.primary),
                          ),
                        ),
                      ],
                    ),
                  ],
                  if ((widget.data.taskDocuments ?? []).isNotEmpty) ...[
                    Row(
                      children: [
                        const Expanded(child: CommonDivider(endIndent: 10)),
                        Text(context.localizations.taskDocuments, style: context.textTheme.labelMedium),
                        const Expanded(child: CommonDivider(indent: 10)),
                      ],
                    ),
                    const Gap(Spacing.xSmall),
                    BuildFileGrid(
                      showUploadFileButton: false,
                      showRemoveImageButton: false,
                      onDocumentTap: (filePath) {
                        context.push('${context.currentPath}/document-view', extra: filePath);
                      },
                      onRemoveFile: (index) {},
                      selectImageList: taskDocument,
                      onAddMoreDocuments: () {},
                    ),
                  ],
                  if ((widget.data.scheduledTaskDocuments ?? []).isNotEmpty) ...[
                    Row(
                      children: [
                        const Expanded(child: CommonDivider(endIndent: 10)),
                        Text(l10n.guardAttachDocument, style: context.textTheme.labelMedium),
                        const Expanded(child: CommonDivider(indent: 10)),
                      ],
                    ),
                    const Gap(Spacing.xSmall),
                    BuildFileGrid(
                      showUploadFileButton: false,
                      showRemoveImageButton: false,
                      onDocumentTap: (filePath) {
                        context.push('${context.currentPath}/document-view', extra: filePath);
                      },
                      onRemoveFile: (index) {},
                      selectImageList: filePathList,
                      onAddMoreDocuments: () {},
                    ),
                  ],
                  const Gap(Spacing.medium),
                  CustomDropDown(
                    dropDownFillColor: colorScheme.surface,
                    dropDownListBackgroundColor: colorScheme.surface,
                    items: TasksStatus.values
                        .where((e) => e.name != TasksStatus.pending.name && e.value != null)
                        .map((e) => e.getLocalizedValue())
                        .toList(),
                    value: widget.data.status?.getLocalizedValue(),
                    dropDownPadding: false,
                    onChanged: widget.onChanged,
                    hintText: context.localizations.pleaseSelectTaskStatus,
                    canPick: (widget.isGuardCheckIn ?? false),
                    isReadOnly: !(widget.isGuardCheckIn ?? false),
                    onCannotPick: () {
                      if (!(widget.isGuardCheckIn ?? false)) {
                        return showErrorMessage(
                          context: context,
                          content: l10n.toChangeTaskStatusPleaseEnsureYouHaveCheckedIn,
                        );
                      }
                    },
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class TaskLogsItemShimmer extends StatelessWidget {
  final int tabIndex;

  const TaskLogsItemShimmer({super.key, this.tabIndex = 0});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return CommonCard(
      padding: PaddingValue.medium,
      borderRadius: ShapeBorderRadius.medium,
      color: colorScheme.surfaceContainerHighest,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TextShimmer(width: 200),
          const TextShimmer(width: double.infinity),
          const Gap(Spacing.xSmall),
          const TextShimmer(width: 150),
          const Gap(Spacing.small),
          if (tabIndex == TasksReportTabType.logs.value) ...[
            const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: TextShimmer(width: 60), // "Status :" label
                ),
                Expanded(
                  flex: 4,
                  child: TextShimmer(width: 100), // Status value
                ),
              ],
            ),
            const Gap(Spacing.small),
            const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: TextShimmer(width: 50)),
                Expanded(
                  flex: 4,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      TextShimmer(width: double.infinity),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 180),
                    ],
                  ),
                ),
              ],
            ),
            const Gap(Spacing.small),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const TextShimmer(width: 120), // "Task Documents :" label
                const Gap(Spacing.small),
                // File grid shimmer
                Container(
                  height: 80,
                  decoration: BoxDecoration(
                    color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: colorScheme.surface.applyOpacity(0.7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: colorScheme.surface.applyOpacity(0.7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: colorScheme.surface.applyOpacity(0.7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ] else
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  height: 48,
                  decoration: BoxDecoration(
                    color: colorScheme.surface,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: colorScheme.surface),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Row(
                      children: [
                        const Expanded(child: TextShimmer(width: 120)),
                        SvgImageFromAsset(SvgIcons.icnArrowDown, color: colorScheme.surfaceContainerHighest),
                      ],
                    ),
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
