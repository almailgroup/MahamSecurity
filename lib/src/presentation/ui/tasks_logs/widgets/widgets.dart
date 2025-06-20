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
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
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

  const TaskLogsItemView({
    super.key,
    required this.data,
    required this.tabIndex,
    this.onChanged,
    this.onAttachNotesDocuments,
  });

  @override
  State<TaskLogsItemView> createState() => _TaskLogsItemViewState();
}

class _TaskLogsItemViewState extends State<TaskLogsItemView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final theme = context.textTheme;
    final filePathList = widget.data.scheduledTaskDocuments?.map((e) => e.fileUrl).toList() ?? [];
    return CommonCard(
      borderRadius: ShapeBorderRadius.medium,
      color: colorScheme.surface,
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
                        child: SvgImageFromAsset(
                          SvgIcons.icnAddCircle,
                          height: 22,
                          color: colorScheme.outline.applyOpacity(0.5),
                        ),
                      ),
                    ],
                  ],
                ),
                const Gap(Spacing.small),
                if (widget.tabIndex == TasksReportTabType.logs.value) ...[
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          '${context.localizations.status} :',
                          style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w400),
                        ),
                      ),
                      Expanded(
                        flex: 4,
                        child: Text(
                          widget.data.status?.name ?? '-',
                          style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                        ),
                      ),
                    ],
                  ),
                  if ((widget.data.note ?? '').isNotEmpty) ...[
                    const Gap(Spacing.small),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Text(
                            '${context.localizations.notes} :',
                            style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w400),
                          ),
                        ),
                        Expanded(
                          flex: 4,
                          child: ReadMoreText(
                            widget.data.note ?? '',
                            trimMode: TrimMode.Line,
                            trimLines: 2,
                            trimCollapsedText: AppLocalizations.of(context).readMore,
                            trimExpandedText: AppLocalizations.of(context).readLess,
                            style: theme.titleMedium?.copyWith(fontWeight: FontWeight.w500, color: colorScheme.primary),
                            lessStyle: theme.labelLarge?.copyWith(color: colorScheme.primary),
                            moreStyle: theme.labelLarge?.copyWith(color: colorScheme.primary),
                          ),
                        ),
                      ],
                    ),
                  ],
                  if ((widget.data.scheduledTaskDocuments ?? []).isNotEmpty) ...[
                    const Gap(Spacing.small),
                    Text(
                      '${context.localizations.taskDocuments} :',
                      style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w400),
                    ),
                    const Gap(Spacing.small),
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
                ] else
                  CustomDropDown(
                    dropDownFillColor: colorScheme.surfaceContainer,
                    dropDownListBackgroundColor: colorScheme.surfaceContainer,
                    items:
                        TasksStatus.values
                            .where((e) => e.name != TasksStatus.pending.name) // Exclude 'pending'
                            .map((e) => e.name ?? '')
                            .toList(),
                    value: widget.data.status?.name,
                    dropDownPadding: false,
                    onChanged: widget.onChanged,
                    hintText: context.localizations.pleaseSelectTaskStatus,
                  ),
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
      color: colorScheme.surface,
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
                    children: [TextShimmer(width: double.infinity), Gap(Spacing.xSmall), TextShimmer(width: 180)],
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
                            color: colorScheme.surfaceContainer.applyOpacity(0.7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainer.applyOpacity(0.7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainer.applyOpacity(0.7),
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
                    color: colorScheme.surfaceContainer.applyOpacity(0.7),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Row(
                      children: [
                        const Expanded(child: TextShimmer(width: 120)),
                        Icon(Icons.keyboard_arrow_down, color: colorScheme.outline.applyOpacity(0.3)),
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
