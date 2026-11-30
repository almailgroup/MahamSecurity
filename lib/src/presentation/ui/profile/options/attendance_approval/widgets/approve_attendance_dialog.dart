import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_request_details_box.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';

Future<bool?> showApproveAttendanceDialog({
  required BuildContext context,
  required AttendanceApprovalModel item,
  ShiftContext? shiftContext,
}) {
  return showDialog<bool?>(
    context: context,
    builder: (context) => _ApproveAttendanceDialog(item: item, shiftContext: shiftContext),
  );
}

class _ApproveAttendanceDialog extends StatefulWidget {
  const _ApproveAttendanceDialog({required this.item, this.shiftContext});

  final AttendanceApprovalModel item;
  final ShiftContext? shiftContext;

  @override
  State<_ApproveAttendanceDialog> createState() => _ApproveAttendanceDialogState();
}

class _ApproveAttendanceDialogState extends State<_ApproveAttendanceDialog> {
  void _close([bool? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  void _approve() {
    _close(true);
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final shiftContext = widget.shiftContext;

    return CommonAlertDialog(
      title: localizations.attendanceApprovalApproveTitle,
      hasCloseButton: true,
      onClose: _close,
      positiveButton: ModalButton(label: localizations.approve, onPressed: _approve),
      positiveButtonColor: AppColors.green,
      negativeButton: ModalButton(label: localizations.cancel, onPressed: _close),
      customContent: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.all(Spacing.normal),
          child: Column(
            spacing: Spacing.normal,
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AttendanceRequestDetailsBox(item: widget.item, shiftContext: shiftContext),
              if (shiftContext != null && shiftContext.displayableExistingActions?.isNotEmpty == true) ...[
                const Gap(Spacing.normal),
                ManualEntryShiftDetailAccordion(
                  shiftContext: shiftContext,
                  timezone: RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone(),
                  showGuardShiftDetails: false,
                  title: localizations.existingActionsFound,
                  descriptionWidget: Container(
                    padding: const EdgeInsets.all(Spacing.small),
                    decoration: BoxDecoration(
                      color: colorScheme.onSurface.applyOpacity(0.04),
                      borderRadius: ShapeBorderRadius.small,
                      border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(Icons.info_outline, size: 16, color: colorScheme.onSurface.applyOpacity(0.7)),
                        const Gap(Spacing.small),
                        Expanded(
                          child: Text(
                            ShiftContextHelper.getWarningMessage(shiftContext),
                            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              const CommonDivider(paddingSize: Spacing.none),
              Center(child: LottieBuilder.asset(LottieFiles.success, fit: BoxFit.cover, height: 100)),
              const Gap(Spacing.small),
              Text(
                'This will record your approval for this attendance request.',
                style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
