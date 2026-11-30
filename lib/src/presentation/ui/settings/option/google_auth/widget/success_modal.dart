import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class GoogleAuthEnableSuccessModal extends StatelessWidget {
  const GoogleAuthEnableSuccessModal({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return CustomAlertDialog(
      icon: LottieBuilder.asset(LottieFiles.success, fit: BoxFit.cover),
      title: l10n.twoFactorAuthenticatorHasBeenSetUpSuccessfully,
      description: l10n.youHaveSuccessfullyEnabledTwoFactorAuthenticatorForYourAccount,
      action: ElevatedButton(
        onPressed: () => context.pop(),
        style: ElevatedButtonPrimaryStyle(context),
        child: Text(context.localizations.continueLabel),
      ),
    );
  }
}
