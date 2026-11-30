import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/auth_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/auth/otp_verification/widgets/otp_widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/change_credential/logic/change_credential_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/change_credential/logic/change_credential_state.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'change_credential_args.dart';

// ─── Result ──────────────────────────────────────────────────────────────────

/// Returned when the change-credential flow completes successfully.
/// Passed back to `EditProfileView` via `context.push(…)` result.
class ChangeCredentialResult {
  const ChangeCredentialResult({required this.credentialType, required this.verifiedToken, required this.newValue});

  /// 1 = Mobile, 2 = Email
  final int credentialType;

  /// The token from the final verify-otp call (verifyType=3). Used as
  /// `emailToken` / `mobileToken` in update-personal-profile.
  final String verifiedToken;

  /// The new email address or mobile number the user entered.
  final String newValue;

  bool get isMobile => credentialType == 1;
}

// ─── Screen ──────────────────────────────────────────────────────────────────

/// Entry point for the change-email / change-mobile flow.
///
/// Steps:
/// 1. Verify OTP sent to the OLD credential (verifyType = 2)
/// 2. Enter the NEW email / mobile value
/// 3. Verify OTP sent to the NEW credential (verifyType = 3)
///
/// On success the screen pops with a [ChangeCredentialResult] that the caller
/// must persist and pass to `update-personal-profile` when saving.
class ChangeCredentialScreen extends StatelessWidget {
  const ChangeCredentialScreen({super.key, required this.args, required this.oldCredToken});

  final ChangeCredentialArgs args;
  final String oldCredToken;

  void _onStatusChanged(BuildContext context, ChangeCredentialState state) {
    if (state.status case ProgressStatusSuccess<void>()) {
      final cubitState = context.read<ChangeCredentialCubit>().state;
      final result = ChangeCredentialResult(
        credentialType: cubitState.credentialType,
        verifiedToken: cubitState.verifiedToken ?? '',
        newValue: cubitState.newValue,
      );
      onOtpVerified(context, onTap: () => context.navigator.pop(result));
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => ChangeCredentialCubit(
        authRepository: RepositoryProvider.of<AuthRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        credentialType: args.credentialType,
        oldCredToken: oldCredToken,
      ),
      child: BlocListener<ChangeCredentialCubit, ChangeCredentialState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _ChangeCredentialView(),
      ),
    );
  }
}

// ─── Main view ───────────────────────────────────────────────────────────────

class _ChangeCredentialView extends StatelessWidget {
  const _ChangeCredentialView();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<ChangeCredentialCubit, ChangeCredentialState>(
      buildWhen: (prev, curr) => prev.step != curr.step,
      builder: (context, state) {
        return switch (state.step) {
          ChangeCredentialStep.verifyOld => const _VerifyOldOtpStep(),
          ChangeCredentialStep.enterNew => const _EnterNewValueStep(),
          ChangeCredentialStep.verifyNew => const _VerifyNewOtpStep(),
        };
      },
    );
  }
}

// ─── Step 1: Verify old-credential OTP ───────────────────────────────────────

class _VerifyOldOtpStep extends StatefulWidget {
  const _VerifyOldOtpStep();

  @override
  State<_VerifyOldOtpStep> createState() => _VerifyOldOtpStepState();
}

class _VerifyOldOtpStepState extends State<_VerifyOldOtpStep> {
  late final TextEditingController _otpController;

  @override
  void initState() {
    super.initState();
    _otpController = TextEditingController();
  }

