import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/keyboard_aware_mixin.dart';
import 'package:security_saas/src/utils/constants.dart';

class GoogleAuthFormController extends ChangeNotifier {
  final TextEditingController _verificationCodeController = TextEditingController();

  final ValueNotifier<bool> isFormValid = ValueNotifier(false);

  GoogleAuthFormController() {
    _verificationCodeController.addListener(_validate);
  }

  void _validate() {
    final verificationCodeValid = _verificationCodeController.text.trim().length == AppConstants.validOtpLength;
    final newValue = verificationCodeValid;
    if (isFormValid.value != newValue) {
      isFormValid.value = newValue;
    }
  }

  String get verificationCode => _verificationCodeController.text.trim();

  @override
  void dispose() {
    _verificationCodeController.dispose();
    isFormValid.dispose();
    super.dispose();
  }
}

class GoogleAuthForm extends StatefulWidget {
  const GoogleAuthForm({super.key, required this.controller});

  final GoogleAuthFormController controller;

  @override
  State<GoogleAuthForm> createState() => _GoogleAuthFormState();
}

class _GoogleAuthFormState extends State<GoogleAuthForm> with KeyboardAwareMixin {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Column(
      children: [
        Text(l10n.pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp),
        const Gap(Spacing.large),
        CommonTextField(
          controller: widget.controller._verificationCodeController,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.done,
          autoValidateMode: AutovalidateMode.onUserInteraction,
          inputFormatters: [LengthLimitingTextInputFormatter(6), FilteringTextInputFormatter.digitsOnly],
          validator: (value) {
            value = value?.trim() ?? '';
            if (value.isEmpty) return l10n.pleaseEnterVerificationCode;
            if (value.length < 6) {
              return l10n.pleaseEnterValidVerificationCode;
            }
            return null;
          },
          hintText: l10n.enterVerificationCode,
        ),
      ],
    );
  }
}
