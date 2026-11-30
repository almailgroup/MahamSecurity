import 'dart:io';

import 'package:animations/animations.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/copy_to_clipboard_button.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/google_auth_form.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/qr_code_widget.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/qr_skeleton_widget.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:url_launcher/url_launcher_string.dart';

class EnableGoogleAuth extends StatelessWidget {
  const EnableGoogleAuth({super.key, required this.step, required this.controller});

  final int step;
  final GoogleAuthFormController controller;

  @override
  Widget build(BuildContext context) {
    final Widget child = switch (step) {
      1 => const _GoogleAuthStep1(),
      2 => const _GoogleAuthStep2(),
      3 => const _GoogleAuthStep3(),
      4 => _GoogleAuthStep4(controller: controller),
      _ => const SizedBox.shrink(),
    };

    return PageTransitionSwitcher(
      transitionBuilder: (child, primaryAnimation, secondaryAnimation) => SharedAxisTransition(
        animation: primaryAnimation,
        secondaryAnimation: secondaryAnimation,
        transitionType: SharedAxisTransitionType.vertical,
        fillColor: Colors.transparent,
        child: SizedBox.expand(child: child),
      ),
      child: child,
    );
  }
}

mixin _DownloadAuthenticatorAppMixin {
  void openPlayStore() {
    launchUrlString(AppConstants.googleAuthenticatorPlayStore, mode: LaunchMode.externalApplication);
  }

  void openAppStore() {
    launchUrlString(AppConstants.googleAuthenticatorAppStore, mode: LaunchMode.externalApplication);
  }
}

class _GoogleAuthStep1 extends StatelessWidget with _DownloadAuthenticatorAppMixin {
  const _GoogleAuthStep1();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Spacing.normal),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const SvgImageFromAsset(VectorImages.googleAuthentication, width: 200, height: 200),
            const Gap(Spacing.normal),
            Text(l10n.downloadAndInstallTheGoogleAuthenticatorApp, textAlign: TextAlign.center),
            const Gap(Spacing.normal),
            Wrap(
              alignment: WrapAlignment.center,
              runAlignment: WrapAlignment.center,
              spacing: Spacing.normal,
              runSpacing: Spacing.normal,
              children: [
                if (Platform.isAndroid) ...[
                  _StoreButton(onPressed: openPlayStore, vector: VectorImages.playStore),
                ] else if (Platform.isIOS) ...[
                  _StoreButton(onPressed: openAppStore, vector: VectorImages.appStore),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _StoreButton extends StatelessWidget {
  const _StoreButton({required this.vector, required this.onPressed});

  final String vector;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      style: FilledButton.styleFrom(
        shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
        foregroundColor: Colors.white,
        backgroundColor: Colors.black,
        minimumSize: const Size(160, 48),
        padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
      ),
      onPressed: onPressed,
      child: SvgImageFromAsset(vector, height: 40),
    );
  }
}

class _GoogleAuthStep2 extends StatelessWidget with _DownloadAuthenticatorAppMixin {
  const _GoogleAuthStep2();

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final l10n = context.localizations;

    // Drive skeleton from the dedicated QR loading state — the only
    // authoritative signal that the regenerate API call is in-flight.
    final isLoading = context.select<GoogleAuthBloc, bool>((bloc) => bloc.state is GoogleAuthQrLoadingState);

    final user = context.select<UserProfileBloc, UserData?>((b) => b.state.data);
    final secret = user?.google2faSecret ?? '';

    final uri = Uri(
      scheme: 'otpauth',
      host: 'totp',
      path: '${l10n.appName}: ${user?.email ?? ''}',
      queryParameters: {'secret': secret.isEmpty ? 'placeholder' : secret, 'issuer': l10n.appName},
    );

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Spacing.normal),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // ── Title row (skeletonized when loading) ──────────────────────
            Text(
              l10n.scanThisQrCodeInTheGoogleAuthenticatorApp,
              style: theme.textTheme.bodyLarge,
              textAlign: TextAlign.center,
            ),

            // ── QR area: custom pixel-shimmer skeleton ↔ real QR ──────────
            Padding(
              padding: const EdgeInsets.all(Spacing.normal),
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 450),
                transitionBuilder: (child, animation) => FadeTransition(opacity: animation, child: child),
                child: isLoading
                    ? const QrSkeletonWidget(key: ValueKey('qr-skeleton'), size: 200)
                    : QrCodeWidget(key: const ValueKey('qr-real'), data: uri.toString(), size: 200),
              ),
            ),

            // ── Subtitle + copy tile (skeletonized when loading) ──────────
            Column(
              children: [
                Text(l10n.ifYouAreUnableToScanTheQrCodePlease, textAlign: TextAlign.center),
                const Gap(Spacing.normal),
                const _AuthCodeField(),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _GoogleAuthStep3 extends StatelessWidget {
  const _GoogleAuthStep3();

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final l10n = context.localizations;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Spacing.normal),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              l10n.pleaseSaveThisKeyOnPaperThisKeyWillAllow,
              style: theme.textTheme.bodyLarge,
              textAlign: TextAlign.center,
            ),
            const Gap(Spacing.normal),
            const SvgImageFromAsset(VectorImages.backUpKey, height: 200),
            const Gap(Spacing.normal),
            Text(l10n.resettingYourGoogleAuthenticationRequiresOpeningASupportTicketAnd, textAlign: TextAlign.center),
            const Gap(Spacing.normal),
            const _AuthCodeField(),
          ],
        ),
      ),
    );
  }
}

class _GoogleAuthStep4 extends StatefulWidget {
  const _GoogleAuthStep4({required this.controller});

  final GoogleAuthFormController controller;

  @override
  State<_GoogleAuthStep4> createState() => _GoogleAuthStep4State();
}

class _GoogleAuthStep4State extends State<_GoogleAuthStep4> {
  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: const EdgeInsets.all(Spacing.normal),
      child: GoogleAuthForm(controller: widget.controller),
    );
  }
}

class _AuthCodeField extends StatelessWidget {
  const _AuthCodeField();

  @override
  Widget build(BuildContext context) {
    final authenticationCode = context.select<UserProfileBloc, String>(
      (value) => value.state.data?.google2faSecret ?? '',
    );
    return CopyTextTile(text: authenticationCode);
  }
}
