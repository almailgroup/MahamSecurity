import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_event.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/google_auth_form.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

/// Returns [true] when returning from the guard change-password screen after a successful update.
Future<bool> presentGuardPasswordChangeFlow(
  BuildContext context, {
  required String userId,
  required String userName,
}) async {
  final google2faEnabled = context.read<UserProfileBloc>().state.data?.google2faStatus == 1;

  if (!google2faEnabled) {
    final proceed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        final l10n = dialogContext.localizations;
        return CustomAlertDialog(
          title: l10n.twoFactorAuthentication,
          description: l10n.employeeChangePasswordRequires2faMessage,
          action: Row(
            spacing: Spacing.small,
            children: [
              Expanded(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(false),
                  style: ElevatedButtonSecondaryStyle(dialogContext),
                  child: Text(l10n.cancel),
                ),
              ),
              Expanded(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(true),
                  style: ElevatedButtonPrimaryStyle(dialogContext),
                  child: Text(l10n.continueLabel, textAlign: TextAlign.center),
                ),
              ),
            ],
          ),
        );
      },
    );
    if (proceed != true || !context.mounted) return false;

    await context.push('${context.currentPath}/2fa-status');
    if (!context.mounted) return false;
    context.read<UserProfileBloc>().add(const FetchUserProfile());
    return false;
  }

  final otp = await showDialog<String>(
    context: context,
    barrierDismissible: false,
    builder: (_) => const _GuardGoogle2faVerifyDialog(),
  );

  if (otp == null || otp.isEmpty || !context.mounted) return false;

  final loadingHandler = LoadingDialogHandler(context: context);
  try {
    loadingHandler.handleLoading(true);
    await RepositoryProvider.of<UserRepository>(context).verifyGoogleTwoFactorOtp(otp: otp);
    loadingHandler.handleLoading(false);

    if (!context.mounted) return false;
    final changed = await context.push<bool>(
      '${context.currentPath}/change-password',
      extra: {'userId': userId, 'userName': userName},
    );
    return changed == true;
  } catch (error) {
    loadingHandler.handleLoading(false);
    if (context.mounted) {
      showErrorMessage(context: context, content: error.toString());
    }
    return false;
  }
}

class _GuardGoogle2faVerifyDialog extends StatefulWidget {
  const _GuardGoogle2faVerifyDialog();

  @override
  State<_GuardGoogle2faVerifyDialog> createState() => _GuardGoogle2faVerifyDialogState();
}

class _GuardGoogle2faVerifyDialogState extends State<_GuardGoogle2faVerifyDialog> {
  late final GoogleAuthFormController _controller;
  final GlobalKey<FormState> _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    _controller = GoogleAuthFormController();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return CustomAlertDialog(
      title: l10n.verifyIdentityForEmployeePasswordTitle,
      descriptionWidget: Padding(
        padding: const EdgeInsets.only(top: Spacing.small),
        child: Form(
          key: _formKey,
          child: GoogleAuthForm(controller: _controller),
        ),
      ),
      action: Row(
        spacing: Spacing.small,
        children: [
          Flexible(
            child: ElevatedButton(
              onPressed: () => context.pop(),
              style: ElevatedButtonSecondaryStyle(context),
              child: Text(l10n.cancel),
            ),
          ),
          Flexible(
            child: ValueListenableBuilder<bool>(
              valueListenable: _controller.isFormValid,
              builder: (context, isValid, _) {
                return ElevatedButton(
                  onPressed: !isValid
                      ? null
                      : () {
                          if (_formKey.currentState?.validate() != true) return;
                          context.pop(_controller.verificationCode);
                        },
                  style: ElevatedButtonPrimaryStyle(context),
                  child: Text(l10n.verify),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
