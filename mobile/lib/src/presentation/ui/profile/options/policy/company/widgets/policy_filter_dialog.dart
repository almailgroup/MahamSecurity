import 'package:flutter/material.dart';

import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

/// Visible-To target type values:
///   null = All, 3 = Company, 6 = Site Management, 8 = Site Supervisor, 5 = Employee
typedef PolicyFilterResult = Map<String, dynamic>;

Future<PolicyFilterResult?> showPolicyFilterDialog({
  required BuildContext context,
  int? selectedTargetType,
  int? selectedStatus,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;

  int? tempTargetType = selectedTargetType;
  int? tempStatus = selectedStatus;

  return showModalBottomSheet<PolicyFilterResult?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          final targetTypeValues = <int?>[null, 3, 6, 8, 5];
          final statusValues = <int?>[null, 1, 0];

          String targetTypeLabel(int? val) {
            switch (val) {
              case 3:
                return l10n.company;
              case 6:
                return l10n.sitesManagement;
              case 8:
                return l10n.siteSupervisor;
              case 5:
                return l10n.employee;
              default:
                return l10n.all;
            }
          }

          String statusLabel(int? val) {
            switch (val) {
              case 1:  return l10n.active;
              case 0:  return l10n.inActive;
              default: return l10n.all;
            }
          }

          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: '${l10n.policy} ${l10n.filter}',
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'targetType': tempTargetType,
                'status': tempStatus,
              });
            },
            child: Column(
              mainAxisSize: MainAxisSize.min,
              spacing: Spacing.medium,
              children: [
                InputFieldDecoration(
                  labelText: l10n.visibleTo,
                  child: CustomDropDown<int?>(
                    items: targetTypeValues,
                    value: tempTargetType,
                    itemModel: targetTypeLabel,
                    hintText: l10n.selectVisibleTo,
                    onChanged: (value) {
                      setState(() {
                        tempTargetType = value;
                      });
                    },
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.status,
                  child: CustomDropDown<int?>(
                    items: statusValues,
                    value: tempStatus,
                    itemModel: statusLabel,
                    hintText: l10n.selectStatus,
                    onChanged: (value) {
                      setState(() {
                        tempStatus = value;
                      });
                    },
                  ),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
