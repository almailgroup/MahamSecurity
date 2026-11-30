import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

Future<Map<String, dynamic>?> filterTaskDetailsDialog({
  required BuildContext context,
  required dynamic statusFilter,
  required int? approvalStatusFilter,
  required String? startDate,
  required String? endDate,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;

  dynamic currentStatusFilter = statusFilter;
  int? currentApprovalStatusFilter = approvalStatusFilter;
  final fromDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(startDate));
  final toDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(endDate));

  // Map enum values to strings for display
  final List<dynamic> statusOptions = [
    null, // All
    TasksStatus.pending.value,
    TasksStatus.inProgress.value,
    TasksStatus.completed.value,
    TasksStatus.cancel.value,
    TasksStatus.rescheduled.value,
    'incomplete', // Virtual status
  ];

  String getStatusLabel(dynamic status) {
    if (status == null) return l10n.all;
    if (status == 'incomplete') return l10n.incomplete;
    if (status is int) {
      return TasksStatus.fromValue(status)?.getLocalizedValue() ?? '';
    }
    return '';
  }

  final List<int?> approvalOptions = [
    null, // All
    TaskApprovalStatus.pending.value,
    TaskApprovalStatus.approved.value,
  ];

  String getApprovalLabel(int? status) {
    if (status == null) return l10n.all;
    return TaskApprovalStatus.fromValue(status)?.getLocalizedValue() ?? '';
  }

  return await showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.taskDetails,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              if (ctx.mounted) {
                ctx.pop({
                  'status': currentStatusFilter,
                  'approvalStatus': currentApprovalStatusFilter,
                  'startDate': CommonDateFilterField.toApiDate(fromDateController.text),
                  'endDate': CommonDateFilterField.toApiDate(toDateController.text),
                });
              }
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.statusTitle.replaceAll(':', ''),
                  child: CustomDropDown<dynamic>(
                    dropDownPadding: false,
                    items: statusOptions,
                    value: currentStatusFilter,
                    onChanged: (value) => setState(() => currentStatusFilter = value),
                    hintText: l10n.select,
                    itemModel: getStatusLabel,
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.approvalStatus,
                  child: CustomDropDown<int?>(
                    dropDownPadding: false,
                    items: approvalOptions,
                    value: currentApprovalStatusFilter,
                    onChanged: (value) => setState(() => currentApprovalStatusFilter = value),
                    hintText: l10n.select,
                    itemModel: getApprovalLabel,
                  ),
                ),
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                  firstDate: DateTime(2000), // Standard limit
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
