import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class GoogleAuthButtons extends StatelessWidget {
  const GoogleAuthButtons({
    super.key,
    required this.currentStep,
    required this.onNextStep,
    required this.onPreviousStep,
    required this.onSubmit,
    this.isSubmitting = false,
  });

  final int currentStep;
  final VoidCallback onNextStep;
  final VoidCallback onPreviousStep;
  final VoidCallback onSubmit;
  final bool isSubmitting;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final previousButton = ElevatedButton(
      style: ElevatedButtonSecondaryStyle(context),
      onPressed: onPreviousStep,
      child: Text(l10n.previous),
    );
    final nextButton = ElevatedButton(
      style: ElevatedButtonPrimaryStyle(context),
      onPressed: onNextStep,
      child: Text(l10n.next, style: TextStyle(color: context.colorScheme.onPrimary)),
    );
    final submitButton = ElevatedButton(
      style: ElevatedButtonPrimaryStyle(context),
      onPressed: isSubmitting ? null : onSubmit,
      child: Text(isSubmitting ? l10n.verifying : l10n.submit, style: TextStyle(color: context.colorScheme.onPrimary)),
    );

    if (currentStep == 1) {
      return nextButton;
    }

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Flexible(child: previousButton),
        const Gap(Spacing.normal),
        Flexible(child: (currentStep == 4) ? submitButton : nextButton),
      ],
    );
  }
}
