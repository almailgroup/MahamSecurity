import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_request_details_box.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';

class RejectManualEntryDialogResult {
  const RejectManualEntryDialogResult({required this.rejectionReason});

  final String rejectionReason;
}

Future<RejectManualEntryDialogResult?> showRejectManualEntryDialog({
  required BuildContext context,
  required AttendanceApprovalModel item,
  ShiftContext? shiftContext,
}) {
  return showDialog<RejectManualEntryDialogResult?>(
    context: context,
    builder: (context) => _RejectManualEntryDialog(item: item, shiftContext: shiftContext),
  );
}

class _RejectManualEntryDialog extends StatefulWidget {
  const _RejectManualEntryDialog({required this.item, this.shiftContext});

  final AttendanceApprovalModel item;
  final ShiftContext? shiftContext;

  @override
  State<_RejectManualEntryDialog> createState() => _RejectManualEntryDialogState();
}

class _RejectManualEntryDialogState extends State<_RejectManualEntryDialog> {
  late final TextEditingController _reasonController;
  final _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
  }

  @override
  void dispose() {
    final reasonController = _reasonController;
    super.dispose();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      reasonController.dispose();
    });
  }

  void _close([RejectManualEntryDialogResult? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    _close(RejectManualEntryDialogResult(rejectionReason: _reasonController.text.trim()));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final shiftContext = widget.shiftContext;

    return CommonAlertDialog(
      title: l10n.rejectionReason,
      hasCloseButton: true,
      onClose: _close,
      positiveButton: ModalButton(label: l10n.submit, onPressed: _submit),
      positiveButtonColor: colorScheme.error,
      negativeButton: ModalButton(label: l10n.cancel, onPressed: _close),
      customContent: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.all(Spacing.normal),
          child: Form(
            key: _formKey,
            child: Column(
              spacing: Spacing.normal,
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                AttendanceRequestDetailsBox(item: widget.item, shiftContext: shiftContext),
                if (shiftContext != null && shiftContext.displayableExistingActions?.isNotEmpty == true)
                  Padding(
                    padding: const EdgeInsets.only(top: Spacing.normal),
                    child: ManualEntryShiftDetailAccordion(
                      shiftContext: shiftContext,
                      timezone: RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone(),
                      showGuardShiftDetails: false,
                    ),
                  ),

                const CommonDivider(paddingSize: Spacing.none),
                _RequiredFieldLabel(label: l10n.attendanceApprovalEnterRejectionReason),
                CommonTextField(
                  controller: _reasonController,
                  maxLines: 3,
                  hintText: l10n.attendanceApprovalEnterRejectionReason,
                  validator: (value) {
                    if (value == null || value.trim().isEmpty) {
                      return l10n.attendanceApprovalReasonEmptyError;
                    }
                    return null;
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RequiredFieldLabel extends StatelessWidget {
  const _RequiredFieldLabel({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final errorColor = context.colorScheme.error;

    return Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: label,
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold, color: context.colorScheme.onSurface),
          ),
          TextSpan(
            text: ' *',
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold, color: errorColor),
          ),
        ],
      ),
    );
  }
}