  @override
  void dispose() {
    _otpController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<ChangeCredentialCubit>();
    final isMobile = context.select<ChangeCredentialCubit, bool>((c) => c.state.isMobile);

    return Scaffold(
      appBar: CustomAppBar(color: context.colorScheme.surface),
      bottomNavigationBar: BottomPersistenceBar(
        constraints: LayoutConstraints.compat,
        children: [
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: _otpController,
            builder: (_, value, _) => ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: value.text.length < 4 ? null : () => cubit.verifyOldCredentialOtp(context),
              child: Text(l10n.verify),
            ),
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: CustomScrollView(
          slivers: [
            SliverSafeArea(
              top: false,
              minimum: const EdgeInsets.all(Spacing.large),
              sliver: SliverToBoxAdapter(
                child: Column(
                  children: [
                    SizedBox(height: 240, child: LottieBuilder.asset(LottieFiles.otpVerification, width: 240)),
                    const Gap(Spacing.large),
                    Column(
                      spacing: Spacing.xxxLarge,
                      children: [
                        Column(
                          children: [
                            Text(l10n.otpVerificationScreenTitle, style: context.textTheme.headlineMedium),
                            const Gap(Spacing.small),
                            Text(
                              isMobile
                                  ? l10n.otpVerificationScreenDescriptionMobile
                                  : l10n.otpVerificationScreenDescriptionEmail,
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.onSurfaceVariant,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                        OtpInputField(controller: _otpController, autofocus: true, onChanged: cubit.onOtpChanged),
                        _ResendSection(onResend: cubit.resendOldCredOtp),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ─── Step 2: Enter new email / mobile ────────────────────────────────────────

class _EnterNewValueStep extends StatefulWidget {
  const _EnterNewValueStep();

  @override
  State<_EnterNewValueStep> createState() => _EnterNewValueStepState();
}

class _EnterNewValueStepState extends State<_EnterNewValueStep> {
  late final MobileNumberController _mobileController;
  late final TextEditingController _emailController;
  bool _isValid = false;

  @override
  void initState() {
    super.initState();
    _mobileController = MobileNumberController();
    _emailController = TextEditingController();
    _mobileController.addListener(_validate);
    _emailController.addListener(_validate);
  }

  void _validate() {
    final cubit = context.read<ChangeCredentialCubit>();
    final isMobile = cubit.state.isMobile;
    final raw = isMobile ? _mobileController.controller.text.trim() : _emailController.text.trim();
    final valid = raw.isNotEmpty && (isMobile ? raw.length >= 7 : raw.contains('@'));
    if (valid != _isValid) setState(() => _isValid = valid);

    final fullValue = isMobile
        ? '+${_mobileController.countryCode} ${_mobileController.controller.text.trim()}'
        : _emailController.text.trim();
    cubit.onNewValueChanged(fullValue);
  }

  @override
  void dispose() {
    _mobileController.removeListener(_validate);
    _emailController.removeListener(_validate);
    _mobileController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<ChangeCredentialCubit>();
    final isMobile = cubit.state.isMobile;

    return Scaffold(
      appBar: CustomAppBar(title: isMobile ? l10n.mobileNumber : l10n.emailAddress, color: context.colorScheme.surface),
      bottomNavigationBar: BottomPersistenceBar(
        constraints: LayoutConstraints.compat,
        children: [
          ElevatedButton(
            style: ElevatedButtonPrimaryStyle(context),
            onPressed: _isValid ? cubit.submitNewCredential : null,
            child: Text(l10n.continueButtonLabel),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isMobile ? l10n.pleaseEnterYourMobileNumberYouWillReceiveA6digit : l10n.pleaseEnterEmailAddress,
              style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurfaceVariant),
            ),
            const Gap(Spacing.xxxLarge),
            if (isMobile)
              MobileNumberField(
                controller: _mobileController,
                label: l10n.mobileNumber,
                hintText: l10n.pleaseEnterMobileNumber,
                isMobileField: true,
                keyboardType: TextInputType.number,
                onChanged: (_) => _validate(),
                inputFormatter: [FilteringTextInputFormatter.digitsOnly],
              )
            else
              CommonTextField(
                controller: _emailController,
                inputFieldLabel: l10n.emailAddress,
                hintText: l10n.enterYourEmailAddress,
                keyboardType: TextInputType.emailAddress,
                onChanged: (_) => _validate(),
              ),
          ],
        ),
      ),
    );
  }
}

// ─── Step 3: Verify new-credential OTP ───────────────────────────────────────

class _VerifyNewOtpStep extends StatefulWidget {
  const _VerifyNewOtpStep();

  @override
  State<_VerifyNewOtpStep> createState() => _VerifyNewOtpStepState();
}

class _VerifyNewOtpStepState extends State<_VerifyNewOtpStep> {
  late final TextEditingController _otpController;

  @override
  void initState() {
    super.initState();
    _otpController = TextEditingController();
  }

  @override
  void dispose() {
    _otpController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<ChangeCredentialCubit>();
    final isMobile = context.select<ChangeCredentialCubit, bool>((c) => c.state.isMobile);
    final newValue = context.select<ChangeCredentialCubit, String>((c) => c.state.newValue);

    return Scaffold(
      appBar: CustomAppBar(color: context.colorScheme.surface),
      bottomNavigationBar: BottomPersistenceBar(
        constraints: LayoutConstraints.compat,
        children: [
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: _otpController,
            builder: (_, value, _) => ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: value.text.length < 4 ? null : () => cubit.verifyNewCredentialOtp(context),
              child: Text(l10n.verify),
            ),
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: CustomScrollView(
          slivers: [
            SliverSafeArea(
              top: false,
              minimum: const EdgeInsets.all(Spacing.large),
              sliver: SliverToBoxAdapter(
                child: Column(
                  children: [
                    SizedBox(height: 240, child: LottieBuilder.asset(LottieFiles.otpVerification, width: 240)),
                    const Gap(Spacing.large),
                    Column(
                      spacing: Spacing.xxxLarge,
                      children: [
                        Column(
                          children: [
                            Text(l10n.otpVerificationScreenTitle, style: context.textTheme.headlineMedium),
                            const Gap(Spacing.small),
                            Text.rich(
                              TextSpan(
                                text: isMobile
                                    ? l10n.otpVerificationScreenDescriptionMobile
                                    : l10n.otpVerificationScreenDescriptionEmail,
                                children: [
                                  const TextSpan(text: ' '),
                                  TextSpan(
                                    text: newValue,
                                    style: TextStyle(fontWeight: FontWeight.w600, color: context.colorScheme.primary),
                                  ),
                                ],
                              ),
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.onSurfaceVariant,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                        OtpInputField(controller: _otpController, autofocus: true, onChanged: cubit.onOtpChanged),
                        _ResendSection(onResend: cubit.resendNewCredOtp),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ─── Shared resend timer ──────────────────────────────────────────────────────

class _ResendSection extends StatelessWidget {
  const _ResendSection({required this.onResend});

  final VoidCallback onResend;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocSelector<ChangeCredentialCubit, ChangeCredentialState, Duration>(
      selector: (state) => state.remainingDuration,
      builder: (context, remaining) {
        return Center(
          child: LinkText(
            textAlign: TextAlign.center,
            spans: [
              TextSpan(
                text: l10n.didntReceivedCode,
                style: TextStyle(color: context.colorScheme.onSurface),
              ),
              if (remaining > Duration.zero) ...[
                const TextSpan(text: ' '),
                TextSpan(
                  text: l10n.resendIn,
                  style: TextStyle(color: context.colorScheme.onSurface),
                ),
                TextSpan(
                  text: l10n.resendTimer(remaining.inSeconds.toString().padLeft(2, '0')),
                  style: TextStyle(fontWeight: FontWeight.w600, color: context.colorScheme.primary),
                ),
              ] else ...[
                LinkTextSpan(
                  text: ' ${l10n.resendCodeLink}',
                  onPressed: onResend,
                  style: TextStyle(color: context.colorScheme.onSurface),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}
