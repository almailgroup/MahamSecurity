import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Future<Map<String, dynamic>?> showTaskPenaltyFilterDialog({
  required BuildContext context,
  int? selectedDecision,
  required TextEditingController startDateController,
  required TextEditingController endDateController,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);
  final decisionOptions = <int?>[null, 1, 2, 3];

  int? tempDecision = selectedDecision;

  String getDecisionLabel(int? value) {
    switch (value) {
      case 1:
        return l10n.penaltyApplied;
      case 2:
        return l10n.penaltySkipped;
      case 3:
        return l10n.penaltyStatusRevoked;
      default:
        return l10n.all;
    }
  }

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
            subtitle: '${l10n.penalties} ${l10n.filter}',
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'decision': tempDecision,
                'startDate': CommonDateFilterField.toApiDate(startDateController.text),
                'endDate': CommonDateFilterField.toApiDate(endDateController.text),
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.status,
                  child: CustomDropDown<int?>(
                    items: decisionOptions,
                    value: tempDecision,
                    itemModel: getDecisionLabel,
                    onChanged: (value) {
                      setState(() {
                        tempDecision = value;
                      });
                    },
                    hintText: l10n.selectStatus,
                  ),
                ),
                CommonDateRangeRow(
                  fromDateController: startDateController,
                  toDateController: endDateController,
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
