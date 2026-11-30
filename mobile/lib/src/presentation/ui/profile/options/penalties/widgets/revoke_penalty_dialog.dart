import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/helpers/attendance_approval_action_ui_helper.dart';

class RevokePenaltyResult {
  const RevokePenaltyResult({
    required this.revokeReason,
    this.attendanceAction,
  });

  final String revokeReason;

  /// `approve` or `keep_previous`.
  final String? attendanceAction;
}

Future<RevokePenaltyResult?> showRevokePenaltyDialog({
  required BuildContext context,
  bool requireAttendanceAction = false,
  /// Null keeps both attendance choices. False means there is no previous
  /// day-final action, so only "approve this attendance" is offered.
  bool? previousActionExists,
  String? previousActionLabel,
  int? previousRejectionActionType,
  num? previousPenaltyAmount,
}) {
  return showDialog<RevokePenaltyResult?>(
    context: context,
    builder: (context) => _RevokePenaltyDialog(
      requireAttendanceAction: requireAttendanceAction,
      previousActionExists: previousActionExists,
      previousActionLabel: previousActionLabel,
      previousRejectionActionType: previousRejectionActionType,
      previousPenaltyAmount: previousPenaltyAmount,
    ),
  );
}

class _RevokePenaltyDialog extends StatefulWidget {
  const _RevokePenaltyDialog({
    required this.requireAttendanceAction,
    this.previousActionExists,
    this.previousActionLabel,
    this.previousRejectionActionType,
    this.previousPenaltyAmount,
  });

  final bool requireAttendanceAction;
  final bool? previousActionExists;
  final String? previousActionLabel;
  final int? previousRejectionActionType;
  final num? previousPenaltyAmount;

  @override
  State<_RevokePenaltyDialog> createState() => _RevokePenaltyDialogState();
}

class _RevokePenaltyDialogState extends State<_RevokePenaltyDialog> {
  static final _letterPattern = RegExp(r'[A-Za-z]');

  late final TextEditingController _reasonController;
  final _formKey = GlobalKey<FormState>();
  String? _attendanceAction;
  String? _attendanceError;

  bool get _approveOnly => widget.requireAttendanceAction && widget.previousActionExists == false;

  bool get _showKeepPrevious => widget.requireAttendanceAction && widget.previousActionExists != false;

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
    if (_approveOnly) _attendanceAction = 'approve';
  }

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  String _resolvedPreviousLabel(BuildContext context) {
    if (widget.previousRejectionActionType != null) {
      return AttendanceApprovalActionUiHelper.formatRejectionActionLabel(
        context,
        widget.previousRejectionActionType,
        widget.previousPenaltyAmount,
      );
    }
    final label = widget.previousActionLabel?.trim();
    if (label != null && label.isNotEmpty) {
      return AttendanceApprovalActionUiHelper.translateLegacyApprovalActionLabel(context, label);
    }
    return '';
  }

  void _submit() {
    final reasonValid = _formKey.currentState?.validate() ?? false;
    var attendanceValid = true;
    if (widget.requireAttendanceAction && (_attendanceAction == null || _attendanceAction!.isEmpty)) {
      attendanceValid = false;
      setState(() => _attendanceError = context.localizations.attendanceActionRequired);
    } else if (_attendanceError != null) {
      setState(() => _attendanceError = null);
    }
    if (!reasonValid || !attendanceValid) return;

    Navigator.of(context).pop(
      RevokePenaltyResult(
        revokeReason: _reasonController.text.trim(),
        attendanceAction: widget.requireAttendanceAction ? _attendanceAction : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final previousLabel = _resolvedPreviousLabel(context);

    return CustomAlertDialog(
      title: l10n.revokePenalty,
      descriptionWidget: Form(
        key: _formKey,
        child: Padding(
          padding: const EdgeInsets.only(top: Spacing.small),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                l10n.revokePenaltyConfirm,
                style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
              ),
              if (widget.requireAttendanceAction) ...[
                const Gap(Spacing.medium),
                Text(
                  '${_approveOnly ? l10n.attendanceApproveOnlyQuestion : l10n.attendanceFollowupQuestion} *',
                  style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
                const Gap(Spacing.xSmall),
                RadioGroup<String>(
                  groupValue: _attendanceAction,
                  onChanged: (value) {
                    if (value == null) return;
                    setState(() {
                      _attendanceAction = value;
                      _attendanceError = null;
                    });
                  },
                  child: Column(
                    children: [
                      RadioListTile<String>(
                        contentPadding: EdgeInsets.zero,
                        dense: true,
                        visualDensity: VisualDensity.compact,
                        value: 'approve',
                        title: Text(l10n.approveThisAttendance, style: textTheme.bodyMedium),
                      ),
                      if (_showKeepPrevious)
                        RadioListTile<String>(
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          visualDensity: VisualDensity.compact,
                          value: 'keep_previous',
                          title: Text(
                            previousLabel.isEmpty
                                ? l10n.keepPreviousAttendanceAction
                                : l10n.keepPreviousAttendanceActionNamed(previousLabel),
                            style: textTheme.bodyMedium,
                          ),
                        ),
                    ],
                  ),
                ),
                if (_attendanceError != null)
                  Padding(
                    padding: const EdgeInsets.only(top: Spacing.xSmall),
                    child: Text(
                      _attendanceError!,
                      style: textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                    ),
                  ),
              ],
              const Gap(Spacing.medium),
              InputFieldDecoration(
                labelText: '${l10n.revokeReason} *',
                child: CommonTextField(
                  controller: _reasonController,
                  keyboardType: TextInputType.multiline,
                  hintText: l10n.enterRevokeReason,
                  maxLines: 4,
                  textInputAction: TextInputAction.newline,
                  validator: (value) {
                    final trimmed = value?.trim() ?? '';
                    if (trimmed.isEmpty) return l10n.revokeReasonRequired;
                    if (!_letterPattern.hasMatch(trimmed)) return l10n.revokeReasonInvalid;
                    return null;
                  },
                ),
              ),
            ],
          ),
        ),
      ),
      action: Row(
        spacing: Spacing.small,
        children: [
          Flexible(
            child: ElevatedButton(
              onPressed: () => Navigator.of(context).pop(),
              style: ElevatedButtonSecondaryStyle(context),
              child: Text(l10n.cancel),
            ),
          ),
          Flexible(
            child: ElevatedButton(
              onPressed: _submit,
              style: ElevatedButtonPrimaryStyle(context),
              child: Text(l10n.revoke),
            ),
          ),
        ],
      ),
    );
  }
}
