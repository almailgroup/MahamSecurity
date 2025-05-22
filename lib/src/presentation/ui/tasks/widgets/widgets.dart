import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class TaskReportsTabView extends StatefulWidget {
  final List<TaskModel> list;
  final int tabIndex;
  final void Function(String?)? onChanged;
  final String statusValue;

  const TaskReportsTabView({
    super.key,
    required this.list,
    required this.tabIndex,
    this.onChanged,
    required this.statusValue,
  });

  @override
  State<TaskReportsTabView> createState() => _TaskReportsTabViewState();
}

class _TaskReportsTabViewState extends State<TaskReportsTabView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final theme = context.textTheme;
    return ListView.separated(
      shrinkWrap: true,
      padding: PaddingValue.large,
      itemBuilder: (context, index) {
        return CommonCard(
          padding: PaddingValue.medium,
          borderRadius: ShapeBorderRadius.medium,
          color:
              TasksStatus.values
                  .firstWhereOrNull((element) => element.value == widget.list[index].status)
                  ?.color
                  ?.applyOpacity(0.1) ??
              colorScheme.surfaceContainerHighest.applyOpacity(0.7),
          border: Border.all(
            color:
                TasksStatus.values
                    .firstWhereOrNull((element) => element.value == widget.list[index].status)
                    ?.color
                    ?.applyOpacity(0.6) ??
                colorScheme.outline.applyOpacity(0.1),
          ),

          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.tabIndex == 0 ? 'Task' : 'Report', style: theme.bodyLarge),
              CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.2)),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: Text('Title : ', style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w400))),
                  Expanded(
                    flex: 3,
                    child: Text(
                      widget.list[index].title,
                      style: theme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w500,
                        color: colorScheme.onPrimaryContainer,
                      ),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.small),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: Text('Subtitle : ', style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w400))),
                  Expanded(
                    flex: 3,
                    child: Text(
                      widget.list[index].subTitle,
                      style: theme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w500,
                        color: colorScheme.onPrimaryContainer,
                      ),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.small),
              CustomDropDown(
                dropDownFillColor: colorScheme.onPrimary,
                dropDownListBackgroundColor: colorScheme.onPrimary,
                labelText: 'Status :',
                items: TasksStatus.values.map((e) => e.value ?? '').toList(),
                value: widget.list[index].status,
                onChanged: widget.onChanged,
                hintText: 'Please select task status',
              ),
            ],
          ),
        );
      },
      separatorBuilder: (context, index) => const Gap(Spacing.large),
      itemCount: widget.list.length,
    );
  }
}
