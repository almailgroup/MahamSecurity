import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_helpers.dart';

Future<Map<String, dynamic>?> showManualEntryFilterDialog({
  required BuildContext context,
  int? selectedStatus,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);
  final statusValues = ManualEntryStatusHelper.filterValues;

  int? tempStatus = selectedStatus;

  return showModalBottomSheet<Map<String, dynamic>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.manualEntryRequest,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'status': tempStatus,
                'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                'toDate': CommonDateFilterField.toApiDate(toDateController.text),
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.status,
                  child: CustomDropDown<int?>(
                    items: statusValues,
                    value: tempStatus,
                    itemModel: (val) => val == null ? l10n.all : ManualEntryStatusHelper.label(val),
                    onChanged: (value) {
                      setState(() {
                        tempStatus = value;
                      });
                    },
                    hintText: l10n.selectStatus,
                  ),
                ),
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                  firstDate: DateTime(now.year - 2),
                  lastDate: now,
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
