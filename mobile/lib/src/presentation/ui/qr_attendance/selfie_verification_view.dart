import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/front_camera_capture_view.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

class SelfieVerificationView extends StatefulWidget {
  const SelfieVerificationView({super.key, this.requiresReason = false, this.allowsUnableReason = false});

  /// After the presence-confirmation warning, the upload must include a reason.
  final bool requiresReason;

  /// Selfie reminder: the guard can submit a reason instead of a selfie.
  final bool allowsUnableReason;

  @override
  State<SelfieVerificationView> createState() => _SelfieVerificationViewState();
}

class _SelfieVerificationViewState extends State<SelfieVerificationView> {
  static const _reasonMinLength = 5;
  static const _reasonMaxLength = 2000;

  final ImagePicker _picker = ImagePicker();
  final _reasonFormKey = GlobalKey<FormState>();
  final TextEditingController _reasonController = TextEditingController();
  XFile? _selfie;
  bool _isSubmitting = false;
  bool _unableNow = false;

  @override
  void initState() {
    super.initState();
    if (widget.requiresReason) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        final l10n = context.localizations;
        showDialog<void>(
          context: context,
          builder: (dialogContext) => CommonAlertDialog(
            title: l10n.selfieReminderWarningTitle,
            content: '${l10n.selfieReminderAttendanceAtRisk}\n\n${l10n.selfieReminderProvideReasonHint}',
            positiveButton: ModalButton(
              label: l10n.submitVerification,
              onPressed: () => Navigator.of(dialogContext).pop(),
            ),
          ),
        );
      });
    }
  }

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  String? _validateReason(String? value) {
    final reason = (value ?? '').trim();
    if (reason.length < _reasonMinLength) {
      return context.localizations.selfieReminderReasonRequired;
    }
    if (reason.length > _reasonMaxLength) {
      return context.localizations.selfieReminderReasonMaxLength;
    }
    return null;
  }

  Future<void> _captureSelfie() async {
    if (kIsWeb) {
      final image = await _picker.pickImage(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front);
      if (image != null && mounted) {
        setState(() => _selfie = image);
      }
      return;
    }

    final delegate = CameraPermissionDelegate(context);
    final granted = await delegate.hasPermission;
    if (!granted) {
      delegate.showPermissionDeniedAlert();
      return;
    }
    if (!mounted) return;

    final image = await Navigator.of(
      context,
    ).push<XFile?>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => const FrontCameraCaptureView()));
    if (image != null && mounted) {
      setState(() => _selfie = image);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final l10n = context.localizations;
    return PopScope(
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) {
          context.read<HomeBloc>().add(const ResetSelfieVerification());
        }
      },
      child: Scaffold(
        appBar: CustomAppBar(title: l10n.selfieVerification),
        body: BlocListener<HomeBloc, HomeState>(
          listenWhen: (previous, current) => previous.status != current.status,
          listener: (context, state) {
            if (state.status case ProgressStatusSuccess<bool>()) {
              showSuccessMessage(
                context: context,
                content: _unableNow ? l10n.selfieReminderReasonSubmitted : l10n.selfieVerificationSubmittedSuccessfully,
              );
              Navigator.of(context).pop();
            } else if (state.status case ProgressStatusFailed<Object>(:final error)) {
              if (mounted) setState(() => _isSubmitting = false);
              if (error is String) {
                showErrorMessage(context: context, content: error);
              }
            } else if (_isSubmitting && state.status is! ProgressStatusProcessing) {
              if (mounted) setState(() => _isSubmitting = false);
            }
          },
          child: SafeArea(
            child: CustomScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              slivers: [
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.normal, Spacing.normal, Spacing.large),
                  sliver: SliverToBoxAdapter(
                    child: Form(
                      key: _reasonFormKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            widget.requiresReason ? l10n.selfieReminderAttendanceAtRisk : l10n.selfieDescription,
                            style: textTheme.bodyMedium,
                          ),
                          if (widget.requiresReason) ...[
                            const Gap(Spacing.small),
                            Text(l10n.selfieReminderProvideReasonHint, style: textTheme.bodySmall),
                            const Gap(Spacing.medium),
                            CommonTextField(
                              controller: _reasonController,
                              maxLines: 3,
                              maxLength: _reasonMaxLength,
                              keyboardType: TextInputType.multiline,
                              textInputAction: TextInputAction.newline,
                              inputFieldLabel: l10n.selfieReminderReasonLabel,
                              hintText: l10n.selfieReminderEnterReason,
                              validator: _validateReason,
                            ),
                          ],
                          if (widget.allowsUnableReason && !widget.requiresReason) ...[
                            const Gap(Spacing.medium),
                            CheckboxListTile(
                              value: _unableNow,
                              contentPadding: EdgeInsets.zero,
                              controlAffinity: ListTileControlAffinity.leading,
                              title: Text(l10n.selfieReminderUnableNow, style: textTheme.titleSmall),
                              subtitle: Text(l10n.selfieReminderProvideReasonHint, style: textTheme.bodySmall),
                              onChanged: _isSubmitting ? null : (value) => setState(() => _unableNow = value ?? false),
                            ),
                            if (_unableNow) ...[
                              const Gap(Spacing.small),
                              CommonTextField(
                                controller: _reasonController,
                                maxLines: 3,
                                maxLength: _reasonMaxLength,
                                keyboardType: TextInputType.multiline,
                                textInputAction: TextInputAction.newline,
                                inputFieldLabel: l10n.selfieReminderReasonLabel,
                                hintText: l10n.selfieReminderEnterReason,
                                validator: _validateReason,
                              ),
                            ],
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
                if (!_unableNow)
                  SliverFillRemaining(
                    hasScrollBody: false,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(Spacing.normal, 0, Spacing.normal, Spacing.normal),
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          GestureDetector(
                            onTap: _captureSelfie,
                            child: DecoratedBox(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: colorScheme.outline),
                              ),
                              child: _selfie == null
                                  ? Column(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        const Icon(Icons.camera_alt_outlined, size: 48),
                                        const Gap(Spacing.small),
                                        Text(l10n.tapToCaptureSelfie, style: textTheme.bodyMedium),
                                      ],
                                    )
                                  : ClipRRect(
                                      borderRadius: BorderRadius.circular(11),
                                      child: SizedBox.expand(child: Image.file(File(_selfie!.path), fit: BoxFit.cover)),
                                    ),
                            ),
                          ),
                          if (_selfie != null)
                            PositionedDirectional(
                              top: Spacing.small,
                              end: Spacing.small,
                              child: Material(
                                color: Colors.black54,
                                shape: const CircleBorder(),
                                clipBehavior: Clip.antiAlias,
                                child: IconButton(
                                  visualDensity: VisualDensity.compact,
                                  tooltip: l10n.cancel,
                                  onPressed: _isSubmitting ? null : () => setState(() => _selfie = null),
                                  icon: const Icon(Icons.close, color: Colors.white, size: 20),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        bottomNavigationBar: BottomButtonView(
          child: BlocSelector<HomeBloc, HomeState, bool>(
            selector: (state) => state.status is ProgressStatusProcessing,
            builder: (context, isBlocProcessing) {
              final isSubmitting = _isSubmitting || isBlocProcessing;
              return ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: isSubmitting
                    ? null
                    : () {
                        final reason = _reasonController.text.trim();
                        final submittingReason = widget.requiresReason || _unableNow;
                        if (submittingReason) {
                          if (!(_reasonFormKey.currentState?.validate() ?? false)) return;
                        } else if (_selfie == null) {
                          showErrorMessage(context: context, content: l10n.pleaseCaptureYourSelfieFirst);
                          return;
                        }
                        setState(() => _isSubmitting = true);
                        context.read<HomeBloc>().add(
                          SubmitSelfieVerification(
                            selfieFile: _unableNow ? null : _selfie,
                            reason: submittingReason ? reason : null,
                          ),
                        );
                      },
                child: isSubmitting
                    ? SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: context.colorScheme.onPrimary),
                      )
                    : Text(l10n.submitVerification, style: TextStyle(color: context.colorScheme.onPrimary)),
              );
            },
          ),
        ),
      ),
    );
  }
}
