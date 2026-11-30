import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_persistent_bar.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/buttons.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/enable_google_auth.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/google_auth_form.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/stepper.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/success_modal.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class GoogleAuthView extends StatelessWidget {
  const GoogleAuthView({super.key});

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
        listener: (context, state) async {
          // QR secret fetched — push fresh UserInfo into UserBloc so the
          // QR widget rebuilds with the real code.
          if (state is GoogleAuthQrSuccessState) {
            context.read<UserProfileBloc>().add(UserProfileUpdated(state.userInfo));
          }

          // 2FA enable success
          if (state is GoogleAuthEnableSuccessState) {
            UserData? userInfo = context.read<UserProfileBloc>().state.data;
            if (userInfo != null) {
              userInfo = userInfo.copyWith(google2faStatus: 1);
              context.read<UserProfileBloc>().add(UserProfileUpdated(userInfo));
            }

            await showDialog<void>(context: context, builder: (context) => const GoogleAuthEnableSuccessModal());
            if (context.mounted) context.navigator.pop();
          }
        },
        child: const _GoogleAuthView(),
      ),
    );
  }
}

class _GoogleAuthView extends StatefulWidget {
  const _GoogleAuthView();

  @override
  State<_GoogleAuthView> createState() => _GoogleAuthViewState();
}

class _GoogleAuthViewState extends State<_GoogleAuthView> {
  final GoogleAuthFormController _authFormController = GoogleAuthFormController();
  final ValueNotifier<int> _currentStepNotifier = ValueNotifier(1);
  final GlobalKey<FormState> _formKey = GlobalKey();

  @override
  void dispose() {
    _authFormController.dispose();
    _currentStepNotifier.dispose();
    super.dispose();
  }

  void _nextStep() {
    final int currentStep = _currentStepNotifier.value;
    if (currentStep < 4) {
      _currentStepNotifier.value = currentStep + 1;
    }

    if (currentStep + 1 == 2) {
      context.read<GoogleAuthBloc>().add(const GoogleAuthRegenerateRequestSubmitted());
    }
  }

  void _previousStep() {
    final int currentStep = _currentStepNotifier.value;
    if (currentStep > 1) {
      _currentStepNotifier.value = currentStep - 1;
    }
  }

  void _jumpToStep(int step) {
    if (step < _currentStepNotifier.value) {
      _currentStepNotifier.value = step;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.enable2faAuthentication),
      body: Column(
        children: [
          Material(
            elevation: 0,
            child: ValueListenableBuilder(
              valueListenable: _currentStepNotifier,
              builder: (context, currentStep, child) {
                return AppStepper(
                  steps: [
                    StepInfo(label: l10n.downloadApp, icon: null),
                    StepInfo(label: l10n.scanQrCode, icon: null),
                    StepInfo(label: l10n.backupKey, icon: null),
                    StepInfo(label: l10n.verify, icon: null),
                  ],
                  currentStep: currentStep,
                  onStepChanged: _jumpToStep,
                );
              },
            ),
          ),
          Expanded(
            child: SafeArea(
              top: false,
              bottom: false,
              minimum: const EdgeInsets.all(Spacing.normal),
              child: Form(
                key: _formKey,
                child: ValueListenableBuilder(
                  valueListenable: _currentStepNotifier,
                  builder: (context, currentStep, child) {
                    return EnableGoogleAuth(controller: _authFormController, step: currentStep);
                  },
                ),
              ),
            ),
          ),
        ],
      ),
      bottomNavigationBar: ValueListenableBuilder(
        valueListenable: _currentStepNotifier,
        builder: (context, currentStep, child) {
          return BlocBuilder<GoogleAuthBloc, GoogleAuthState>(
            buildWhen: (previous, current) =>
                current is GoogleAuthLoadingState ||
                current is GoogleAuthQrLoadingState ||
                previous is GoogleAuthLoadingState ||
                previous is GoogleAuthQrLoadingState,
            builder: (context, authState) {
              return BottomPersistenceBar(
                children: [
                  GoogleAuthButtons(
                    currentStep: currentStep,
                    isSubmitting: authState is GoogleAuthLoadingState || authState is GoogleAuthQrLoadingState,
                    onNextStep: _nextStep,
                    onPreviousStep: _previousStep,
                    onSubmit: () {
                      if (_formKey.currentState?.validate() != true) return;
                      context.read<GoogleAuthBloc>().add(
                        GoogleAuthEnableRequestSubmitted(verificationCode: _authFormController.verificationCode),
                      );
                    },
                  ),
                ],
              );
            },
          );
        },
      ),
    );
  }
}
