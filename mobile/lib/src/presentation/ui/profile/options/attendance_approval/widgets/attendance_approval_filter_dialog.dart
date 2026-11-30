import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';

Future<Map<String, dynamic>?> showAttendanceApprovalFilterDialog({
  required BuildContext context,
  int? selectedType,
  int? selectedSiteStatus,
  int? selectedCompanyStatus,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);
  final statusValues = AttendanceApprovalStatusHelper.filterValues;
  final siteStatusValues = AttendanceApprovalStatusHelper.siteFilterValues;
  final typeValues = <int?>[null, 1, 2];

  int? tempType = selectedType;
  int? tempSiteStatus = selectedSiteStatus;
  int? tempCompanyStatus = selectedCompanyStatus;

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
            subtitle: l10n.attendanceApproval,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'type': tempType,
                'siteStatus': tempSiteStatus,
                'companyStatus': tempCompanyStatus,
                'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                'toDate': CommonDateFilterField.toApiDate(toDateController.text),
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.requestType,
                  child: CustomDropDown<int?>(
                    items: typeValues,
                    value: tempType,
                    itemModel: (val) => val == null ? l10n.all : AttendanceApprovalTypeHelper.label(val),
                    onChanged: (value) {
                      setState(() {
                        tempType = value;
                      });
                    },
                    hintText: l10n.selectRequestType,
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.siteStatus,
                  child: CustomDropDown<int?>(
                    items: siteStatusValues,
                    value: tempSiteStatus,
                    itemModel: (val) => val == null ? l10n.all : AttendanceApprovalStatusHelper.label(val),
                    onChanged: (value) {
                      setState(() {
                        tempSiteStatus = value;
                      });
                    },
                    hintText: l10n.selectStatus,
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.companyStatus,
                  child: CustomDropDown<int?>(
                    items: statusValues,
                    value: tempCompanyStatus,
                    itemModel: (val) => val == null ? l10n.all : AttendanceApprovalStatusHelper.label(val),
                    onChanged: (value) {
                      setState(() {
                        tempCompanyStatus = value;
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
