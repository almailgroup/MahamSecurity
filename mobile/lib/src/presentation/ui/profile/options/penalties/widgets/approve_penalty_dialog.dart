import 'package:flutter/material.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/input_formatters.dart';
import 'package:security_saas/src/utils/validator.dart';

Future<num?> showApprovePenaltyDialog({required BuildContext context, required num initialAmount}) {
  return showDialog<num?>(
    context: context,
    builder: (context) => _ApprovePenaltyDialog(initialAmount: initialAmount),
  );
}

class _ApprovePenaltyDialog extends StatefulWidget {
  const _ApprovePenaltyDialog({required this.initialAmount});

  final num initialAmount;

  @override
  State<_ApprovePenaltyDialog> createState() => _ApprovePenaltyDialogState();
}

class _ApprovePenaltyDialogState extends State<_ApprovePenaltyDialog> {
  late final TextEditingController _amountController;
  final _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    _amountController = TextEditingController(text: widget.initialAmount.toString());
  }

  @override
  void dispose() {
    _amountController.dispose();
    super.dispose();
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final amount = num.tryParse(_amountController.text.trim());
    if (amount == null) return;
    Navigator.of(context).pop(amount);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return CustomAlertDialog(
      title: l10n.approve,
      descriptionWidget: Form(
        key: _formKey,
        child: Padding(
          padding: const EdgeInsets.only(top: Spacing.small),
          child: InputFieldDecoration(
            labelText: l10n.penaltyCompanyApprovedAmount,
            child: CommonTextField(
              controller: _amountController,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: [DecimalTextInputFormatter(decimalRange: 2)],
              validator: (value) {
                final trimmed = value?.trim() ?? '';
                if (trimmed.isEmpty) return l10n.required;
                if (!isOnlyDigit(trimmed.replaceAll('.', ''))) return l10n.penaltyEnterValidAmount;
                final amount = num.tryParse(trimmed);
                if (amount == null) return l10n.penaltyEnterValidAmount;
                if (amount <= 0 || amount > 99999.99) return 'Amount must be between 0 and 99999.99';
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
