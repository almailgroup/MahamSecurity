import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/guard_change_password_cubit.dart';
import 'logic/guard_change_password_state.dart';
import 'widgets/guard_change_password_form.dart';

class GuardChangePasswordView extends StatelessWidget {
  const GuardChangePasswordView({super.key, required this.userName, required this.userId});

  final String userName;
  final String userId;

  Future<void> _onStatusChanged(BuildContext context, GuardChangePasswordState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => const _GuardChangePasswordSuccessModal(),
      );
      if (context.mounted && context.canPop()) {
        context.pop(true);
      }
    } else if (state.status case ProgressStatusFailed<Object>(:final error)) {
      if (error is String) {
        showErrorMessage(context: context, content: error);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardChangePasswordCubit(
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        userId: userId,
      ),
      child: BlocListener<GuardChangePasswordCubit, GuardChangePasswordState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: _GuardChangePasswordView(guardName: userName),
      ),
    );
  }
}

class _GuardChangePasswordView extends StatelessWidget {
  const _GuardChangePasswordView({this.guardName});

  final String? guardName;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final description = guardName?.trim().isNotEmpty == true
        ? localizations.employeeChangePasswordDesc(guardName!.trim())
        : localizations.employeeChangePasswordDescGeneric;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.changePasswordScreenTitle),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            top: false,
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.forms,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(description, style: context.textTheme.bodyMedium),
                      const Gap(Spacing.xLarge),
                      const Form(child: GuardChangePasswordForm()),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _GuardChangePasswordSuccessModal extends StatelessWidget {
  const _GuardChangePasswordSuccessModal();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return CustomAlertDialog(
      icon: LottieBuilder.asset(LottieFiles.password, height: 120, fit: BoxFit.contain, repeat: true),
      title: localizations.changePasswordSuccessTitle,
      description: localizations.changePasswordSuccessDescription,
      action: ElevatedButton(
        style: ElevatedButtonPrimaryStyle(context),
        onPressed: () => context.navigator.pop(),
        child: Text(localizations.continueButtonLabel),
      ),
    );
  }
}
