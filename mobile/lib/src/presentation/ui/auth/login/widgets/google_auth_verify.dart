import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/auth/login/logic/login_cubit.dart';
import 'package:security_saas/src/presentation/ui/auth/login/logic/login_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/google_auth_form.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class GoogleAuthVerify extends StatelessWidget {
  GoogleAuthVerify({super.key, required this.emailMobile, required this.password});

  final String password;
  final EmailMobileInput emailMobile;

  final GoogleAuthFormController _authFormController = GoogleAuthFormController();

  final GlobalKey<FormState> _formKey = GlobalKey();

  void _onStatusChanged(BuildContext context, LoginState state) {
    if (state.status case ProgressStatusSuccess<UserData>(result: UserData userData)) {
      context.read<UserProfileBloc>().add(UserLoggedIn(userData));
      context.go('/home');
    } else if (state.status case ProgressStatusFailed<Object>(:final error)) {
      if (error is String) {
        showErrorMessage(context: context, content: error);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocProvider(
      create: (context) {
        return LoginCubit(
          authRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );
      },
      child: BlocListener<LoginCubit, LoginState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: Scaffold(
          appBar: CustomAppBar(title: l10n.twoFactorAuthentication),
          body: SafeArea(
            top: false,
            bottom: false,
            minimum: const EdgeInsets.all(Spacing.xxLarge),
            child: Form(
              key: _formKey,
              child: GoogleAuthForm(controller: _authFormController),
            ),
          ),
          bottomNavigationBar: BottomButtonView(
            child: ValueListenableBuilder<bool>(
              valueListenable: _authFormController.isFormValid,
              builder: (context, isValid, _) {
                return ElevatedButton(
                  onPressed: isValid
                      ? () {
                          if (_formKey.currentState?.validate() != true) return;
                          context.read<LoginCubit>().google2faLoginVerify(
                            otp: _authFormController.verificationCode,
                            emailMobile: emailMobile,
                            password: password,
                          );
                        }
                      : null,
                  style: ElevatedButtonPrimaryStyle(context),
                  child: Text(l10n.verify),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}
