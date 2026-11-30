import 'package:flutter/material.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Future<String?> showRejectPenaltyDialog({required BuildContext context}) {
  return showDialog<String?>(
    context: context,
    builder: (context) => const _RejectPenaltyDialog(),
  );
}

class _RejectPenaltyDialog extends StatefulWidget {
  const _RejectPenaltyDialog();

  @override
  State<_RejectPenaltyDialog> createState() => _RejectPenaltyDialogState();
}

class _RejectPenaltyDialogState extends State<_RejectPenaltyDialog> {
  late final TextEditingController _reasonController;
  final _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
  }

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    Navigator.of(context).pop(_reasonController.text.trim());
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return CustomAlertDialog(
      title: l10n.reject,
      descriptionWidget: Form(
        key: _formKey,
        child: Padding(
          padding: const EdgeInsets.only(top: Spacing.small),
          child: InputFieldDecoration(
            labelText: l10n.rejectReason,
            child: CommonTextField(
              controller: _reasonController,
              keyboardType: TextInputType.multiline,
              hintText: l10n.enterRejectReason,
              maxLines: 4,
              textInputAction: TextInputAction.newline,
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return l10n.rejectionReasonEmptyError;
                }
                return null;
              },
            ),
          ),
        ),
      ),
      action: ElevatedButton(
        onPressed: _submit,
        style: ElevatedButtonPrimaryStyle(context),
        child: Text(l10n.yesLabel),
      ),
    );
  }
}
