import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';

Future<Map<String, String?>?> showAlertHistoryFilterDialog({
  required BuildContext context,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);

  return showModalBottomSheet<Map<String, String?>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return CommonFilterBottomSheet(
        title: l10n.filter,
        subtitle: l10n.sosAlertHistoryTitle,
        onClear: onClearFilter != null
            ? () {
                onClearFilter();
                dialogContext.pop();
              }
            : null,
        onApply: () {
          dialogContext.pop({
            'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
            'toDate': CommonDateFilterField.toApiDate(toDateController.text),
          });
        },
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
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
}
