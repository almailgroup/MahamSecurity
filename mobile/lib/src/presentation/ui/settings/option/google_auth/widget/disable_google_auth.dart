import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_alert_dialog.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/google_auth_form.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class DisableGoogleAuthModal extends StatelessWidget {
  const DisableGoogleAuthModal({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (context) => GoogleAuthBloc(
            const GoogleAuthInitialState(),
            userRepository: RepositoryProvider.of<UserRepository>(context),
            loadingHandler: LoadingDialogHandler(context: context),
            localStorageService: DependencyHelper.instance.get(),
          ),
        ),
      ],
      child: BlocListener<GoogleAuthBloc, GoogleAuthState>(
        listenWhen: (previous, current) => current is GoogleAuthDisableSuccessState,
        listener: (context, state) async {
          UserData? userInfo = context.read<UserProfileBloc>().state.data;
          if (userInfo != null) {
            userInfo = userInfo.copyWith(google2faStatus: 2, google2faSecret: '');
            context.read<UserProfileBloc>().add(UserProfileUpdated(userInfo));
          }
          context.navigator.pop();
        },
        child: const _DisableGoogleAuthModalContent(),
      ),
    );
  }
}

class _DisableGoogleAuthModalContent extends StatefulWidget {
  const _DisableGoogleAuthModalContent();

  @override
  State<_DisableGoogleAuthModalContent> createState() => _DisableGoogleAuthModalContentState();
}

class _DisableGoogleAuthModalContentState extends State<_DisableGoogleAuthModalContent> {
  final GoogleAuthFormController _authFormController = GoogleAuthFormController();
  final ValueNotifier<int> _currentStepNotifier = ValueNotifier(1);
  final GlobalKey<FormState> _formKey = GlobalKey();

  @override
  void dispose() {
    _authFormController.dispose();
    _currentStepNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Dialog(
      clipBehavior: Clip.antiAlias,
      insetPadding: const EdgeInsets.all(Spacing.normal),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          DialogHeader(title: Text(l10n.disable2faAuthentication)),
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    GoogleAuthForm(controller: _authFormController),
                    const Gap(Spacing.normal),
                    BlocBuilder<GoogleAuthBloc, GoogleAuthState>(
                      buildWhen: (previous, current) =>
                          current is GoogleAuthLoadingState || previous is GoogleAuthLoadingState,
                      builder: (context, authState) {
                        final isSubmitting = authState is GoogleAuthLoadingState;
                        return ValueListenableBuilder<bool>(
                          valueListenable: _authFormController.isFormValid,
                          builder: (context, isValid, _) {
                            return ElevatedButton(
                              onPressed: isValid && !isSubmitting
                                  ? () {
                                      if (_formKey.currentState?.validate() != true) return;
                                      context.read<GoogleAuthBloc>().add(
                                        GoogleAuthDisableRequestSubmitted(
                                          verificationCode: _authFormController.verificationCode,
                                        ),
                                      );
                                    }
                                  : null,
                              style: ElevatedButtonErrorStyle(context),
                              child: Text(l10n.disable),
                            );
                          },
                        );
                      },
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
